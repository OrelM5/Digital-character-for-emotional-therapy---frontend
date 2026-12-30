import { useEffect, useRef, useCallback, useState } from 'react';
import { apiClient } from '@/core/api/axiosClient';
import { useAuthStore } from '@/core/store/useAuthStore';
import type { LiveSteeringRequest } from '@/types/session.types';
import type {
  ClientWsMessage,
  ConnectionStatus,
  LiveTranscriptItem,
  LiveTranscriptSpeaker,
  ServerWsEvent,
  WsTranscriptEntryData,
} from '@/types/websocket.types';

// ── Types ─────────────────────────────────────────────────────────────────
export interface LiveSessionSocketReturn {
  status: ConnectionStatus;
  messages: LiveTranscriptItem[];
  sessionEnded: boolean;
  errorMessage: string | null;
  sendSteering: (instruction: string) => Promise<boolean>;
  reconnect: () => void;
  disconnect: () => void;
}

const DEFAULT_WS_BASE_URL = 'wss://team2-core-data-service-production.up.railway.app';
const RECONNECT_DELAY_MS = 3_000;
const MAX_RECONNECT_ATTEMPTS = 5;
const PING_INTERVAL_MS = 25_000;
const AUTH_FAILURE_CLOSE_CODES = new Set([1008, 4001, 4003]);

function resolveWsBaseUrl(): string {
  const raw = (import.meta.env.VITE_WS_BASE_URL || DEFAULT_WS_BASE_URL).trim();
  const cleaned = raw.replace(/\/+$/, '');
  if (cleaned.startsWith('https://')) {
    return cleaned.replace(/^https:\/\//, 'wss://');
  }
  if (cleaned.startsWith('http://')) {
    return cleaned.replace(/^http:\/\//, 'ws://');
  }
  return cleaned;
}

const WS_BASE_URL = resolveWsBaseUrl();

function resolveSteeringApiBaseUrl(): string {
  if (WS_BASE_URL.startsWith('wss://')) {
    return `${WS_BASE_URL.replace(/^wss:\/\//, 'https://')}/api/v1`;
  }
  if (WS_BASE_URL.startsWith('ws://')) {
    return `${WS_BASE_URL.replace(/^ws:\/\//, 'http://')}/api/v1`;
  }
  return `${WS_BASE_URL}/api/v1`;
}

const STEERING_API_BASE_URL = resolveSteeringApiBaseUrl();

const VALID_SPEAKERS: ReadonlySet<LiveTranscriptSpeaker> = new Set([
  'CHILD',
  'CHARACTER',
  'THERAPIST_STEERING',
  'SYSTEM',
]);

function parseTimestampMs(raw: string | number | undefined): number {
  if (typeof raw === 'number' && Number.isFinite(raw)) {
    return raw < 1_000_000_000_000 ? raw * 1000 : raw;
  }
  if (typeof raw === 'string') {
    const parsed = Date.parse(raw);
    if (!Number.isNaN(parsed)) {
      return parsed;
    }
  }
  return Date.now();
}

function generateLocalId(prefix: string, timestampMs: number): string {
  if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
    return `${prefix}-${crypto.randomUUID()}`;
  }
  return `${prefix}-${timestampMs}-${Math.random().toString(36).slice(2, 10)}`;
}

function isTranscriptEntryData(value: unknown): value is WsTranscriptEntryData {
  if (typeof value !== 'object' || value === null) return false;
  const candidate = value as Record<string, unknown>;
  return (
    typeof candidate.sequenceNumber === 'number' &&
    typeof candidate.speaker === 'string' &&
    VALID_SPEAKERS.has(candidate.speaker as LiveTranscriptSpeaker) &&
    typeof candidate.content === 'string' &&
    (typeof candidate.timestamp === 'string' || typeof candidate.timestamp === 'number')
  );
}

function parseServerWsEvent(raw: unknown): ServerWsEvent | null {
  if (typeof raw !== 'object' || raw === null) return null;
  const candidate = raw as Record<string, unknown>;
  const type = candidate.type;

  if (type === 'AUTH_OK' && typeof candidate.sessionId === 'string') {
    return { type: 'AUTH_OK', sessionId: candidate.sessionId };
  }
  if (type === 'AUTH_ERROR' || type === 'ERROR') {
    return {
      type: 'AUTH_ERROR',
      message: typeof candidate.message === 'string' ? candidate.message : undefined,
      error: typeof candidate.error === 'string' ? candidate.error : undefined,
    };
  }
  if (type === 'TRANSCRIPT_ENTRY' && isTranscriptEntryData(candidate.data)) {
    return { type: 'TRANSCRIPT_ENTRY', data: candidate.data };
  }
  if (type === 'SESSION_ENDED' && typeof candidate.sessionId === 'string') {
    return { type: 'SESSION_ENDED', sessionId: candidate.sessionId };
  }
  if (type === 'PING') {
    return { type: 'PING' };
  }
  if (type === 'PONG') {
    return { type: 'PONG' };
  }

  return null;
}

function upsertTranscriptEntry(
  prev: LiveTranscriptItem[],
  entry: WsTranscriptEntryData,
): LiveTranscriptItem[] {
  const timestampMs = parseTimestampMs(entry.timestamp);
  const nextItem: LiveTranscriptItem = {
    id: `seq-${entry.sequenceNumber}`,
    sequenceNumber: entry.sequenceNumber,
    speaker: entry.speaker,
    content: entry.content,
    ttsDirectives: entry.ttsDirectives ?? null,
    animationTriggerId: entry.animationTriggerId ?? null,
    timestampMs,
    optimistic: false,
  };

  // Deduplicate if the same sequenceNumber already exists (e.g. backlog on reconnect)
  const existingBySeq = prev.findIndex((item) => item.sequenceNumber === entry.sequenceNumber);
  if (existingBySeq !== -1) {
    const updated = [...prev];
    updated[existingBySeq] = nextItem;
    return updated;
  }

  // If server broadcasts a THERAPIST_STEERING entry, replace matching optimistic local item
  let baseList = prev;
  if (entry.speaker === 'THERAPIST_STEERING') {
    const optimisticIdx = prev.findIndex(
      (item) =>
        item.optimistic &&
        item.speaker === 'THERAPIST_STEERING' &&
        item.content.trim() === entry.content.trim(),
    );
    if (optimisticIdx !== -1) {
      baseList = prev.filter((_, idx) => idx !== optimisticIdx);
    }
  }

  const merged = [...baseList, nextItem];
  merged.sort((a, b) => {
    if (a.sequenceNumber !== undefined && b.sequenceNumber !== undefined) {
      return a.sequenceNumber - b.sequenceNumber;
    }
    return a.timestampMs - b.timestampMs;
  });
  return merged;
}

// ── Hook ──────────────────────────────────────────────────────────────────
/**
 * Native WebSocket hook for Team 2 live session transcript streaming.
 * Owner: Yishai
 *
 * Team 2 Unified Architecture (Plain JSON, no STOMP):
 * - Connects to `${VITE_WS_BASE_URL}/ws/sessions/${sessionId}`.
 * - Sends `{ type: 'AUTH', token }` immediately on `onopen` (within 5s window).
 * - Waits for `{ type: 'AUTH_OK', sessionId }`, then receives backlog + real-time
 *   `TRANSCRIPT_ENTRY` events and `SESSION_ENDED`.
 * - Sends covert live steering via Team 2 REST: `POST /api/v1/sessions/{sessionId}/steering`.
 */
export function useLiveSessionSocket(sessionId: string): LiveSessionSocketReturn {
  const [status, setStatus] = useState<ConnectionStatus>('disconnected');
  const [messages, setMessages] = useState<LiveTranscriptItem[]>([]);
  const [sessionEnded, setSessionEnded] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  const wsRef = useRef<WebSocket | null>(null);
  const reconnectAttempts = useRef(0);
  const reconnectTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const pingTimer = useRef<ReturnType<typeof setInterval> | null>(null);
  const manualCloseRef = useRef(false);
  const isMounted = useRef(true);

  const token = useAuthStore((state) => state.token);

  const clearPingTimer = useCallback(() => {
    if (pingTimer.current) {
      clearInterval(pingTimer.current);
      pingTimer.current = null;
    }
  }, []);

  const clearReconnectTimer = useCallback(() => {
    if (reconnectTimer.current) {
      clearTimeout(reconnectTimer.current);
      reconnectTimer.current = null;
    }
  }, []);

  const sendWsFrame = useCallback((ws: WebSocket | null, frame: ClientWsMessage) => {
    if (ws && ws.readyState === WebSocket.OPEN) {
      ws.send(JSON.stringify(frame));
    }
  }, []);

  const connect = useCallback(() => {
    clearReconnectTimer();
    clearPingTimer();

    if (!sessionId) {
      setStatus('error');
      setErrorMessage('מזהה מפגש חסר.');
      return;
    }
    if (!token) {
      setStatus('error');
      setErrorMessage('אין טוקן אימות פעיל. אנא התחבר מחדש.');
      return;
    }

    manualCloseRef.current = false;
    setErrorMessage(null);
    setStatus(reconnectAttempts.current > 0 ? 'reconnecting' : 'connecting');

    const url = `${WS_BASE_URL}/ws/sessions/${encodeURIComponent(sessionId)}`;
    const ws = new WebSocket(url);
    wsRef.current = ws;

    ws.onopen = () => {
      if (!isMounted.current || wsRef.current !== ws) return;
      // Team 2 requires AUTH within 5 seconds of connection open
      sendWsFrame(ws, { type: 'AUTH', token });
    };

    ws.onmessage = (event: MessageEvent<string>) => {
      if (!isMounted.current || wsRef.current !== ws) return;
      try {
        const parsedJson: unknown = JSON.parse(event.data);
        const serverEvent = parseServerWsEvent(parsedJson);
        if (!serverEvent) return;

        switch (serverEvent.type) {
          case 'AUTH_OK': {
            reconnectAttempts.current = 0;
            setErrorMessage(null);
            setStatus('connected');
            clearPingTimer();
            pingTimer.current = setInterval(() => {
              sendWsFrame(wsRef.current, { type: 'PING' });
            }, PING_INTERVAL_MS);
            break;
          }
          case 'AUTH_ERROR': {
            manualCloseRef.current = true;
            clearPingTimer();
            setStatus('error');
            setErrorMessage(
              serverEvent.message ||
                serverEvent.error ||
                'אימות החיבור למפגש נכשל. אנא התחבר מחדש.',
            );
            ws.close();
            break;
          }
          case 'TRANSCRIPT_ENTRY': {
            setMessages((prev) => upsertTranscriptEntry(prev, serverEvent.data));
            break;
          }
          case 'SESSION_ENDED': {
            manualCloseRef.current = true;
            clearPingTimer();
            clearReconnectTimer();
            setSessionEnded(true);
            setStatus('disconnected');
            setMessages((prev) => [
              ...prev,
              {
                id: generateLocalId('system-ended', Date.now()),
                speaker: 'SYSTEM',
                content: 'המפגש הסתיים.',
                timestampMs: Date.now(),
              },
            ]);
            ws.close();
            break;
          }
          case 'PING': {
            sendWsFrame(ws, { type: 'PONG' });
            break;
          }
          case 'PONG': {
            break;
          }
        }
      } catch (err) {
        console.error('[WS] Failed to parse server message:', err);
      }
    };

    ws.onerror = () => {
      if (!isMounted.current || manualCloseRef.current) return;
      setStatus('error');
    };

    ws.onclose = (closeEvent: CloseEvent) => {
      if (!isMounted.current) return;
      clearPingTimer();

      if (manualCloseRef.current) {
        return;
      }

      if (AUTH_FAILURE_CLOSE_CODES.has(closeEvent.code)) {
        setStatus('error');
        setErrorMessage('החיבור נדחה עקב בעיית אימות. אנא התחבר מחדש.');
        return;
      }

      if (reconnectAttempts.current < MAX_RECONNECT_ATTEMPTS) {
        setStatus('reconnecting');
        const delay = RECONNECT_DELAY_MS * Math.pow(2, reconnectAttempts.current);
        reconnectAttempts.current += 1;
        reconnectTimer.current = setTimeout(connect, delay);
      } else {
        setStatus('disconnected');
        setErrorMessage('החיבור לשרת התמלול החי נותק. ניתן לנסות להתחבר מחדש.');
      }
    };
  }, [sessionId, token, clearPingTimer, clearReconnectTimer, sendWsFrame]);

  useEffect(() => {
    isMounted.current = true;
    reconnectAttempts.current = 0;
    setSessionEnded(false);
    setMessages([]);
    connect();

    return () => {
      isMounted.current = false;
      manualCloseRef.current = true;
      clearPingTimer();
      clearReconnectTimer();
      wsRef.current?.close();
      wsRef.current = null;
    };
  }, [connect, clearPingTimer, clearReconnectTimer]);

  const disconnect = useCallback(() => {
    manualCloseRef.current = true;
    clearPingTimer();
    clearReconnectTimer();
    wsRef.current?.close();
    wsRef.current = null;
    setStatus('disconnected');
  }, [clearPingTimer, clearReconnectTimer]);

  const reconnect = useCallback(() => {
    manualCloseRef.current = true;
    wsRef.current?.close();
    wsRef.current = null;
    reconnectAttempts.current = 0;
    setSessionEnded(false);
    connect();
  }, [connect]);

  const sendSteering = useCallback(
    async (instruction: string): Promise<boolean> => {
      const trimmed = instruction.trim();
      if (!trimmed || sessionEnded || !sessionId) {
        return false;
      }

      const timestampMs = Date.now();
      const payload: LiveSteeringRequest = { instruction: trimmed };

      try {
        await apiClient.post(
          `/sessions/${encodeURIComponent(sessionId)}/steering`,
          payload,
          { baseURL: STEERING_API_BASE_URL },
        );
        const optimisticItem: LiveTranscriptItem = {
          id: generateLocalId('steering', timestampMs),
          speaker: 'THERAPIST_STEERING',
          content: trimmed,
          timestampMs,
          optimistic: true,
        };
        setMessages((prev) => {
          const alreadyEchoed = prev.some(
            (item) =>
              !item.optimistic &&
              item.speaker === 'THERAPIST_STEERING' &&
              item.content.trim() === trimmed &&
              Math.abs(item.timestampMs - timestampMs) < 10_000,
          );
          return alreadyEchoed ? prev : [...prev, optimisticItem];
        });
        return true;
      } catch (err) {
        console.error('[LiveSession] Failed to send steering via REST:', err);
        return false;
      }
    },
    [sessionId, sessionEnded],
  );

  return {
    status,
    messages,
    sessionEnded,
    errorMessage,
    sendSteering,
    reconnect,
    disconnect,
  };
}

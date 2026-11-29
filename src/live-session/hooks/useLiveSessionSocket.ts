import { useEffect, useRef, useCallback, useState } from 'react';
import { useAuthStore } from '@/core/store/useAuthStore';
import type {
  ConnectionStatus,
  LiveSpeaker,
  LiveTranscriptItem,
  TherapistControlMessage,
  TherapistTranscriptEvent,
} from '@/types/websocket.types';

// ── Types ─────────────────────────────────────────────────────────────────
export interface LiveSessionSocketReturn {
  status: ConnectionStatus;
  messages: LiveTranscriptItem[];
  sendSteering: (instruction: string) => boolean;
  disconnect: () => void;
}

const RAW_WS_BASE_URL = import.meta.env.VITE_WS_BASE_URL ?? 'ws://localhost:8001';
const WS_BASE_URL = RAW_WS_BASE_URL.replace(/\/+$/, '');
const RECONNECT_DELAY_MS = 3_000;
const MAX_RECONNECT_ATTEMPTS = 5;

const VALID_LIVE_SPEAKERS: ReadonlySet<LiveSpeaker> = new Set([
  'CHILD',
  'CHARACTER',
  'SYSTEM',
]);

function generateMessageId(turnId: string | undefined, speaker: string, timestampMs: number): string {
  if (turnId) {
    return `${turnId}-${speaker}-${timestampMs}`;
  }
  if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
    return crypto.randomUUID();
  }
  return `${speaker}-${timestampMs}-${Math.random().toString(36).slice(2, 10)}`;
}

function isTherapistTranscriptEvent(data: unknown): data is TherapistTranscriptEvent {
  if (typeof data !== 'object' || data === null) return false;
  const candidate = data as Record<string, unknown>;
  return (
    typeof candidate.sessionId === 'string' &&
    typeof candidate.speaker === 'string' &&
    VALID_LIVE_SPEAKERS.has(candidate.speaker as LiveSpeaker) &&
    typeof candidate.text === 'string' &&
    typeof candidate.timestampMs === 'number'
  );
}

// ── Hook ──────────────────────────────────────────────────────────────────
/**
 * Native WebSocket hook for live therapy session monitoring & steering (Team 5 WS).
 * Owner: Yishai
 *
 * Locked Real-Time Split (contract-2-therapist.md v1.0.0):
 * - Connects to `${VITE_WS_BASE_URL}/ws/therapist?sessionId=<sessionId>`.
 * - Sends `auth` frame immediately on `onopen`.
 * - Receives flat `TherapistTranscriptEvent` messages and exposes `messages`.
 * - Sends `live_steering` over WebSocket with optimistic local display.
 * - Do NOT send `session_start` or `session_end` over WebSocket; session lifecycle
 *   is owned strictly by Team 2 REST API.
 */
export function useLiveSessionSocket(sessionId: string): LiveSessionSocketReturn {
  const [status, setStatus] = useState<ConnectionStatus>('disconnected');
  const [messages, setMessages] = useState<LiveTranscriptItem[]>([]);

  const wsRef = useRef<WebSocket | null>(null);
  const reconnectAttempts = useRef(0);
  const reconnectTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const isMounted = useRef(true);

  const token = useAuthStore((state) => state.token);

  const connect = useCallback(() => {
    if (!token || !sessionId) return;

    setStatus(reconnectAttempts.current > 0 ? 'reconnecting' : 'connecting');
    const url = `${WS_BASE_URL}/ws/therapist?sessionId=${encodeURIComponent(sessionId)}`;
    const ws = new WebSocket(url);
    wsRef.current = ws;

    ws.onopen = () => {
      if (!isMounted.current) return;
      reconnectAttempts.current = 0;
      setStatus('connected');

      const authFrame: TherapistControlMessage = {
        type: 'auth',
        sessionId,
        token,
        timestampMs: Date.now(),
      };
      ws.send(JSON.stringify(authFrame));
    };

    ws.onmessage = (event: MessageEvent<string>) => {
      if (!isMounted.current) return;
      try {
        const parsed: unknown = JSON.parse(event.data);

        // Respond to server ping if received
        if (
          typeof parsed === 'object' &&
          parsed !== null &&
          (parsed as { type?: unknown }).type === 'ping'
        ) {
          if (ws.readyState === WebSocket.OPEN) {
            const pongFrame: TherapistControlMessage = {
              type: 'pong',
              sessionId,
              timestampMs: Date.now(),
            };
            ws.send(JSON.stringify(pongFrame));
          }
          return;
        }

        if (isTherapistTranscriptEvent(parsed)) {
          const item: LiveTranscriptItem = {
            id: generateMessageId(parsed.turnId, parsed.speaker, parsed.timestampMs),
            sessionId: parsed.sessionId,
            turnId: parsed.turnId,
            speaker: parsed.speaker,
            text: parsed.text,
            animationTriggerId: parsed.animationTriggerId,
            timestampMs: parsed.timestampMs,
          };
          setMessages((prev) => [...prev, item]);
        }
      } catch (err) {
        console.error('[WS] Failed to parse message:', err);
      }
    };

    ws.onerror = () => {
      if (!isMounted.current) return;
      setStatus('error');
    };

    ws.onclose = () => {
      if (!isMounted.current) return;

      // Auto-reconnect with exponential backoff
      if (reconnectAttempts.current < MAX_RECONNECT_ATTEMPTS) {
        setStatus('reconnecting');
        const delay = RECONNECT_DELAY_MS * Math.pow(2, reconnectAttempts.current);
        reconnectAttempts.current += 1;
        reconnectTimer.current = setTimeout(connect, delay);
      } else {
        setStatus('disconnected');
      }
    };
  }, [sessionId, token]);

  useEffect(() => {
    isMounted.current = true;
    reconnectAttempts.current = 0;
    connect();

    return () => {
      isMounted.current = false;
      if (reconnectTimer.current) {
        clearTimeout(reconnectTimer.current);
        reconnectTimer.current = null;
      }
      wsRef.current?.close();
      wsRef.current = null;
    };
  }, [connect]);

  const sendSteering = useCallback(
    (instruction: string): boolean => {
      const trimmed = instruction.trim();
      const ws = wsRef.current;
      if (!trimmed || !sessionId || !ws || ws.readyState !== WebSocket.OPEN) {
        return false;
      }

      const timestampMs = Date.now();
      const steeringMessage: TherapistControlMessage = {
        type: 'live_steering',
        sessionId,
        instruction: trimmed,
        timestampMs,
      };
      ws.send(JSON.stringify(steeringMessage));

      // Optimistically append therapist instruction since Team 5 does not echo live_steering
      const optimisticItem: LiveTranscriptItem = {
        id: generateMessageId(undefined, 'THERAPIST_STEERING', timestampMs),
        sessionId,
        speaker: 'THERAPIST_STEERING',
        text: trimmed,
        timestampMs,
      };
      setMessages((prev) => [...prev, optimisticItem]);
      return true;
    },
    [sessionId],
  );

  const disconnect = useCallback(() => {
    reconnectAttempts.current = MAX_RECONNECT_ATTEMPTS; // prevent auto-reconnect
    if (reconnectTimer.current) {
      clearTimeout(reconnectTimer.current);
      reconnectTimer.current = null;
    }
    wsRef.current?.close();
    wsRef.current = null;
    setStatus('disconnected');
  }, []);

  return { status, messages, sendSteering, disconnect };
}

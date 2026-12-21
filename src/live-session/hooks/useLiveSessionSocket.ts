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
  isSimulating: boolean;
  startMockSession: () => void;
  stopMockSession: () => void;
}

const RAW_WS_BASE_URL = import.meta.env.VITE_WS_BASE_URL ?? 'ws://localhost:8001';
const WS_BASE_URL = RAW_WS_BASE_URL.replace(/\/+$/, '');
const RECONNECT_DELAY_MS = 3_000;
const MAX_RECONNECT_ATTEMPTS = 5;
const MOCK_MESSAGE_INTERVAL_MS = 1_800;

interface MockTranscriptStep {
  speaker: LiveSpeaker;
  text: string;
  animationTriggerId?: string;
}

const MOCK_TRANSCRIPT_SEQUENCE: readonly MockTranscriptStep[] = [
  {
    speaker: 'SYSTEM',
    text: 'מצב סימולציה הופעל — החיבור למפגש מדמה שיחת WebSocket חיה.',
  },
  {
    speaker: 'CHARACTER',
    text: 'היי! איזה כיף לראות אותך היום. איך עבר עליך הבוקר?',
    animationTriggerId: 'wave_hello',
  },
  {
    speaker: 'CHILD',
    text: 'היי... האמת שהיה קצת קשה בגן היום.',
  },
  {
    speaker: 'CHARACTER',
    text: 'תודה שסיפרת לי. מה קרה בגן שהרגיש לך קשה?',
    animationTriggerId: 'empathetic_nod',
  },
  {
    speaker: 'CHILD',
    text: 'החבר שלי לא רצה לשחק איתי בקוביות והרגשתי קצת לבד.',
  },
  {
    speaker: 'CHARACTER',
    text: 'זה באמת יכול להרגיש לא נעים כשרוצים לשחק ומישהו אומר לא. איפה הרגשת את זה בגוף?',
    animationTriggerId: 'curious_tilt',
  },
  {
    speaker: 'CHILD',
    text: 'בבטן... כאילו יש שם קשר קטן.',
  },
  {
    speaker: 'CHARACTER',
    text: 'אתה ממש חכם שאתה שם לב לזה. בוא ניקח יחד נשימה עמוקה וארוכה כדי לשחרר קצת את הקשר.',
    animationTriggerId: 'gentle_breathe',
  },
  {
    speaker: 'CHILD',
    text: 'אוקיי... זה מרגיש קצת יותר טוב עכשיו.',
  },
  {
    speaker: 'CHARACTER',
    text: 'כל הכבוד! איזה רעיון יש לך לפעם הבאה שמישהו לא פנוי לשחק איתך?',
    animationTriggerId: 'encouraging_smile',
  },
];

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
  const [isSimulating, setIsSimulating] = useState(false);

  const wsRef = useRef<WebSocket | null>(null);
  const reconnectAttempts = useRef(0);
  const reconnectTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const mockTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const isSimulatingRef = useRef(false);
  const isMounted = useRef(true);

  const token = useAuthStore((state) => state.token);

  const clearMockTimer = useCallback(() => {
    if (mockTimerRef.current) {
      clearTimeout(mockTimerRef.current);
      mockTimerRef.current = null;
    }
  }, []);

  const appendTranscriptEvent = useCallback((event: TherapistTranscriptEvent) => {
    const item: LiveTranscriptItem = {
      id: generateMessageId(event.turnId, event.speaker, event.timestampMs),
      sessionId: event.sessionId,
      turnId: event.turnId,
      speaker: event.speaker,
      text: event.text,
      animationTriggerId: event.animationTriggerId,
      timestampMs: event.timestampMs,
    };
    setMessages((prev) => [...prev, item]);
  }, []);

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
          appendTranscriptEvent(parsed);
        }
      } catch (err) {
        console.error('[WS] Failed to parse message:', err);
      }
    };

    ws.onerror = () => {
      if (!isMounted.current || isSimulatingRef.current) return;
      setStatus('error');
    };

    ws.onclose = () => {
      if (!isMounted.current || isSimulatingRef.current) return;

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
  }, [sessionId, token, appendTranscriptEvent]);

  useEffect(() => {
    isMounted.current = true;
    reconnectAttempts.current = 0;
    connect();

    return () => {
      isMounted.current = false;
      clearMockTimer();
      isSimulatingRef.current = false;
      if (reconnectTimer.current) {
        clearTimeout(reconnectTimer.current);
        reconnectTimer.current = null;
      }
      wsRef.current?.close();
      wsRef.current = null;
    };
  }, [connect, clearMockTimer]);

  const stopMockSession = useCallback(() => {
    clearMockTimer();
    isSimulatingRef.current = false;
    setIsSimulating(false);
    setMessages([]);
    setStatus('disconnected');
  }, [clearMockTimer]);

  const startMockSession = useCallback(() => {
    clearMockTimer();

    // Pause real WebSocket & auto-reconnect while simulating
    reconnectAttempts.current = MAX_RECONNECT_ATTEMPTS;
    if (reconnectTimer.current) {
      clearTimeout(reconnectTimer.current);
      reconnectTimer.current = null;
    }
    if (wsRef.current) {
      wsRef.current.close();
      wsRef.current = null;
    }

    const activeSessionId = sessionId || 'mock-session-001';
    isSimulatingRef.current = true;
    setIsSimulating(true);
    setMessages([]);
    setStatus('connected');

    let stepIndex = 0;

    const emitNext = () => {
      if (!isMounted.current || !isSimulatingRef.current) return;
      const step = MOCK_TRANSCRIPT_SEQUENCE[stepIndex];
      if (!step) return;

      const mockEvent: TherapistTranscriptEvent = {
        sessionId: activeSessionId,
        turnId: `mock-turn-${stepIndex + 1}`,
        speaker: step.speaker,
        text: step.text,
        animationTriggerId: step.animationTriggerId,
        timestampMs: Date.now(),
      };

      if (isTherapistTranscriptEvent(mockEvent)) {
        appendTranscriptEvent(mockEvent);
      }

      stepIndex += 1;
      if (stepIndex < MOCK_TRANSCRIPT_SEQUENCE.length) {
        mockTimerRef.current = setTimeout(emitNext, MOCK_MESSAGE_INTERVAL_MS);
      }
    };

    emitNext();
  }, [sessionId, clearMockTimer, appendTranscriptEvent]);

  const sendSteering = useCallback(
    (instruction: string): boolean => {
      const trimmed = instruction.trim();
      if (!trimmed) {
        return false;
      }

      const timestampMs = Date.now();

      // In simulation mode, skip real ws.send and append optimistic item directly
      if (isSimulatingRef.current) {
        const optimisticItem: LiveTranscriptItem = {
          id: generateMessageId(undefined, 'THERAPIST_STEERING', timestampMs),
          sessionId: sessionId || 'mock-session-001',
          speaker: 'THERAPIST_STEERING',
          text: trimmed,
          timestampMs,
        };
        setMessages((prev) => [...prev, optimisticItem]);
        return true;
      }

      const ws = wsRef.current;
      if (!sessionId || !ws || ws.readyState !== WebSocket.OPEN) {
        return false;
      }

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
    clearMockTimer();
    isSimulatingRef.current = false;
    setIsSimulating(false);
    reconnectAttempts.current = MAX_RECONNECT_ATTEMPTS; // prevent auto-reconnect
    if (reconnectTimer.current) {
      clearTimeout(reconnectTimer.current);
      reconnectTimer.current = null;
    }
    wsRef.current?.close();
    wsRef.current = null;
    setStatus('disconnected');
  }, [clearMockTimer]);

  return {
    status,
    messages,
    sendSteering,
    disconnect,
    isSimulating,
    startMockSession,
    stopMockSession,
  };
}

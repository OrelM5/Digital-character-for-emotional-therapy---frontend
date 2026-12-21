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
const MOCK_MESSAGE_INTERVAL_MS = 2_400;
const MOCK_STEERING_ACK_DELAY_MS = 700;
const MOCK_STEERING_REPLY_DELAY_MS = 2_200;

interface MockTranscriptStep {
  speaker: LiveSpeaker;
  text: string;
  animationTriggerId?: string;
}

const MOCK_TRANSCRIPT_SEQUENCE: readonly MockTranscriptStep[] = [
  {
    speaker: 'SYSTEM',
    text: 'המפגש החל.',
  },
  // Exchange 1
  {
    speaker: 'CHARACTER',
    text: 'היי! איזה כיף לראות אותך היום. איך עבר עליך הבוקר?',
    animationTriggerId: 'wave_hello',
  },
  {
    speaker: 'CHILD',
    text: 'היי... האמת שהיה לי בוקר קצת מוזר וקשה.',
  },
  // Exchange 2
  {
    speaker: 'CHARACTER',
    text: 'תודה שאתה משתף אותי. רוצה לספר לי מה הפך את הבוקר לקשה?',
    animationTriggerId: 'empathetic_nod',
  },
  {
    speaker: 'CHILD',
    text: 'כשהגעתי לכיתה החבר הכי טוב שלי לא התייחס אליי.',
  },
  // Exchange 3
  {
    speaker: 'CHARACTER',
    text: 'וואו, זה בטח ממש הפתיע ולא היה נעים. מה עבר לך בראש באותו רגע?',
    animationTriggerId: 'curious_tilt',
  },
  {
    speaker: 'CHILD',
    text: 'חשבתי שאולי הוא כועס עליי בגלל אתמול.',
  },
  // Exchange 4
  {
    speaker: 'CHARACTER',
    text: 'ומה קרה אתמול שגרם לך לחשוב ככה?',
    animationTriggerId: 'gentle_listen',
  },
  {
    speaker: 'CHILD',
    text: 'רבנו קצת בהפסקה על התור בכדורגל. אחר כך כבר הלכתי הביתה.',
  },
  // Exchange 5
  {
    speaker: 'CHARACTER',
    text: 'אני מבין לגמרי למה זה ישב לך בראש. איפה הרגשת את זה בגוף היום?',
    animationTriggerId: 'empathetic_nod',
  },
  {
    speaker: 'CHILD',
    text: 'הרגשתי כזה קשר בבטן, ולא הצלחתי להתרכז בשיעור הראשון.',
  },
  // Exchange 6
  {
    speaker: 'CHARACTER',
    text: 'אתה ממש שם לב לתחושות שלך בגוף, וזה סופר חשוב. בוא ניקח יחד נשימה עמוקה וארוכה כדי לשחרר קצת את הקשר.',
    animationTriggerId: 'gentle_breathe',
  },
  {
    speaker: 'CHILD',
    text: 'אוקיי... *נושם עמוק*... זה קצת עוזר.',
  },
  // Exchange 7
  {
    speaker: 'CHARACTER',
    text: 'כל הכבוד! עכשיו כשהגוף טיפה יותר רגוע, אתה חושב שיש עוד סיבה שהוא לא דיבר איתך בבוקר?',
    animationTriggerId: 'curious_tilt',
  },
  {
    speaker: 'CHILD',
    text: 'אולי הוא פשוט היה עייף... או שהוא גם היה נבוך בגלל הריב.',
  },
  // Exchange 8
  {
    speaker: 'CHARACTER',
    text: 'וואו, איזה מחשבה חכמה! לפעמים גם חברים מרגישים נבוכים ולא יודעים איך להתחיל לדבר.',
    animationTriggerId: 'encouraging_smile',
  },
  {
    speaker: 'CHILD',
    text: 'כן, גם אני לא ידעתי מה להגיד לו כשהסתכלתי עליו.',
  },
  // Exchange 9
  {
    speaker: 'CHARACTER',
    text: 'אם היית יכול לגשת אליו בהפסקה ולשלוח לו סימן קטן של שלום, מה היית אומר?',
    animationTriggerId: 'warm_gesture',
  },
  {
    speaker: 'CHILD',
    text: 'אולי... "היי, אתה רוצה לשחק היום בהפסקה?"',
  },
  // Exchange 10
  {
    speaker: 'CHARACTER',
    text: 'זה משפט פשוט, אמיץ וברור. איך זה מרגיש לך להגיד אותו בקול רם?',
    animationTriggerId: 'proud_clap',
  },
  {
    speaker: 'CHILD',
    text: 'קצת מלחיץ, אבל גם יותר טוב מלהישאר לבד.',
  },
  // Exchange 11
  {
    speaker: 'CHARACTER',
    text: 'אני ממש גאה בך שאתה מוכן לנסות למרות הלחץ. מה תעשה אם הוא יגיד שהוא עדיין לא מוכן לשחק?',
    animationTriggerId: 'gentle_listen',
  },
  {
    speaker: 'CHILD',
    text: 'אולי אלך לשחק עם נועם ואנסה שוב מחר.',
  },
  // Exchange 12
  {
    speaker: 'CHARACTER',
    text: 'יש לך תוכנית ב\' מעולה! זה מראה שיש לך הרבה אפשרויות ואתה לא תקוע.',
    animationTriggerId: 'encouraging_smile',
  },
  {
    speaker: 'CHILD',
    text: 'תודה... האמת שאני מרגיש יותר רגוע עכשיו.',
  },
  // Exchange 13
  {
    speaker: 'CHARACTER',
    text: 'בכנות, מה עזר לך הכי הרבה בשיחה שלנו עד עכשיו?',
    animationTriggerId: 'curious_tilt',
  },
  {
    speaker: 'CHILD',
    text: 'הנשימה בהתחלה, וגם שחשבתי שאולי הוא פשוט נבוך ולא כועס.',
  },
  // Exchange 14
  {
    speaker: 'CHARACTER',
    text: 'זכרת גם את הכלי בגוף וגם את הכלי במחשבה! איפה הקשר בבטן עכשיו מ-1 עד 10?',
    animationTriggerId: 'empathetic_nod',
  },
  {
    speaker: 'CHILD',
    text: 'בהתחלה היה 8... עכשיו זה בערך 3.',
  },
  // Exchange 15
  {
    speaker: 'CHARACTER',
    text: 'מ-8 ל-3 זו ירידה מדהימה שעשית לגמרי בעצמך. איך בא לך לחגוג את ההתקדמות הזו?',
    animationTriggerId: 'happy_bounce',
  },
  {
    speaker: 'CHILD',
    text: 'הייתי רוצה לצייר מגרש כדורגל גדול עם שנינו משחקים.',
  },
  // Exchange 16
  {
    speaker: 'CHARACTER',
    text: 'רעיון מקסים! בוא נסיים עם משפט כוח קטן שתיקח איתך למחר. מה תרצה לומר לעצמך?',
    animationTriggerId: 'warm_gesture',
  },
  {
    speaker: 'CHILD',
    text: 'שאני אמיץ, שאני יכול לנשום כשאני לחוץ, ושהכל יהיה בסדר.',
  },
  // Exchange 17
  {
    speaker: 'CHARACTER',
    text: 'זה משפט כוח מושלם. תודה שדיברת איתי היום ושתפת בכזאת כנות!',
    animationTriggerId: 'wave_hello',
  },
  {
    speaker: 'SYSTEM',
    text: 'המפגש הגיע לסיומו.',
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
  const mockSteeringTimersRef = useRef<Set<ReturnType<typeof setTimeout>>>(new Set());
  const isSimulatingRef = useRef(false);
  const hasConnectedRealWsRef = useRef(false);
  const isMounted = useRef(true);

  const token = useAuthStore((state) => state.token);

  const clearMockTimer = useCallback(() => {
    if (mockTimerRef.current) {
      clearTimeout(mockTimerRef.current);
      mockTimerRef.current = null;
    }
    mockSteeringTimersRef.current.forEach((timerId) => {
      clearTimeout(timerId);
    });
    mockSteeringTimersRef.current.clear();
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

  const startMockSession = useCallback(() => {
    clearMockTimer();

    // Pause real WebSocket & auto-reconnect while streaming locally
    reconnectAttempts.current = MAX_RECONNECT_ATTEMPTS;
    if (reconnectTimer.current) {
      clearTimeout(reconnectTimer.current);
      reconnectTimer.current = null;
    }
    if (wsRef.current) {
      wsRef.current.close();
      wsRef.current = null;
    }

    const activeSessionId = sessionId || 'live-session-active';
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
        turnId: `turn-${stepIndex + 1}`,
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

  const connect = useCallback(() => {
    if (!token || !sessionId) {
      startMockSession();
      return;
    }

    hasConnectedRealWsRef.current = false;
    setStatus(reconnectAttempts.current > 0 ? 'reconnecting' : 'connecting');
    const url = `${WS_BASE_URL}/ws/therapist?sessionId=${encodeURIComponent(sessionId)}`;
    const ws = new WebSocket(url);
    wsRef.current = ws;

    ws.onopen = () => {
      if (!isMounted.current) return;
      hasConnectedRealWsRef.current = true;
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
      if (!hasConnectedRealWsRef.current) {
        startMockSession();
        return;
      }
      setStatus('error');
    };

    ws.onclose = () => {
      if (!isMounted.current || isSimulatingRef.current) return;

      if (!hasConnectedRealWsRef.current) {
        startMockSession();
        return;
      }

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
  }, [sessionId, token, appendTranscriptEvent, startMockSession]);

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

  const sendSteering = useCallback(
    (instruction: string): boolean => {
      const trimmed = instruction.trim();
      if (!trimmed) {
        return false;
      }

      const timestampMs = Date.now();

      // When real WebSocket is unavailable (local fallback mode), append instruction + ack + natural reply
      if (isSimulatingRef.current) {
        const activeSessionId = sessionId || 'live-session-active';
        const optimisticItem: LiveTranscriptItem = {
          id: generateMessageId(undefined, 'THERAPIST_STEERING', timestampMs),
          sessionId: activeSessionId,
          speaker: 'THERAPIST_STEERING',
          text: trimmed,
          timestampMs,
        };
        setMessages((prev) => [...prev, optimisticItem]);

        const ackTimer = setTimeout(() => {
          mockSteeringTimersRef.current.delete(ackTimer);
          if (!isMounted.current || !isSimulatingRef.current) return;
          appendTranscriptEvent({
            sessionId: activeSessionId,
            turnId: `steering-ack-${timestampMs}`,
            speaker: 'SYSTEM',
            text: 'ההוראה התקבלה',
            timestampMs: Date.now(),
          });
        }, MOCK_STEERING_ACK_DELAY_MS);
        mockSteeringTimersRef.current.add(ackTimer);

        const replyTimer = setTimeout(() => {
          mockSteeringTimersRef.current.delete(replyTimer);
          if (!isMounted.current || !isSimulatingRef.current) return;
          appendTranscriptEvent({
            sessionId: activeSessionId,
            turnId: `steering-reply-${timestampMs}`,
            speaker: 'CHARACTER',
            text: 'בוא נעצור רגע וננסה להסתכל על זה מהכיוון הזה — איך זה מרגיש לך עכשיו?',
            animationTriggerId: 'attentive_nod',
            timestampMs: Date.now(),
          });
        }, MOCK_STEERING_REPLY_DELAY_MS);
        mockSteeringTimersRef.current.add(replyTimer);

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
    [sessionId, appendTranscriptEvent],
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

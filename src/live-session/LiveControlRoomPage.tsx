import { useEffect, useMemo, useState } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import {
  StopCircle,
  Wifi,
  WifiOff,
  RefreshCw,
  AlertCircle,
  Clock,
  Sparkles,
  Target,
  Compass,
  ShieldAlert,
} from 'lucide-react';
import { apiClient } from '@/core/api/axiosClient';
import { useLiveSessionSocket } from '@/live-session/hooks/useLiveSessionSocket';
import { LiveTranscript } from '@/live-session/components/LiveTranscript';
import { LiveSteeringInput } from '@/live-session/components/LiveSteeringInput';
import { Button } from '@/components/ui/Button';
import { Card } from '@/components/ui/Card';
import type { Session, SessionDetails } from '@/types/session.types';
import type { LiveTranscriptItem } from '@/types/websocket.types';

const ANIMATION_LABELS_HE: Record<string, string> = {
  idle: 'בהמתנה רגועה',
  listen: 'מקשיבה בקשב',
  think: 'חושבת ומתבוננת',
  wave: 'מנופפת לשלום',
  talk_warm: 'שיחה חמה ואמפתית',
  talk_happy: 'שמחה ומעודדת',
  talk_curious: 'סקרנית ומתעניינת',
  talk_calm: 'טון רגוע ומרגיע',
  clap: 'מחיאת כפיים ועידוד',
  hug_gesture: 'מחווה חמה של חיבוק',
};

function formatAnimationLabel(triggerId: string): string {
  return ANIMATION_LABELS_HE[triggerId] ?? triggerId;
}

function formatElapsed(totalSeconds: number): string {
  const safe = Math.max(0, Math.floor(totalSeconds));
  const mins = Math.floor(safe / 60);
  const secs = safe % 60;
  return `${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`;
}

function getOrInitSessionStartMs(sessionId: string | undefined): number {
  if (!sessionId) return Date.now();
  const key = `live-session-start:${sessionId}`;
  try {
    const stored = sessionStorage.getItem(key);
    if (stored) {
      const parsed = Number(stored);
      if (Number.isFinite(parsed) && parsed > 0) {
        return parsed;
      }
    }
    const now = Date.now();
    sessionStorage.setItem(key, String(now));
    return now;
  } catch {
    return Date.now();
  }
}

export function LiveControlRoomPage() {
  const { sessionId } = useParams<{ sessionId: string }>();
  const navigate = useNavigate();

  const [sessionInfo, setSessionInfo] = useState<SessionDetails | null>(null);
  const [quotedMessage, setQuotedMessage] = useState<LiveTranscriptItem | null>(null);
  const [endingSession, setEndingSession] = useState(false);
  const [endError, setEndError] = useState<string | null>(null);
  const [sessionStartMs, setSessionStartMs] = useState<number>(() =>
    getOrInitSessionStartMs(sessionId),
  );
  const [elapsedSeconds, setElapsedSeconds] = useState<number>(() =>
    Math.max(0, Math.floor((Date.now() - getOrInitSessionStartMs(sessionId)) / 1000)),
  );

  const {
    status,
    messages,
    sessionEnded,
    errorMessage,
    sendSteering,
    reconnect,
    disconnect,
  } = useLiveSessionSocket(sessionId ?? '');

  // Load session metadata from Team 2 REST
  useEffect(() => {
    if (!sessionId) return;
    let mounted = true;

    const initialStart = getOrInitSessionStartMs(sessionId);
    setSessionStartMs(initialStart);
    setElapsedSeconds(Math.max(0, Math.floor((Date.now() - initialStart) / 1000)));

    apiClient
      .get<SessionDetails>(`/sessions/${encodeURIComponent(sessionId)}`)
      .then((res) => {
        if (!mounted) return;
        setSessionInfo(res.data);
        if (res.data.startedAt) {
          const startedMs = Date.parse(res.data.startedAt);
          if (!Number.isNaN(startedMs)) {
            setSessionStartMs(startedMs);
            setElapsedSeconds(Math.max(0, Math.floor((Date.now() - startedMs) / 1000)));
            try {
              sessionStorage.setItem(`live-session-start:${sessionId}`, String(startedMs));
            } catch {
              // Ignore storage quota errors
            }
          }
        }
      })
      .catch(() => {
        // Non-blocking: live control room remains usable even if metadata fetch fails
      });

    return () => {
      mounted = false;
    };
  }, [sessionId]);

  // Live session elapsed timer anchored to sessionStartMs (survives refresh & HMR)
  useEffect(() => {
    if (sessionEnded) return;
    const updateElapsed = () => {
      setElapsedSeconds(Math.max(0, Math.floor((Date.now() - sessionStartMs) / 1000)));
    };
    updateElapsed();
    const intervalId = setInterval(updateElapsed, 1000);
    return () => clearInterval(intervalId);
  }, [sessionEnded, sessionStartMs]);

  const latestAnimationTriggerId = useMemo(() => {
    for (let i = messages.length - 1; i >= 0; i -= 1) {
      const item = messages[i];
      if (item.speaker === 'CHARACTER' && item.animationTriggerId) {
        return item.animationTriggerId;
      }
    }
    return null;
  }, [messages]);

  // End session strictly via Team 2 REST, disconnect WS, navigate to /history
  async function handleEndSession() {
    if (!sessionId || endingSession) return;
    setEndingSession(true);
    setEndError(null);
    try {
      await apiClient.post<Session>(`/sessions/${encodeURIComponent(sessionId)}/end`);
      try {
        sessionStorage.removeItem(`live-session-start:${sessionId}`);
      } catch {
        // Ignore storage errors
      }
      disconnect();
      navigate('/history', { replace: true });
    } catch (err) {
      console.error('[LiveControlRoom] Failed to call /sessions/:id/end:', err);
      setEndError('סיום המפגש בשרת נכשל. אנא נסה שוב.');
    } finally {
      setEndingSession(false);
    }
  }

  const isConnected = status === 'connected';
  const isDisconnectedOrError = status === 'disconnected' || status === 'error';

  const statusLabel =
    status === 'connected'
      ? 'מחובר'
      : status === 'connecting'
      ? 'מתחבר...'
      : status === 'reconnecting'
      ? 'מתחבר מחדש...'
      : status === 'error'
      ? 'שגיאת חיבור'
      : 'מנותק';

  return (
    <div className="h-[calc(100vh-3rem)] flex flex-col" dir="rtl">
      {/* Header */}
      <div className="flex flex-wrap items-center justify-between gap-3 mb-4">
        <div className="flex items-center gap-3">
          <h1 className="text-xl font-bold text-gray-900">חדר שליטה חי</h1>
          <span
            className={`flex items-center gap-1.5 text-xs font-medium px-2.5 py-1 rounded-full ${
              isConnected
                ? 'bg-green-100 text-green-700'
                : status === 'connecting' || status === 'reconnecting'
                ? 'bg-yellow-100 text-yellow-700'
                : 'bg-red-100 text-red-700'
            }`}
          >
            {isConnected ? (
              <Wifi className="w-3 h-3" />
            ) : (
              <WifiOff className="w-3 h-3" />
            )}
            {statusLabel}
          </span>

          <span className="flex items-center gap-1 text-xs font-mono text-gray-600 bg-white border border-gray-200 px-2.5 py-1 rounded-full">
            <Clock className="w-3 h-3 text-gray-400" />
            {formatElapsed(elapsedSeconds)}
          </span>
        </div>

        <div className="flex items-center gap-2">
          {isDisconnectedOrError && !sessionEnded && (
            <Button
              variant="secondary"
              size="sm"
              onClick={reconnect}
              icon={<RefreshCw className="w-3.5 h-3.5" />}
            >
              התחבר מחדש
            </Button>
          )}

          <Button
            variant="danger"
            loading={endingSession}
            disabled={sessionEnded}
            onClick={handleEndSession}
            icon={<StopCircle className="w-4 h-4" />}
          >
            סיים מפגש
          </Button>
        </div>
      </div>

      {/* Banners */}
      {endError && (
        <div className="mb-3 bg-red-50 border border-red-200 rounded-xl px-4 py-2.5 flex items-center gap-2 text-xs text-red-700">
          <AlertCircle className="w-4 h-4 shrink-0" />
          <span>{endError}</span>
        </div>
      )}

      {errorMessage && (
        <div className="mb-3 bg-amber-50 border border-amber-200 rounded-xl px-4 py-2.5 flex items-center gap-2 text-xs text-amber-800">
          <AlertCircle className="w-4 h-4 shrink-0" />
          <span>{errorMessage}</span>
        </div>
      )}

      {sessionEnded && (
        <div className="mb-3 bg-blue-50 border border-blue-200 rounded-xl px-4 py-2.5 flex items-center justify-between gap-2 text-xs text-blue-800">
          <span>המפגש הסתיים בשרת. ניתן לעבור לארכיון המפגשים כדי לצפות בסיכום ובתמלול המלא.</span>
          <Button
            size="sm"
            variant="secondary"
            onClick={() => navigate('/history', { replace: true })}
          >
            לארכיון המפגשים
          </Button>
        </div>
      )}

      {/* Main grid */}
      <div className="flex-1 grid grid-cols-1 lg:grid-cols-3 gap-4 min-h-0">
        {/* Transcript – spans 2 cols */}
        <div className="lg:col-span-2 flex flex-col min-h-0">
          <Card className="flex-1 overflow-hidden p-0">
            <LiveTranscript
              messages={messages}
              isConnected={isConnected}
              selectedMessageId={quotedMessage?.id ?? null}
              onSelectMessage={(item) =>
                setQuotedMessage((prev) => (prev?.id === item.id ? null : item))
              }
            />
          </Card>
          <LiveSteeringInput
            onSendSteering={sendSteering}
            disabled={sessionEnded}
            quotedMessage={quotedMessage}
            onClearQuote={() => setQuotedMessage(null)}
          />
        </div>

        {/* Side therapist-friendly panel */}
        <div className="flex flex-col gap-3 overflow-y-auto">
          {/* Character live state — concise & human-readable */}
          <Card padding="md" className="border-gray-100">
            <div className="flex items-center justify-between mb-3">
              <div className="flex items-center gap-2">
                <div className="w-7 h-7 rounded-lg bg-therapy-soft flex items-center justify-center">
                  <Sparkles className="w-4 h-4 text-therapy-medium" />
                </div>
                <h2 className="text-sm font-semibold text-gray-900">מצב הדמות עכשיו</h2>
              </div>
              <span className="text-[11px] text-gray-400">
                {messages.length} הודעות
              </span>
            </div>

            <div className="rounded-xl bg-gray-50 border border-gray-100 px-3.5 py-2.5 flex items-center gap-2.5">
              <span
                className={`w-2.5 h-2.5 rounded-full shrink-0 ${
                  isConnected ? 'bg-therapy-medium animate-pulse-soft' : 'bg-gray-300'
                }`}
              />
              <span className="text-sm font-medium text-gray-800">
                {latestAnimationTriggerId
                  ? formatAnimationLabel(latestAnimationTriggerId)
                  : isConnected
                  ? 'מוכנה לשיחה'
                  : 'ממתינה לחיבור'}
              </span>
            </div>
          </Card>

          {/* Session plan — only what the therapist needs during the live talk */}
          {sessionInfo &&
            (sessionInfo.sessionGoals ||
              sessionInfo.focusTopics ||
              sessionInfo.sensitiveBoundaries) && (
              <Card padding="md" className="border-gray-100">
                <h2 className="text-sm font-semibold text-gray-900 mb-3">
                  מיקוד המפגש
                </h2>
                <div className="space-y-2.5 text-xs">
                  {sessionInfo.sessionGoals && (
                    <div className="rounded-xl bg-therapy-soft/45 border border-therapy-soft p-3">
                      <div className="flex items-center gap-1.5 font-semibold text-therapy-strong mb-1">
                        <Target className="w-3.5 h-3.5 shrink-0" />
                        <span>מטרה</span>
                      </div>
                      <p className="text-gray-700 leading-relaxed whitespace-pre-wrap">
                        {sessionInfo.sessionGoals}
                      </p>
                    </div>
                  )}

                  {sessionInfo.focusTopics && (
                    <div className="rounded-xl bg-brand-50/70 border border-brand-100 p-3">
                      <div className="flex items-center gap-1.5 font-semibold text-brand-700 mb-1">
                        <Compass className="w-3.5 h-3.5 shrink-0" />
                        <span>נושאים לשיחה</span>
                      </div>
                      <p className="text-gray-700 leading-relaxed whitespace-pre-wrap">
                        {sessionInfo.focusTopics}
                      </p>
                    </div>
                  )}

                  {sessionInfo.sensitiveBoundaries && (
                    <div className="rounded-xl bg-rose-50/80 border border-rose-200/80 p-3">
                      <div className="flex items-center gap-1.5 font-semibold text-rose-700 mb-1">
                        <ShieldAlert className="w-3.5 h-3.5 shrink-0" />
                        <span>גבולות רגישים</span>
                      </div>
                      <p className="text-rose-900/90 leading-relaxed whitespace-pre-wrap">
                        {sessionInfo.sensitiveBoundaries}
                      </p>
                    </div>
                  )}
                </div>
              </Card>
            )}
        </div>
      </div>
    </div>
  );
}

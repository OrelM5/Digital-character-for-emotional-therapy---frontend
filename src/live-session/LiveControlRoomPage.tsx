import { useEffect, useMemo, useState } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import {
  StopCircle,
  Wifi,
  WifiOff,
  RefreshCw,
  AlertCircle,
  Clock,
} from 'lucide-react';
import { apiClient } from '@/core/api/axiosClient';
import { useLiveSessionSocket } from '@/live-session/hooks/useLiveSessionSocket';
import { LiveTranscript } from '@/live-session/components/LiveTranscript';
import { LiveSteeringInput } from '@/live-session/components/LiveSteeringInput';
import { Button } from '@/components/ui/Button';
import { Card } from '@/components/ui/Card';
import type { Session, SessionDetails } from '@/types/session.types';

function formatElapsed(totalSeconds: number): string {
  const safe = Math.max(0, Math.floor(totalSeconds));
  const mins = Math.floor(safe / 60);
  const secs = safe % 60;
  return `${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`;
}

export function LiveControlRoomPage() {
  const { sessionId } = useParams<{ sessionId: string }>();
  const navigate = useNavigate();

  const [sessionInfo, setSessionInfo] = useState<SessionDetails | null>(null);
  const [endingSession, setEndingSession] = useState(false);
  const [endError, setEndError] = useState<string | null>(null);
  const [elapsedSeconds, setElapsedSeconds] = useState(0);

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

    apiClient
      .get<SessionDetails>(`/sessions/${encodeURIComponent(sessionId)}`)
      .then((res) => {
        if (!mounted) return;
        setSessionInfo(res.data);
        if (res.data.startedAt) {
          const startedMs = Date.parse(res.data.startedAt);
          if (!Number.isNaN(startedMs)) {
            setElapsedSeconds(Math.max(0, Math.floor((Date.now() - startedMs) / 1000)));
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

  // Live session elapsed timer
  useEffect(() => {
    if (sessionEnded) return;
    const intervalId = setInterval(() => {
      setElapsedSeconds((prev) => prev + 1);
    }, 1000);
    return () => clearInterval(intervalId);
  }, [sessionEnded]);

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
            <LiveTranscript messages={messages} isConnected={isConnected} />
          </Card>
          <LiveSteeringInput
            onSendSteering={sendSteering}
            disabled={sessionEnded}
          />
        </div>

        {/* Side status & session metadata panel */}
        <div className="flex flex-col gap-4 overflow-y-auto">
          <Card title="מידע על המפגש">
            <dl className="text-xs space-y-2 text-gray-600">
              <div className="flex justify-between">
                <dt>סטטוס חיבור</dt>
                <dd className="font-medium">{statusLabel}</dd>
              </div>
              <div className="flex justify-between">
                <dt>משך מפגש</dt>
                <dd className="font-mono font-medium">{formatElapsed(elapsedSeconds)}</dd>
              </div>
              <div className="flex justify-between">
                <dt>הודעות בתמלול</dt>
                <dd className="font-medium">{messages.length}</dd>
              </div>
              {latestAnimationTriggerId && (
                <div className="flex justify-between">
                  <dt>אנימציה אחרונה</dt>
                  <dd className="font-mono text-therapy-medium">
                    {latestAnimationTriggerId}
                  </dd>
                </div>
              )}
            </dl>
          </Card>

          {sessionInfo && (
            <Card title="מטרות וגבולות המפגש">
              <div className="space-y-3 text-xs text-gray-700">
                {sessionInfo.sessionGoals && (
                  <div>
                    <p className="font-semibold text-gray-900 mb-0.5">מטרות המפגש</p>
                    <p className="text-gray-600 whitespace-pre-wrap">
                      {sessionInfo.sessionGoals}
                    </p>
                  </div>
                )}
                {sessionInfo.focusTopics && (
                  <div>
                    <p className="font-semibold text-gray-900 mb-0.5">נושאי מיקוד</p>
                    <p className="text-gray-600 whitespace-pre-wrap">
                      {sessionInfo.focusTopics}
                    </p>
                  </div>
                )}
                {sessionInfo.sensitiveBoundaries && (
                  <div>
                    <p className="font-semibold text-red-700 mb-0.5">גבולות ונושאים רגישים</p>
                    <p className="text-gray-600 whitespace-pre-wrap">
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

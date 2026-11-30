import { useMemo, useState } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import { StopCircle, Wifi, WifiOff } from 'lucide-react';
import { apiClient } from '@/core/api/axiosClient';
import { useLiveSessionSocket } from './hooks/useLiveSessionSocket';
import { LiveTranscript } from './components/LiveTranscript';
import { LiveSteeringInput } from './components/LiveSteeringInput';
import { Button } from '@/components/ui/Button';
import { Card } from '@/components/ui/Card';
import type { Session } from '@/types/session.types';

export function LiveControlRoomPage() {
  const { sessionId } = useParams<{ sessionId: string }>();
  const navigate = useNavigate();

  const [endingSession, setEndingSession] = useState(false);

  const { status, messages, sendSteering, disconnect } = useLiveSessionSocket(
    sessionId ?? '',
  );

  const latestAnimationTriggerId = useMemo(() => {
    for (let i = messages.length - 1; i >= 0; i -= 1) {
      const item = messages[i];
      if (item.speaker === 'CHARACTER' && item.animationTriggerId) {
        return item.animationTriggerId;
      }
    }
    return null;
  }, [messages]);

  // Session lifecycle: End session strictly via Team 2 REST, disconnect WS, navigate to /history
  async function handleEndSession() {
    if (!sessionId || endingSession) return;
    setEndingSession(true);
    try {
      await apiClient.post<Session>(`/sessions/${sessionId}/end`);
    } catch (err) {
      console.error('[LiveControlRoom] Failed to call /sessions/:id/end:', err);
    } finally {
      disconnect();
      setEndingSession(false);
      navigate('/history', { replace: true });
    }
  }

  const isConnected = status === 'connected';

  return (
    <div className="h-[calc(100vh-3rem)] flex flex-col">
      {/* Header */}
      <div className="flex items-center justify-between mb-4">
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
            {status === 'connected'
              ? 'מחובר'
              : status === 'connecting'
              ? 'מתחבר...'
              : status === 'reconnecting'
              ? 'מתחבר מחדש...'
              : 'מנותק'}
          </span>
        </div>

        <Button
          variant="danger"
          loading={endingSession}
          onClick={handleEndSession}
          icon={<StopCircle className="w-4 h-4" />}
        >
          סיים מפגש
        </Button>
      </div>

      {/* Main grid */}
      <div className="flex-1 grid grid-cols-3 gap-4 min-h-0">
        {/* Transcript – spans 2 cols */}
        <div className="col-span-2 flex flex-col min-h-0">
          <Card className="flex-1 overflow-hidden p-0">
            <LiveTranscript messages={messages} />
          </Card>
          <LiveSteeringInput
            onSendSteering={sendSteering}
            disabled={!isConnected}
          />
        </div>

        {/* Side status panel */}
        <div className="flex flex-col gap-4">
          <Card title="מידע על הסשן">
            <dl className="text-xs space-y-2 text-gray-600">
              <div className="flex justify-between">
                <dt>מזהה סשן</dt>
                <dd className="font-mono text-gray-500 truncate max-w-[120px]">
                  {sessionId}
                </dd>
              </div>
              <div className="flex justify-between">
                <dt>סטטוס חיבור</dt>
                <dd className="font-medium">{status}</dd>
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
        </div>
      </div>
    </div>
  );
}

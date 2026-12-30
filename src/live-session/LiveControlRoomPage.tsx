import { useEffect, useMemo, useRef, useState } from 'react';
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
  FileText,
  Save,
  CheckCircle2,
} from 'lucide-react';
import { apiClient } from '@/core/api/axiosClient';
import { useLiveSessionSocket } from '@/live-session/hooks/useLiveSessionSocket';
import { LiveTranscript } from '@/live-session/components/LiveTranscript';
import { LiveSteeringInput } from '@/live-session/components/LiveSteeringInput';
import { Button } from '@/components/ui/Button';
import { Card } from '@/components/ui/Card';
import type { Patient } from '@/types/patient.types';
import type { Character } from '@/types/character.types';
import type {
  Session,
  SessionDetails,
  UpdateSessionNotesRequest,
} from '@/types/session.types';
import type { LiveTranscriptItem } from '@/types/websocket.types';

type SideTab = 'focus' | 'notes';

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

function getNotesDraftKey(sessionId: string): string {
  return `live-session-notes-draft:${sessionId}`;
}

function getNotesDraft(sessionId: string): string | null {
  try {
    return sessionStorage.getItem(getNotesDraftKey(sessionId));
  } catch {
    return null;
  }
}

function saveNotesDraft(sessionId: string, value: string): void {
  try {
    sessionStorage.setItem(getNotesDraftKey(sessionId), value);
  } catch {
    // Ignore storage quota errors
  }
}

function clearNotesDraft(sessionId: string): void {
  try {
    sessionStorage.removeItem(getNotesDraftKey(sessionId));
  } catch {
    // Ignore storage errors
  }
}

export function LiveControlRoomPage() {
  const { sessionId } = useParams<{ sessionId: string }>();
  const navigate = useNavigate();

  const [sessionInfo, setSessionInfo] = useState<SessionDetails | null>(null);
  const [patientName, setPatientName] = useState<string | undefined>(undefined);
  const [character, setCharacter] = useState<Character | null>(null);
  const [quotedMessage, setQuotedMessage] = useState<LiveTranscriptItem | null>(null);
  const [confirmEndSession, setConfirmEndSession] = useState(false);
  const [endingSession, setEndingSession] = useState(false);
  const [endError, setEndError] = useState<string | null>(null);

  // Side panel state (Live Notes default / Focus)
  const [sideTab, setSideTab] = useState<SideTab>('notes');
  const [notes, setNotes] = useState('');
  const [savedNotesSnapshot, setSavedNotesSnapshot] = useState('');
  const [savingNotes, setSavingNotes] = useState(false);
  const [notesSaved, setNotesSaved] = useState(false);
  const [notesError, setNotesError] = useState<string | null>(null);
  const notesTextareaRef = useRef<HTMLTextAreaElement>(null);
  const notesSavedTimerRef = useRef<number | null>(null);
  const notesInitializedRef = useRef(false);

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

  useEffect(() => {
    return () => {
      if (notesSavedTimerRef.current !== null) {
        window.clearTimeout(notesSavedTimerRef.current);
      }
    };
  }, []);

  // Load session, patient, and character metadata from Team 2 REST
  useEffect(() => {
    if (!sessionId) return;
    let mounted = true;

    const initialStart = getOrInitSessionStartMs(sessionId);
    setSessionStartMs(initialStart);
    setElapsedSeconds(Math.max(0, Math.floor((Date.now() - initialStart) / 1000)));
    setPatientName(undefined);
    setCharacter(null);
    notesInitializedRef.current = false;
    setNotes('');
    setSavedNotesSnapshot('');
    setNotesError(null);
    setNotesSaved(false);

    apiClient
      .get<SessionDetails>(`/sessions/${encodeURIComponent(sessionId)}`)
      .then((res) => {
        if (!mounted) return;
        const details = res.data;
        setSessionInfo(details);

        const serverNotes = details.therapistSessionNotes ?? '';
        const storedDraft = getNotesDraft(sessionId);
        setSavedNotesSnapshot(serverNotes);
        if (storedDraft !== null && storedDraft !== serverNotes) {
          setNotes(storedDraft);
        } else {
          setNotes(serverNotes);
        }
        notesInitializedRef.current = true;

        if (details.startedAt) {
          const startedMs = Date.parse(details.startedAt);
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

        const fetchPatient = details.patientId
          ? apiClient
              .get<Patient>(`/patients/${encodeURIComponent(details.patientId)}`)
              .then((pRes) => {
                if (mounted && pRes.data?.displayAlias) {
                  setPatientName(pRes.data.displayAlias);
                }
              })
              .catch(() => {
                // Non-blocking fallback
              })
          : Promise.resolve();

        const fetchCharacter = details.characterId
          ? apiClient
              .get<Character[]>('/characters')
              .then((cRes) => {
                if (!mounted || !Array.isArray(cRes.data)) return;
                const matched = cRes.data.find((c) => c.id === details.characterId) ?? null;
                setCharacter(matched);
              })
              .catch(() => {
                // Non-blocking fallback
              })
          : Promise.resolve();

        void Promise.all([fetchPatient, fetchCharacter]);
      })
      .catch(() => {
        if (!mounted) return;
        const storedDraft = getNotesDraft(sessionId);
        if (storedDraft !== null) {
          setNotes(storedDraft);
        }
        notesInitializedRef.current = true;
      });

    return () => {
      mounted = false;
    };
  }, [sessionId]);

  useEffect(() => {
    if (sessionEnded) {
      setConfirmEndSession(false);
    }
  }, [sessionEnded]);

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

  const animationDisplayMap = useMemo(() => {
    const map = new Map<string, string>();
    if (character?.availableAnimations) {
      for (const anim of character.availableAnimations) {
        map.set(anim.animationTriggerId, anim.displayName);
      }
    }
    return map;
  }, [character]);

  const latestAnimationTriggerId = useMemo(() => {
    for (let i = messages.length - 1; i >= 0; i -= 1) {
      const item = messages[i];
      if (item.speaker === 'CHARACTER' && item.animationTriggerId) {
        return item.animationTriggerId;
      }
    }
    return null;
  }, [messages]);

  const liveCharacterStateLabel = useMemo(() => {
    if (!isFinite(elapsedSeconds) || sessionEnded) {
      return 'המפגש הסתיים';
    }
    if (latestAnimationTriggerId) {
      return animationDisplayMap.get(latestAnimationTriggerId) ?? 'בשיחה';
    }
    return status === 'connected' ? 'מוכנה לשיחה' : 'ממתינה לחיבור';
  }, [animationDisplayMap, elapsedSeconds, latestAnimationTriggerId, sessionEnded, status]);

  const hasUnsavedNotes = notes !== savedNotesSnapshot;

  // Auto-backup unsaved live notes draft to sessionStorage
  useEffect(() => {
    if (!sessionId || !notesInitializedRef.current) return;
    if (notes !== savedNotesSnapshot) {
      saveNotesDraft(sessionId, notes);
    } else {
      clearNotesDraft(sessionId);
    }
  }, [sessionId, notes, savedNotesSnapshot]);

  async function handleSaveNotes() {
    if (!sessionId || savingNotes) return;
    setSavingNotes(true);
    setNotesError(null);
    setNotesSaved(false);
    const payload: UpdateSessionNotesRequest = {
      therapistSessionNotes: notes,
    };
    try {
      const res = await apiClient.patch<Session>(
        `/sessions/${encodeURIComponent(sessionId)}/notes`,
        payload,
      );
      const persisted = res.data?.therapistSessionNotes ?? notes;
      setSavedNotesSnapshot(persisted);
      clearNotesDraft(sessionId);
      setNotesSaved(true);
      if (notesSavedTimerRef.current !== null) {
        window.clearTimeout(notesSavedTimerRef.current);
      }
      notesSavedTimerRef.current = window.setTimeout(() => {
        setNotesSaved(false);
        notesSavedTimerRef.current = null;
      }, 3000);
    } catch {
      setNotesError('שמירת ההערות נכשלה. נסה שוב.');
    } finally {
      setSavingNotes(false);
    }
  }

  function handleQuoteToNotes(item: LiveTranscriptItem) {
    const time = new Date(item.timestampMs).toLocaleTimeString('he-IL', {
      hour: '2-digit',
      minute: '2-digit',
    });
    const quoteLine = `״${item.content}״ (${time})\n`;
    setNotes((prev) => {
      if (!prev) return quoteLine;
      return prev.endsWith('\n') ? `${prev}${quoteLine}` : `${prev}\n${quoteLine}`;
    });
    setNotesSaved(false);
    setNotesError(null);
    setSideTab('notes');
    window.setTimeout(() => {
      notesTextareaRef.current?.focus();
    }, 0);
  }

  // End session strictly via Team 2 REST, disconnect WS, navigate to /history
  async function handleEndSession() {
    if (!sessionId || endingSession) return;
    setEndingSession(true);
    setEndError(null);
    try {
      if (hasUnsavedNotes) {
        const payload: UpdateSessionNotesRequest = {
          therapistSessionNotes: notes,
        };
        try {
          await apiClient.patch<Session>(
            `/sessions/${encodeURIComponent(sessionId)}/notes`,
            payload,
          );
          setSavedNotesSnapshot(notes);
        } catch {
          // Do not block ending the session if notes save fails
        }
      }

      await apiClient.post<Session>(`/sessions/${encodeURIComponent(sessionId)}/end`);
      try {
        sessionStorage.removeItem(`live-session-start:${sessionId}`);
      } catch {
        // Ignore storage errors
      }
      clearNotesDraft(sessionId);
      disconnect();
      navigate('/history', { replace: true });
    } catch (err) {
      console.error('[LiveControlRoom] Failed to call /sessions/:id/end:', err);
      setEndError('סיום המפגש נכשל. אנא נסה שוב.');
      setConfirmEndSession(false);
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

  const hasFocusContent = Boolean(
    sessionInfo &&
      (sessionInfo.sessionGoals ||
        sessionInfo.focusTopics ||
        sessionInfo.sensitiveBoundaries),
  );

  return (
    <div className="h-[calc(100vh-3rem)] flex flex-col" dir="rtl">
      {/* Header */}
      <div className="flex flex-wrap items-center justify-between gap-3 mb-4">
        <div className="flex flex-wrap items-center gap-3 min-w-0">
          <h1 className="text-2xl font-bold text-gray-900 truncate">
            מפגש חי{patientName ? ` · ${patientName}` : ''}
          </h1>

          <span
            className={`inline-flex items-center gap-1.5 text-sm font-medium px-3 py-1 rounded-full ${
              isConnected
                ? 'bg-emerald-50 text-emerald-700 border border-emerald-200'
                : status === 'connecting' || status === 'reconnecting'
                ? 'bg-amber-50 text-amber-800 border border-amber-200'
                : 'bg-red-50 text-red-700 border border-red-200'
            }`}
          >
            {isConnected ? (
              <Wifi className="w-3.5 h-3.5" />
            ) : (
              <WifiOff className="w-3.5 h-3.5" />
            )}
            {statusLabel}
          </span>

          <span className="inline-flex items-center gap-1.5 text-sm font-mono text-gray-700 bg-white border border-gray-200 px-3 py-1 rounded-full">
            <Clock className="w-3.5 h-3.5 text-gray-400" />
            {formatElapsed(elapsedSeconds)}
          </span>
        </div>

        <div className="flex items-center gap-2 shrink-0">
          {isDisconnectedOrError && !sessionEnded && (
            <Button
              variant="secondary"
              size="md"
              onClick={reconnect}
              icon={<RefreshCw className="w-4 h-4" />}
            >
              התחבר מחדש
            </Button>
          )}

          <Button
            variant="danger"
            size="md"
            disabled={sessionEnded || endingSession || confirmEndSession}
            onClick={() => setConfirmEndSession(true)}
            icon={<StopCircle className="w-4 h-4" />}
          >
            סיים מפגש
          </Button>
        </div>
      </div>

      {/* End Session Confirmation Banner */}
      {confirmEndSession && !sessionEnded && (
        <div
          role="alert"
          className="mb-3 bg-red-50 border border-red-200 rounded-2xl px-5 py-3.5 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3"
        >
          <span className="text-base font-semibold text-red-800">
            לסיים את המפגש הפעיל?
          </span>
          <div className="flex items-center gap-2.5 shrink-0">
            <Button
              variant="danger"
              size="md"
              loading={endingSession}
              onClick={() => void handleEndSession()}
            >
              כן, סיים מפגש
            </Button>
            <Button
              variant="secondary"
              size="md"
              disabled={endingSession}
              onClick={() => setConfirmEndSession(false)}
            >
              ביטול
            </Button>
          </div>
        </div>
      )}

      {/* Banners */}
      {endError && (
        <div className="mb-3 bg-red-50 border border-red-200 rounded-xl px-4 py-3 flex items-center gap-2 text-sm text-red-700">
          <AlertCircle className="w-4 h-4 shrink-0" />
          <span>{endError}</span>
        </div>
      )}

      {errorMessage && (
        <div className="mb-3 bg-amber-50 border border-amber-200 rounded-xl px-4 py-3 flex items-center gap-2 text-sm text-amber-800">
          <AlertCircle className="w-4 h-4 shrink-0" />
          <span>{errorMessage}</span>
        </div>
      )}

      {sessionEnded && (
        <div className="mb-3 bg-blue-100 border border-blue-200 rounded-xl px-5 py-3.5 flex flex-wrap items-center justify-between gap-3 text-sm text-blue-700">
          <span className="font-medium">
            המפגש הסתיים. ניתן לעבור להיסטוריית המפגשים כדי לצפות בסיכום ובתמלול.
          </span>
          <Button
            size="md"
            variant="secondary"
            onClick={() => navigate('/history', { replace: true })}
          >
            להיסטוריית המפגשים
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
              patientName={patientName}
              characterName={character?.name}
              selectedMessageId={quotedMessage?.id ?? null}
              onSelectMessage={(item) =>
                setQuotedMessage((prev) => (prev?.id === item.id ? null : item))
              }
              onQuoteToNotes={handleQuoteToNotes}
            />
          </Card>
          <LiveSteeringInput
            onSendSteering={sendSteering}
            disabled={sessionEnded}
            patientName={patientName}
            characterName={character?.name}
            quotedMessage={quotedMessage}
            onClearQuote={() => setQuotedMessage(null)}
          />
        </div>

        {/* Side panel: Character State + Tabbed Focus/Notes */}
        <div className="flex flex-col gap-4 min-h-0">
          {/* Character live state — DB-backed display names only */}
          <Card padding="md" className="border-gray-200 shrink-0">
            <div className="flex items-center justify-between gap-2 mb-3">
              <div className="flex items-center gap-2 min-w-0">
                <div className="w-8 h-8 rounded-lg bg-therapy-soft flex items-center justify-center shrink-0">
                  <Sparkles className="w-4 h-4 text-therapy-medium" />
                </div>
                <div className="min-w-0">
                  <h2 className="text-base font-bold text-gray-900 truncate">
                    מצב הדמות עכשיו
                  </h2>
                  {character?.name && (
                    <p className="text-xs text-gray-500 truncate">{character.name}</p>
                  )}
                </div>
              </div>
              <span className="text-xs text-gray-500 shrink-0">
                {messages.length} הודעות
              </span>
            </div>

            <div className="rounded-xl bg-gray-50 border border-gray-200 px-4 py-3 flex items-center gap-3">
              <span
                className={`w-2.5 h-2.5 rounded-full shrink-0 ${
                  isConnected && !sessionEnded
                    ? 'bg-therapy-medium animate-pulse-soft'
                    : 'bg-gray-300'
                }`}
              />
              <span className="text-base font-medium text-gray-800">
                {liveCharacterStateLabel}
              </span>
            </div>
          </Card>

          {/* Clean 2-Tab Card: Session Focus | Live Therapist Notes */}
          <Card padding="md" className="flex-1 min-h-0 flex flex-col border-gray-200">
            <div
              role="tablist"
              aria-label="הערות ופרטי מפגש"
              className="grid grid-cols-2 gap-1.5 p-1 bg-gray-100 rounded-xl mb-4 shrink-0"
            >
              <button
                type="button"
                role="tab"
                aria-selected={sideTab === 'notes'}
                onClick={() => setSideTab('notes')}
                className={`py-2 px-3 rounded-lg text-sm font-semibold transition-colors inline-flex items-center justify-center gap-1.5 ${
                  sideTab === 'notes'
                    ? 'bg-white text-gray-900 shadow-sm'
                    : 'text-gray-600 hover:text-gray-900'
                }`}
              >
                <FileText className="w-3.5 h-3.5 shrink-0" />
                <span>הערות מטפל</span>
                {hasUnsavedNotes && (
                  <span
                    className="w-2 h-2 rounded-full bg-amber-500 shrink-0"
                    title="יש שינויים שלא נשמרו"
                  />
                )}
              </button>
              <button
                type="button"
                role="tab"
                aria-selected={sideTab === 'focus'}
                onClick={() => setSideTab('focus')}
                className={`py-2 px-3 rounded-lg text-sm font-semibold transition-colors ${
                  sideTab === 'focus'
                    ? 'bg-white text-gray-900 shadow-sm'
                    : 'text-gray-600 hover:text-gray-900'
                }`}
              >
                מיקוד המפגש
              </button>
            </div>

            {sideTab === 'focus' ? (
              <div className="flex-1 overflow-y-auto space-y-3 text-sm sm:text-base">
                {hasFocusContent ? (
                  <>
                    {sessionInfo?.sessionGoals && (
                      <div className="rounded-xl bg-therapy-soft/45 border border-purple-200 p-3.5">
                        <div className="flex items-center gap-1.5 text-sm font-semibold text-therapy-strong mb-1">
                          <Target className="w-4 h-4 shrink-0" />
                          <span>מטרה</span>
                        </div>
                        <p className="text-gray-700 leading-relaxed whitespace-pre-wrap">
                          {sessionInfo.sessionGoals}
                        </p>
                      </div>
                    )}

                    {sessionInfo?.focusTopics && (
                      <div className="rounded-xl bg-gray-50 border border-gray-200 p-3.5">
                        <div className="flex items-center gap-1.5 text-sm font-semibold text-gray-800 mb-1">
                          <Compass className="w-4 h-4 text-therapy-medium shrink-0" />
                          <span>נושאים לשיחה</span>
                        </div>
                        <p className="text-gray-700 leading-relaxed whitespace-pre-wrap">
                          {sessionInfo.focusTopics}
                        </p>
                      </div>
                    )}

                    {sessionInfo?.sensitiveBoundaries && (
                      <div className="rounded-xl bg-amber-50/70 border border-amber-200 p-3.5">
                        <div className="flex items-center gap-1.5 text-sm font-semibold text-amber-900 mb-1">
                          <ShieldAlert className="w-4 h-4 text-amber-700 shrink-0" />
                          <span>גבולות רגישים</span>
                        </div>
                        <p className="text-amber-950 leading-relaxed whitespace-pre-wrap">
                          {sessionInfo.sensitiveBoundaries}
                        </p>
                      </div>
                    )}
                  </>
                ) : (
                  <p className="text-sm text-gray-500 text-center py-8">
                    לא הוגדר מיקוד למפגש זה.
                  </p>
                )}
              </div>
            ) : (
              <div className="flex-1 min-h-0 flex flex-col space-y-3">
                <div className="flex items-center justify-between gap-2 text-xs shrink-0">
                  <span className="text-gray-500">
                    לציטוט דברי {patientName || 'הילד/ה'}, לחץ על סמל הפתק בתמלול
                  </span>
                  {notesSaved ? (
                    <span className="inline-flex items-center gap-1 text-emerald-700 bg-emerald-50 px-2.5 py-0.5 rounded-full border border-emerald-200 font-medium shrink-0">
                      <CheckCircle2 className="w-3.5 h-3.5" />
                      נשמר
                    </span>
                  ) : (
                    hasUnsavedNotes && (
                      <span className="text-amber-800 bg-amber-50 px-2.5 py-0.5 rounded-full border border-amber-200 font-medium shrink-0">
                        לא נשמר
                      </span>
                    )
                  )}
                </div>

                {notesError && (
                  <div className="bg-red-50 border border-red-200 rounded-xl px-3 py-2 flex items-center gap-2 text-xs text-red-700 shrink-0">
                    <AlertCircle className="w-3.5 h-3.5 shrink-0" />
                    <span>{notesError}</span>
                  </div>
                )}

                <textarea
                  ref={notesTextareaRef}
                  rows={7}
                  value={notes}
                  onChange={(e) => {
                    setNotes(e.target.value);
                    if (notesSaved) setNotesSaved(false);
                    if (notesError) setNotesError(null);
                  }}
                  placeholder="רשום הערות ותובנות תוך כדי המפגש..."
                  className="flex-1 min-h-[160px] w-full border border-gray-300 rounded-xl p-3.5 text-base bg-white placeholder-gray-400 focus:outline-none focus:ring-2 focus:ring-therapy-medium transition-colors leading-relaxed resize-none"
                />

                <div className="flex justify-end shrink-0">
                  <Button
                    type="button"
                    variant="primary"
                    size="md"
                    loading={savingNotes}
                    disabled={!hasUnsavedNotes || savingNotes || !sessionId}
                    icon={<Save className="w-4 h-4" />}
                    onClick={() => void handleSaveNotes()}
                  >
                    שמור הערות
                  </Button>
                </div>
              </div>
            )}
          </Card>
        </div>
      </div>
    </div>
  );
}

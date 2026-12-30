import { useEffect, useMemo, useRef, useState } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import {
  StopCircle,
  Wifi,
  WifiOff,
  RefreshCw,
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
import { SessionWrapUpView } from '@/live-session/components/SessionWrapUpView';
import { Button } from '@/components/ui/Button';
import { Card } from '@/components/ui/Card';
import { Badge } from '@/components/ui/Badge';
import { Alert } from '@/components/ui/Alert';
import { Modal } from '@/components/ui/Modal';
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
  const [showWrapUp, setShowWrapUp] = useState(false);
  const [finalDurationSeconds, setFinalDurationSeconds] = useState<number | null>(null);
  const [refreshingSummary, setRefreshingSummary] = useState(false);
  const summaryPollTimerRef = useRef<number | null>(null);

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
      if (summaryPollTimerRef.current !== null) {
        window.clearTimeout(summaryPollTimerRef.current);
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
    setShowWrapUp(false);
    setFinalDurationSeconds(null);
    setRefreshingSummary(false);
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
        if (details.status === 'COMPLETED') {
          setFinalDurationSeconds(details.durationSeconds ?? null);
          setShowWrapUp(true);
        }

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
    if (sessionEnded || showWrapUp) return;
    const updateElapsed = () => {
      setElapsedSeconds(Math.max(0, Math.floor((Date.now() - sessionStartMs) / 1000)));
    };
    updateElapsed();
    const intervalId = setInterval(updateElapsed, 1000);
    return () => clearInterval(intervalId);
  }, [sessionEnded, showWrapUp, sessionStartMs]);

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

  async function handleSaveNotes(): Promise<boolean> {
    if (!sessionId || savingNotes) return false;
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
      return true;
    } catch {
      setNotesError('שמירת ההערות נכשלה. נסה שוב.');
      return false;
    } finally {
      setSavingNotes(false);
    }
  }

  async function handleRefreshSummary() {
    if (!sessionId || refreshingSummary) return;
    setRefreshingSummary(true);
    try {
      const res = await apiClient.get<SessionDetails>(
        `/sessions/${encodeURIComponent(sessionId)}`,
      );
      const details = res.data;
      setSessionInfo((prev) => (prev ? { ...prev, ...details } : details));
      if (typeof details.durationSeconds === 'number') {
        setFinalDurationSeconds(details.durationSeconds);
      }
    } catch {
      // Keep current wrap-up data if refresh fails
    } finally {
      setRefreshingSummary(false);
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

  // End session strictly via Team 2 REST, disconnect WS, and open calm wrap-up screen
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

      const endRes = await apiClient.post<Session>(
        `/sessions/${encodeURIComponent(sessionId)}/end`,
      );
      try {
        sessionStorage.removeItem(`live-session-start:${sessionId}`);
      } catch {
        // Ignore storage errors
      }
      clearNotesDraft(sessionId);
      disconnect();

      const endedData = endRes.data;
      setSessionInfo((prev) =>
        prev
          ? { ...prev, ...endedData, status: 'COMPLETED' }
          : { ...endedData, status: 'COMPLETED', transcript: [] },
      );
      setFinalDurationSeconds(endedData?.durationSeconds ?? elapsedSeconds);
      setConfirmEndSession(false);
      setShowWrapUp(true);

      if (!endedData?.aiSummary) {
        if (summaryPollTimerRef.current !== null) {
          window.clearTimeout(summaryPollTimerRef.current);
        }
        summaryPollTimerRef.current = window.setTimeout(() => {
          void handleRefreshSummary();
          summaryPollTimerRef.current = null;
        }, 3000);
      }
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

  if (showWrapUp && sessionId) {
    const resolvedDuration =
      finalDurationSeconds ?? sessionInfo?.durationSeconds ?? elapsedSeconds;
    const resolvedMessageCount =
      messages.length > 0 ? messages.length : (sessionInfo?.transcript?.length ?? 0);

    return (
      <SessionWrapUpView
        patientName={patientName}
        patientId={sessionInfo?.patientId}
        sessionId={sessionId}
        durationSeconds={resolvedDuration}
        messageCount={resolvedMessageCount}
        sessionGoals={sessionInfo?.sessionGoals}
        aiSummary={sessionInfo?.aiSummary}
        refreshingSummary={refreshingSummary}
        onRefreshSummary={() => void handleRefreshSummary()}
        notes={notes}
        onNotesChange={(value) => {
          setNotes(value);
          if (notesSaved) setNotesSaved(false);
          if (notesError) setNotesError(null);
        }}
        hasUnsavedNotes={hasUnsavedNotes}
        savingNotes={savingNotes}
        notesSaved={notesSaved}
        notesError={notesError}
        onSaveNotes={handleSaveNotes}
        onNavigate={(path) => navigate(path, { replace: true })}
      />
    );
  }

  return (
    <div className="min-h-[calc(100vh-5.5rem)] lg:h-[calc(100vh-4rem)] flex flex-col gap-3" dir="rtl">
      {/* Calm Control Header */}
      <header className="flex flex-wrap items-center justify-between gap-3 pb-3 border-b border-line shrink-0">
        <div className="flex flex-wrap items-center gap-2.5 min-w-0">
          <h1 className="text-xl sm:text-2xl font-semibold text-ink truncate">
            מפגש חי{patientName ? ` · ${patientName}` : ''}
          </h1>

          <Badge
            variant={
              isConnected
                ? 'success'
                : status === 'connecting' || status === 'reconnecting'
                ? 'warning'
                : 'danger'
            }
            dot
            pulse={isConnected || status === 'connecting' || status === 'reconnecting'}
            icon={
              isConnected ? (
                <Wifi className="w-3 h-3" />
              ) : (
                <WifiOff className="w-3 h-3" />
              )
            }
          >
            {statusLabel}
          </Badge>

          <span
            className="inline-flex items-center gap-1.5 text-xs font-medium tabular-nums text-ink-secondary bg-surface border border-line px-2.5 py-1 rounded-full"
            aria-label="משך המפגש"
          >
            <Clock className="w-3.5 h-3.5 text-ink-muted" aria-hidden="true" />
            {formatElapsed(elapsedSeconds)}
          </span>
        </div>

        <div className="flex items-center gap-3 shrink-0">
          {isDisconnectedOrError && !sessionEnded && (
            <Button
              variant="secondary"
              size="sm"
              onClick={reconnect}
              icon={<RefreshCw className="w-4 h-4" />}
            >
              התחבר מחדש
            </Button>
          )}

          {/* Safely separated, restrained End Session control */}
          <div className="border-s border-line ps-3">
            <button
              type="button"
              disabled={sessionEnded || endingSession || confirmEndSession}
              onClick={() => setConfirmEndSession(true)}
              className="inline-flex items-center justify-center gap-1.5 min-h-[36px] px-3.5 py-1.5 rounded-lg text-sm font-medium bg-surface text-status-danger-ink border border-status-danger-border hover:bg-status-danger-bg transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-status-danger disabled:opacity-50 disabled:pointer-events-none"
            >
              <StopCircle className="w-4 h-4 shrink-0" aria-hidden="true" />
              <span>סיים מפגש</span>
            </button>
          </div>
        </div>
      </header>

      {/* End Session Confirmation Modal */}
      <Modal
        isOpen={confirmEndSession && !sessionEnded}
        onClose={() => {
          if (!endingSession) setConfirmEndSession(false);
        }}
        role="alertdialog"
        size="sm"
        title="סיום המפגש הפעיל"
        icon={<StopCircle className="w-5 h-5" />}
        closeLabel="סגור"
        footer={
          <>
            <Button
              type="button"
              variant="secondary"
              size="md"
              disabled={endingSession}
              onClick={() => setConfirmEndSession(false)}
            >
              המשך מפגש
            </Button>
            <Button
              type="button"
              variant="danger"
              size="md"
              loading={endingSession}
              disabled={endingSession}
              icon={<StopCircle className="w-4 h-4" />}
              onClick={() => void handleEndSession()}
            >
              כן, סיים מפגש
            </Button>
          </>
        }
      >
        <p className="text-sm text-ink-secondary">האם לסיים את המפגש?</p>
      </Modal>

      {/* Banners */}
      {endError && (
        <Alert variant="error" className="shrink-0">
          {endError}
        </Alert>
      )}

      {errorMessage && (
        <Alert variant="warning" className="shrink-0">
          {errorMessage}
        </Alert>
      )}

      {sessionEnded && (
        <Alert
          variant="info"
          className="shrink-0"
          action={
            <div className="flex flex-wrap items-center gap-2">
              <Button
                size="sm"
                variant="primary"
                onClick={() => {
                  setFinalDurationSeconds(sessionInfo?.durationSeconds ?? elapsedSeconds);
                  setShowWrapUp(true);
                  void handleRefreshSummary();
                }}
              >
                מעבר למסך סגירה וסיכום
              </Button>
              <Button
                size="sm"
                variant="secondary"
                onClick={() => navigate('/history', { replace: true })}
              >
                להיסטוריית המפגשים
              </Button>
            </div>
          }
        >
          המפגש הסתיים מהצד השני. ניתן לעבור למסך הסיכום כדי להשלים הערות או לצפות בהיסטוריה.
        </Alert>
      )}

      {/* Main workspace grid */}
      <div className="flex-1 grid grid-cols-1 lg:grid-cols-3 gap-4 min-h-0">
        {/* Unified Transcript + Steering frame (2 cols) */}
        <section className="lg:col-span-2 flex flex-col min-h-[460px] lg:min-h-0 bg-surface rounded-2xl border border-line shadow-card overflow-hidden">
          <div className="flex-1 min-h-0 overflow-hidden">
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
          </div>
          <LiveSteeringInput
            onSendSteering={sendSteering}
            disabled={sessionEnded}
            patientName={patientName}
            characterName={character?.name}
            quotedMessage={quotedMessage}
            onClearQuote={() => setQuotedMessage(null)}
          />
        </section>

        {/* Side panel: Character State + Tabbed Notes/Focus */}
        <aside className="flex flex-col gap-4 min-h-0">
          {/* Character live state */}
          <Card padding="md" className="shrink-0 space-y-3">
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-2.5 min-w-0">
                <div className="w-8 h-8 rounded-lg bg-therapy-soft text-therapy-ink border border-therapy-border flex items-center justify-center shrink-0">
                  <Sparkles className="w-4 h-4" aria-hidden="true" />
                </div>
                <div className="min-w-0">
                  <h2 className="text-sm font-semibold text-ink truncate">
                    מצב הדמות עכשיו
                  </h2>
                  {character?.name && (
                    <p className="text-xs text-ink-muted truncate">{character.name}</p>
                  )}
                </div>
              </div>
              <span className="text-xs text-ink-muted tabular-nums shrink-0">
                {messages.length} הודעות
              </span>
            </div>

            <div className="rounded-xl bg-surface-muted/70 border border-line px-3.5 py-2.5 flex items-center gap-2.5">
              <span
                className={`w-2 h-2 rounded-full shrink-0 ${
                  isConnected && !sessionEnded
                    ? 'bg-therapy-medium animate-pulse-soft'
                    : 'bg-line-strong'
                }`}
                aria-hidden="true"
              />
              <span className="text-sm font-medium text-ink">
                {liveCharacterStateLabel}
              </span>
            </div>
          </Card>

          {/* Clean 2-Tab Card: Live Notes | Session Focus */}
          <Card padding="md" className="flex-1 min-h-[280px] lg:min-h-0 flex flex-col">
            <div
              role="tablist"
              aria-label="הערות ופרטי מפגש"
              className="grid grid-cols-2 gap-1 p-1 bg-surface-muted rounded-xl border border-line/60 mb-3.5 shrink-0"
            >
              <button
                type="button"
                role="tab"
                aria-selected={sideTab === 'notes'}
                onClick={() => setSideTab('notes')}
                className={`py-2 px-2.5 rounded-lg text-xs sm:text-sm font-semibold transition-colors inline-flex items-center justify-center gap-1.5 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-therapy-medium ${
                  sideTab === 'notes'
                    ? 'bg-surface text-ink shadow-card border border-line/80'
                    : 'text-ink-secondary hover:text-ink border border-transparent'
                }`}
              >
                <FileText className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                <span>הערות מטפל</span>
                {hasUnsavedNotes && (
                  <span
                    className="w-2 h-2 rounded-full bg-status-warning-ink shrink-0"
                    title="יש שינויים שלא נשמרו"
                    aria-label="יש שינויים שלא נשמרו"
                  />
                )}
              </button>
              <button
                type="button"
                role="tab"
                aria-selected={sideTab === 'focus'}
                onClick={() => setSideTab('focus')}
                className={`py-2 px-2.5 rounded-lg text-xs sm:text-sm font-semibold transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-therapy-medium ${
                  sideTab === 'focus'
                    ? 'bg-surface text-ink shadow-card border border-line/80'
                    : 'text-ink-secondary hover:text-ink border border-transparent'
                }`}
              >
                מיקוד המפגש
              </button>
            </div>

            {sideTab === 'focus' ? (
              <div className="flex-1 overflow-y-auto space-y-3 text-sm">
                {hasFocusContent ? (
                  <>
                    {sessionInfo?.sessionGoals && (
                      <div className="rounded-xl bg-therapy-soft/60 border border-therapy-border p-3.5 space-y-1">
                        <div className="flex items-center gap-1.5 text-xs font-semibold text-therapy-ink">
                          <Target className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                          <span>מטרה</span>
                        </div>
                        <p className="text-ink leading-relaxed whitespace-pre-wrap">
                          {sessionInfo.sessionGoals}
                        </p>
                      </div>
                    )}

                    {sessionInfo?.focusTopics && (
                      <div className="rounded-xl bg-surface-muted/60 border border-line p-3.5 space-y-1">
                        <div className="flex items-center gap-1.5 text-xs font-semibold text-ink">
                          <Compass className="w-3.5 h-3.5 text-therapy-ink shrink-0" aria-hidden="true" />
                          <span>נושאים לשיחה</span>
                        </div>
                        <p className="text-ink-secondary leading-relaxed whitespace-pre-wrap">
                          {sessionInfo.focusTopics}
                        </p>
                      </div>
                    )}

                    {sessionInfo?.sensitiveBoundaries && (
                      <div className="rounded-xl bg-status-warning-bg border border-status-warning-border p-3.5 space-y-1">
                        <div className="flex items-center gap-1.5 text-xs font-semibold text-status-warning-ink">
                          <ShieldAlert className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                          <span>גבולות רגישים</span>
                        </div>
                        <p className="text-status-warning-ink leading-relaxed whitespace-pre-wrap">
                          {sessionInfo.sensitiveBoundaries}
                        </p>
                      </div>
                    )}
                  </>
                ) : (
                  <p className="text-sm text-ink-muted text-center py-8">
                    לא הוגדר מיקוד למפגש זה.
                  </p>
                )}
              </div>
            ) : (
              <div className="flex-1 min-h-0 flex flex-col space-y-2.5">
                <div className="flex items-center justify-between gap-2 text-xs shrink-0">
                  <span className="text-ink-muted truncate">
                    לציטוט דברי {patientName || 'הילד/ה'}, לחץ על סמל הפתק בתמלול
                  </span>
                  {notesSaved ? (
                    <Badge variant="success" icon={<CheckCircle2 className="w-3 h-3" />}>
                      נשמר
                    </Badge>
                  ) : (
                    hasUnsavedNotes && (
                      <Badge variant="warning">לא נשמר</Badge>
                    )
                  )}
                </div>

                {notesError && (
                  <Alert variant="error" className="py-2 px-3 text-xs shrink-0">
                    {notesError}
                  </Alert>
                )}

                <textarea
                  ref={notesTextareaRef}
                  aria-label="הערות מטפל תוך כדי המפגש"
                  rows={7}
                  value={notes}
                  onChange={(e) => {
                    setNotes(e.target.value);
                    if (notesSaved) setNotesSaved(false);
                    if (notesError) setNotesError(null);
                  }}
                  placeholder="רשום הערות ותובנות תוך כדי המפגש..."
                  className="flex-1 min-h-[140px] w-full border border-line-strong rounded-xl p-3 text-sm sm:text-[15px] bg-surface text-ink placeholder:text-ink-muted focus:outline-none focus:ring-2 focus:ring-therapy-medium/30 focus:border-therapy-medium transition-colors leading-relaxed resize-none"
                />

                <div className="flex justify-end shrink-0">
                  <Button
                    type="button"
                    variant="primary"
                    size="sm"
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
        </aside>
      </div>
    </div>
  );
}

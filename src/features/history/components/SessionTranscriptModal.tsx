import { useState, useEffect, useMemo, useRef, useCallback } from 'react';
import {
  X,
  Sparkles,
  Bot,
  User,
  Wand2,
  Calendar,
  Clock,
  Save,
  CheckCircle2,
  FileText,
  MessageSquare,
  Search,
  RefreshCw,
  Target,
  Compass,
  ShieldAlert,
  Eye,
  EyeOff,
  ChevronDown,
  Printer,
} from 'lucide-react';
import { Button } from '@/components/ui/Button';
import { Input } from '@/components/ui/Input';
import { Badge } from '@/components/ui/Badge';
import { Alert } from '@/components/ui/Alert';
import { updateTherapistNotes } from '@/features/history/api/historyApi';
import {
  formatDurationHe,
  formatSessionDateTimeHe,
  resolveDurationSeconds,
} from '@/features/history/utils/formatSessionTime';
import { printSessionSummary } from '@/features/history/utils/printSessionSummary';
import type { SessionDetails } from '@/types/session.types';

export interface SessionTranscriptModalProps {
  isOpen: boolean;
  onClose: () => void;
  session: SessionDetails | null;
  sessionNumber?: number;
  loadingTranscript?: boolean;
  patientDisplayName?: string;
  characterDisplayName?: string;
  onNotesUpdated?: (sessionId: string, newNotes: string) => void;
}

export function SessionTranscriptModal({
  isOpen,
  onClose,
  session,
  sessionNumber,
  loadingTranscript = false,
  patientDisplayName,
  characterDisplayName,
  onNotesUpdated,
}: SessionTranscriptModalProps) {
  const [notes, setNotes] = useState('');
  const [savedNotesSnapshot, setSavedNotesSnapshot] = useState('');
  const [savingNotes, setSavingNotes] = useState(false);
  const [saveSuccess, setSaveSuccess] = useState(false);
  const [saveError, setSaveError] = useState<string | null>(null);
  const [confirmClose, setConfirmClose] = useState(false);
  const [transcriptQuery, setTranscriptQuery] = useState('');
  const [showSteering, setShowSteering] = useState(true);
  const saveTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  useEffect(() => {
    if (session) {
      const initialNotes = session.therapistSessionNotes || '';
      setNotes(initialNotes);
      setSavedNotesSnapshot(initialNotes);
      setSaveSuccess(false);
      setSaveError(null);
      setConfirmClose(false);
      setTranscriptQuery('');
      setShowSteering(true);
    }
  }, [session?.id]);

  useEffect(() => {
    return () => {
      if (saveTimerRef.current) {
        clearTimeout(saveTimerRef.current);
      }
    };
  }, []);

  const hasUnsavedChanges = notes !== savedNotesSnapshot;

  const requestClose = useCallback(() => {
    if (hasUnsavedChanges) {
      setConfirmClose(true);
    } else {
      onClose();
    }
  }, [hasUnsavedChanges, onClose]);

  const handleForceClose = () => {
    setConfirmClose(false);
    onClose();
  };

  // Close on Escape key (with unsaved-changes guard)
  useEffect(() => {
    const handleKeyDown = (e: globalThis.KeyboardEvent) => {
      if (e.key === 'Escape' && isOpen) {
        requestClose();
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [isOpen, requestClose]);

  const visibleMessages = useMemo(() => {
    if (!session) return [];
    const term = transcriptQuery.trim().toLowerCase();
    return session.transcript.filter((msg) => {
      if (!showSteering && msg.speaker === 'THERAPIST_STEERING') {
        return false;
      }
      if (!term) return true;
      return msg.content.toLowerCase().includes(term);
    });
  }, [session, transcriptQuery, showSteering]);

  if (!isOpen || !session) return null;

  const dateTime = formatSessionDateTimeHe(session.startedAt || session.endedAt);
  const durationLabel = formatDurationHe(resolveDurationSeconds(session));
  const hasSessionPlan = Boolean(
    session.sessionGoals || session.focusTopics || session.sensitiveBoundaries,
  );

  const handleSaveNotes = async () => {
    setSavingNotes(true);
    setSaveSuccess(false);
    setSaveError(null);
    try {
      const updated = await updateTherapistNotes(session.id, notes);
      const persisted = updated.therapistSessionNotes ?? notes;
      setSavedNotesSnapshot(persisted);
      setConfirmClose(false);
      setSaveSuccess(true);
      if (onNotesUpdated) {
        onNotesUpdated(session.id, persisted);
      }
      if (saveTimerRef.current) {
        clearTimeout(saveTimerRef.current);
      }
      saveTimerRef.current = setTimeout(() => setSaveSuccess(false), 3000);
    } catch {
      setSaveError('שמירת ההערות נכשלה. בדוק את החיבור ונסה שוב.');
    } finally {
      setSavingNotes(false);
    }
  };

  return (
    <div
      dir="rtl"
      className="fixed inset-0 z-50 flex items-center justify-center p-2 sm:p-4 lg:p-6 bg-ink/45 transition-opacity"
      onClick={requestClose}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="session-transcript-modal-title"
        className="relative w-full max-w-6xl bg-surface rounded-2xl shadow-elevated border border-line flex flex-col h-[92vh] overflow-hidden text-start text-ink"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Modal Header */}
        <div className="flex items-start sm:items-center justify-between gap-3 px-4 sm:px-6 py-4 border-b border-line bg-surface shrink-0">
          <div className="flex items-center gap-3 min-w-0 flex-1">
            <div className="w-10 h-10 rounded-xl bg-therapy-soft text-therapy-ink border border-therapy-border flex items-center justify-center shrink-0">
              <MessageSquare className="w-5 h-5" aria-hidden="true" />
            </div>
            <div className="min-w-0">
              <h2
                id="session-transcript-modal-title"
                className="text-lg sm:text-xl font-semibold text-ink truncate"
              >
                {patientDisplayName || session.patientId}
                {sessionNumber ? (
                  <span className="font-normal text-ink-muted tabular-nums">
                    {' '}· מפגש {sessionNumber}
                  </span>
                ) : null}
              </h2>
              <div className="flex flex-wrap items-center gap-x-2.5 gap-y-1 text-xs sm:text-sm text-ink-muted mt-0.5 tabular-nums">
                <Badge variant="accent" icon={<Bot className="w-3.5 h-3.5" />}>
                  {characterDisplayName || session.characterId}
                </Badge>
                {dateTime && (
                  <span className="inline-flex items-center gap-1">
                    <Calendar className="w-3.5 h-3.5" aria-hidden="true" />
                    <span>{dateTime.dateLabel}</span>
                    <span dir="ltr">{dateTime.timeLabel}</span>
                  </span>
                )}
                {durationLabel && (
                  <span className="inline-flex items-center gap-1">
                    <Clock className="w-3.5 h-3.5" aria-hidden="true" />
                    {durationLabel}
                  </span>
                )}
              </div>
            </div>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            <Button
              type="button"
              variant="secondary"
              size="sm"
              aria-label="הדפסה או שמירה כ-PDF"
              icon={<Printer className="w-4 h-4" />}
              onClick={() =>
                printSessionSummary({
                  patientName: patientDisplayName || session.patientId,
                  sessionNumber,
                  dateLabel: dateTime?.dateLabel,
                  timeLabel: dateTime?.timeLabel,
                  durationLabel,
                  aiSummary: session.aiSummary,
                  therapistNotes: notes,
                  sessionGoals: session.sessionGoals,
                  focusTopics: session.focusTopics,
                  sensitiveBoundaries: session.sensitiveBoundaries,
                })
              }
            >
              <span className="sm:hidden">PDF</span>
              <span className="hidden sm:inline">הדפסה / PDF</span>
            </Button>

            <button
              type="button"
              onClick={requestClose}
              aria-label="סגור חלונית"
              title="סגור"
              className="inline-flex items-center justify-center w-9 h-9 rounded-lg border border-line bg-surface text-ink-secondary hover:text-ink hover:bg-surface-muted transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-therapy-medium shrink-0"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>

        {/* Unsaved Notes Confirmation Bar */}
        {confirmClose && (
          <div className="px-5 py-3 border-b border-status-warning-border bg-status-warning-bg shrink-0">
            <Alert
              variant="warning"
              className="border-0 p-0 bg-transparent"
              action={
                <div className="flex items-center gap-2">
                  <Button
                    type="button"
                    variant="danger"
                    size="sm"
                    onClick={handleForceClose}
                  >
                    סגור בלי לשמור
                  </Button>
                  <Button
                    type="button"
                    variant="secondary"
                    size="sm"
                    onClick={() => setConfirmClose(false)}
                  >
                    המשך עריכה
                  </Button>
                </div>
              }
            >
              יש הערות שלא נשמרו. לסגור בלי לשמור?
            </Alert>
          </div>
        )}

        {/* 2-Column Body: Transcript (main read column) + Summary & Notes (side) */}
        <div className="flex-1 min-h-0 grid grid-cols-1 lg:grid-cols-12 overflow-hidden">
          {/* Transcript Column (7/12 on desktop) */}
          <div className="lg:col-span-7 flex flex-col min-h-0 border-b lg:border-b-0 lg:border-e border-line">
            {/* Transcript Toolbar */}
            <div className="px-4 sm:px-5 py-3 bg-surface border-b border-line flex flex-wrap items-center gap-2.5 shrink-0">
              <div className="flex-1 min-w-[180px]">
                <Input
                  aria-label="חיפוש בתמליל"
                  value={transcriptQuery}
                  onChange={(e) => setTranscriptQuery(e.target.value)}
                  placeholder="חיפוש בתמליל..."
                  icon={<Search className="w-4 h-4" />}
                  className="py-1.5 text-sm rounded-lg"
                  endAdornment={
                    transcriptQuery ? (
                      <button
                        type="button"
                        onClick={() => setTranscriptQuery('')}
                        aria-label="נקה חיפוש בתמליל"
                        className="inline-flex items-center justify-center w-7 h-7 text-ink-muted hover:text-ink rounded-md"
                      >
                        <X className="w-3.5 h-3.5" />
                      </button>
                    ) : undefined
                  }
                />
              </div>

              <button
                type="button"
                aria-pressed={showSteering}
                onClick={() => setShowSteering((prev) => !prev)}
                className={`inline-flex items-center gap-1.5 px-3 min-h-[36px] rounded-lg text-xs font-medium border transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-therapy-medium ${
                  showSteering
                    ? 'bg-status-warning-bg text-status-warning-ink border-status-warning-border'
                    : 'bg-surface-muted text-ink-secondary border-line hover:text-ink'
                }`}
              >
                {showSteering ? (
                  <Eye className="w-3.5 h-3.5" aria-hidden="true" />
                ) : (
                  <EyeOff className="w-3.5 h-3.5" aria-hidden="true" />
                )}
                הנחיות מטפל
              </button>

              <span className="text-xs text-ink-muted tabular-nums">
                {visibleMessages.length} הודעות
              </span>
            </div>

            {/* Scrollable Messages — comfortable reading column */}
            <div className="flex-1 overflow-y-auto p-4 sm:p-6 bg-canvas">
              <div className="max-w-[68ch] mx-auto space-y-4">
                {loadingTranscript ? (
                  <div className="flex flex-col items-center justify-center py-20 text-ink-muted" role="status">
                    <RefreshCw className="w-6 h-6 text-therapy-medium animate-spin mb-3" />
                    <p className="text-sm font-medium">טוען את התמליל...</p>
                  </div>
                ) : visibleMessages.length === 0 ? (
                  <div className="text-center py-20 text-ink-muted text-sm">
                    {session.transcript.length === 0
                      ? 'לא נשמרו הודעות למפגש זה.'
                      : 'לא נמצאו הודעות התואמות לחיפוש.'}
                  </div>
                ) : (
                  visibleMessages.map((msg) => {
                    const timeStr = new Date(msg.timestamp).toLocaleTimeString('he-IL', {
                      hour: '2-digit',
                      minute: '2-digit',
                    });

                    if (msg.speaker === 'THERAPIST_STEERING') {
                      return (
                        <div
                          key={msg.sequenceNumber}
                          className="mx-auto w-full max-w-lg p-3.5 bg-status-warning-bg rounded-xl border border-dashed border-status-warning-border text-sm text-status-warning-ink"
                        >
                          <div className="flex items-center justify-between gap-2 mb-1.5">
                            <span className="inline-flex items-center gap-1.5 font-semibold">
                              <Wand2 className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                              הנחיית מטפל סמויה
                            </span>
                            <span className="text-xs opacity-80 tabular-nums">{timeStr}</span>
                          </div>
                          <p className="leading-relaxed whitespace-pre-wrap">
                            {msg.content}
                          </p>
                        </div>
                      );
                    }

                    const isChild = msg.speaker === 'CHILD';

                    return (
                      <div
                        key={msg.sequenceNumber}
                        className={`flex items-start gap-2.5 ${
                          isChild ? 'flex-row' : 'flex-row-reverse'
                        }`}
                      >
                        <div
                          className={`w-8 h-8 rounded-full flex items-center justify-center shrink-0 mt-0.5 ${
                            isChild
                              ? 'bg-status-info-bg text-status-info-ink border border-status-info-border'
                              : 'bg-therapy-soft text-therapy-ink border border-therapy-border'
                          }`}
                          aria-hidden="true"
                        >
                          {isChild ? <User className="w-4 h-4" /> : <Bot className="w-4 h-4" />}
                        </div>

                        <div
                          className={`max-w-[82%] rounded-2xl px-4 py-3 text-[15px] leading-relaxed space-y-1 border ${
                            isChild
                              ? 'bg-surface border-line text-ink'
                              : 'bg-therapy-soft border-therapy-border text-ink'
                          }`}
                        >
                          <div
                            className={`flex items-center justify-between gap-4 text-xs ${
                              isChild ? 'text-ink-muted' : 'text-therapy-ink-muted'
                            }`}
                          >
                            <span
                              className={`font-semibold ${
                                isChild ? 'text-ink-secondary' : 'text-therapy-ink'
                              }`}
                            >
                              {isChild
                                ? patientDisplayName || 'הילד/ה'
                                : characterDisplayName || session.characterId}
                            </span>
                            <span className="tabular-nums">{timeStr}</span>
                          </div>

                          <p className="whitespace-pre-wrap">{msg.content}</p>
                        </div>
                      </div>
                    );
                  })
                )}
              </div>
            </div>
          </div>

          {/* Side Column (5/12 on desktop): AI Summary + Notes + Collapsible Plan */}
          <div className="lg:col-span-5 flex flex-col min-h-0 overflow-y-auto p-4 sm:p-5 space-y-4 bg-surface">
            {/* AI Summary — distinct clinical synthesis framing */}
            {session.aiSummary && (
              <section className="bg-therapy-soft/65 rounded-xl p-5 border border-therapy-border space-y-2.5">
                <div className="flex items-center gap-2">
                  <Sparkles className="w-4 h-4 text-therapy-ink shrink-0" aria-hidden="true" />
                  <h3 className="font-semibold text-therapy-ink text-sm">סיכום אוטומטי (AI)</h3>
                </div>
                <p className="text-sm sm:text-[15px] text-ink leading-relaxed whitespace-pre-wrap">
                  {session.aiSummary}
                </p>
              </section>
            )}

            {/* Editable Therapist Notes — distinct muted working framing */}
            <section className="flex-1 flex flex-col p-5 bg-surface-muted/55 rounded-xl border border-line space-y-3">
              <div className="flex items-center justify-between gap-2">
                <div className="flex items-center gap-2">
                  <FileText className="w-4 h-4 text-ink-secondary shrink-0" aria-hidden="true" />
                  <h3 className="text-sm font-semibold text-ink">הערות מטפל</h3>
                </div>
                {saveSuccess ? (
                  <Badge variant="success" icon={<CheckCircle2 className="w-3 h-3" />}>
                    נשמר
                  </Badge>
                ) : (
                  hasUnsavedChanges && (
                    <Badge variant="warning">שינויים שלא נשמרו</Badge>
                  )
                )}
              </div>

              {saveError && <Alert variant="error">{saveError}</Alert>}

              <textarea
                aria-label="הערות מטפל למפגש"
                rows={7}
                className="flex-1 min-h-[160px] w-full border border-line-strong rounded-xl p-3.5 text-sm sm:text-[15px] bg-surface text-ink placeholder:text-ink-muted focus:outline-none focus:ring-2 focus:ring-therapy-medium/30 focus:border-therapy-medium transition-colors leading-relaxed resize-y"
                placeholder="כתיבת הערות ותובנות מהמפגש..."
                value={notes}
                onChange={(e) => {
                  setNotes(e.target.value);
                  if (confirmClose) setConfirmClose(false);
                }}
              />

              <div className="flex items-center justify-end pt-1">
                <Button
                  type="button"
                  variant="primary"
                  size="sm"
                  loading={savingNotes}
                  disabled={!hasUnsavedChanges || savingNotes}
                  icon={<Save className="w-4 h-4" />}
                  onClick={() => void handleSaveNotes()}
                >
                  שמור הערות
                </Button>
              </div>
            </section>

            {/* Collapsible Session Plan Details */}
            {hasSessionPlan && (
              <details className="group rounded-xl border border-line bg-surface overflow-hidden">
                <summary className="list-none flex items-center justify-between px-4 py-3 cursor-pointer text-sm font-medium text-ink-secondary hover:bg-surface-muted/60 hover:text-ink transition-colors">
                  <span>פרטי המפגש שהוגדרו</span>
                  <ChevronDown className="w-4 h-4 text-ink-muted transition-transform group-open:rotate-180" aria-hidden="true" />
                </summary>
                <div className="px-4 pb-4 pt-3 space-y-3 text-sm border-t border-line">
                  {session.sessionGoals && (
                    <div className="flex items-start gap-2">
                      <Target className="w-4 h-4 text-therapy-ink shrink-0 mt-0.5" aria-hidden="true" />
                      <div>
                        <span className="font-semibold text-ink">מטרות: </span>
                        <span className="text-ink-secondary whitespace-pre-wrap leading-relaxed">
                          {session.sessionGoals}
                        </span>
                      </div>
                    </div>
                  )}

                  {session.focusTopics && (
                    <div className="flex items-start gap-2">
                      <Compass className="w-4 h-4 text-brand-600 shrink-0 mt-0.5" aria-hidden="true" />
                      <div>
                        <span className="font-semibold text-ink">נושאי מיקוד: </span>
                        <span className="text-ink-secondary whitespace-pre-wrap leading-relaxed">
                          {session.focusTopics}
                        </span>
                      </div>
                    </div>
                  )}

                  {session.sensitiveBoundaries && (
                    <div className="flex items-start gap-2">
                      <ShieldAlert className="w-4 h-4 text-status-warning-ink shrink-0 mt-0.5" aria-hidden="true" />
                      <div>
                        <span className="font-semibold text-status-warning-ink">גבולות רגישים: </span>
                        <span className="text-status-warning-ink/90 whitespace-pre-wrap leading-relaxed">
                          {session.sensitiveBoundaries}
                        </span>
                      </div>
                    </div>
                  )}
                </div>
              </details>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}

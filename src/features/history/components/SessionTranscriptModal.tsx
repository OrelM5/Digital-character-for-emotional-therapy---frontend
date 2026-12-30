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
  AlertCircle,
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
      className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-5 bg-black/50 backdrop-blur-xs transition-opacity"
      onClick={requestClose}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="session-transcript-modal-title"
        className="relative w-full max-w-6xl bg-white rounded-2xl shadow-2xl border border-gray-100 flex flex-col h-[92vh] overflow-hidden text-right"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Modal Header */}
        <div className="flex items-center justify-between px-6 py-4 border-b border-gray-100 bg-gray-50/80 shrink-0">
          <div className="flex items-center gap-3.5 min-w-0">
            <div className="w-11 h-11 rounded-xl bg-therapy-soft text-therapy-medium flex items-center justify-center shrink-0">
              <MessageSquare className="w-5 h-5" />
            </div>
            <div className="min-w-0">
              <h2
                id="session-transcript-modal-title"
                className="text-xl font-bold text-gray-900 truncate"
              >
                {patientDisplayName || session.patientId}
                {sessionNumber ? (
                  <span className="font-medium text-gray-500"> · מפגש {sessionNumber}</span>
                ) : null}
              </h2>
              <div className="flex flex-wrap items-center gap-x-2.5 gap-y-1 text-sm text-gray-600 mt-0.5">
                <span className="inline-flex items-center gap-1 font-medium text-therapy-strong">
                  <Bot className="w-4 h-4 text-therapy-medium" />
                  {characterDisplayName || session.characterId}
                </span>
                {dateTime && (
                  <>
                    <span className="text-gray-300">·</span>
                    <span className="inline-flex items-center gap-1.5">
                      <Calendar className="w-4 h-4 text-gray-400" />
                      <span>{dateTime.dateLabel}</span>
                      <span dir="ltr" className="font-mono text-gray-500">
                        {dateTime.timeLabel}
                      </span>
                    </span>
                  </>
                )}
                {durationLabel && (
                  <>
                    <span className="text-gray-300">·</span>
                    <span className="inline-flex items-center gap-1 font-medium text-gray-700">
                      <Clock className="w-4 h-4 text-gray-400" />
                      {durationLabel}
                    </span>
                  </>
                )}
              </div>
            </div>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            <button
              type="button"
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
              className="inline-flex items-center justify-center gap-2 px-3.5 py-2 rounded-xl text-sm font-semibold bg-therapy-soft text-therapy-strong border border-purple-200 hover:bg-purple-100 transition-colors"
            >
              <Printer className="w-4 h-4 shrink-0" />
              <span>הדפסה / PDF</span>
            </button>

            <button
              type="button"
              onClick={requestClose}
              aria-label="סגור חלונית"
              className="inline-flex items-center justify-center w-10 h-10 rounded-xl border border-gray-200 bg-white text-gray-600 hover:text-gray-900 hover:bg-gray-100 transition-colors shrink-0"
              title="סגור"
            >
              <X className="w-5 h-5" />
            </button>
          </div>
        </div>

        {/* Unsaved Notes Confirmation Bar */}
        {confirmClose && (
          <div className="px-6 py-3 bg-amber-50 border-b border-amber-200 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3 shrink-0">
            <span className="text-sm sm:text-base font-medium text-amber-950">
              יש הערות שלא נשמרו. לסגור בלי לשמור?
            </span>
            <div className="flex items-center gap-2 shrink-0">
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
          </div>
        )}

        {/* 2-Column Body: Transcript (main) + Summary & Notes (side) */}
        <div className="flex-1 min-h-0 grid grid-cols-1 lg:grid-cols-12 overflow-hidden">
          {/* Transcript Column (7/12 on desktop) */}
          <div className="lg:col-span-7 flex flex-col min-h-0 border-b lg:border-b-0 lg:border-l border-gray-100">
            {/* Transcript Toolbar */}
            <div className="px-5 py-3 bg-white border-b border-gray-100 flex flex-wrap items-center gap-2.5 shrink-0">
              <div className="relative flex-1 min-w-[180px]">
                <Search className="w-4 h-4 text-gray-400 absolute right-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                <input
                  type="text"
                  value={transcriptQuery}
                  onChange={(e) => setTranscriptQuery(e.target.value)}
                  placeholder="חיפוש בתמליל..."
                  className="w-full border border-gray-200 rounded-xl pr-9 pl-8 py-2 text-sm bg-gray-50 focus:outline-none focus:ring-2 focus:ring-therapy-medium transition-colors"
                />
                {transcriptQuery && (
                  <button
                    type="button"
                    onClick={() => setTranscriptQuery('')}
                    aria-label="נקה חיפוש בתמליל"
                    className="absolute left-2.5 top-1/2 -translate-y-1/2 text-gray-400 hover:text-gray-700"
                  >
                    <X className="w-4 h-4" />
                  </button>
                )}
              </div>

              <button
                type="button"
                onClick={() => setShowSteering((prev) => !prev)}
                className={`inline-flex items-center gap-1.5 px-3 py-2 rounded-xl text-xs font-medium border transition-colors ${
                  showSteering
                    ? 'bg-amber-50 text-amber-800 border-amber-200'
                    : 'bg-gray-50 text-gray-500 border-gray-200 hover:bg-gray-100'
                }`}
              >
                {showSteering ? (
                  <Eye className="w-3.5 h-3.5" />
                ) : (
                  <EyeOff className="w-3.5 h-3.5" />
                )}
                הנחיות מטפל
              </button>

              <span className="text-xs text-gray-500">
                {visibleMessages.length} הודעות
              </span>
            </div>

            {/* Scrollable Messages */}
            <div className="flex-1 overflow-y-auto p-5 space-y-4 bg-gray-50/70">
              {loadingTranscript ? (
                <div className="flex flex-col items-center justify-center py-20 text-gray-500">
                  <RefreshCw className="w-7 h-7 text-therapy-medium animate-spin mb-3" />
                  <p className="text-base font-medium">טוען את התמליל...</p>
                </div>
              ) : visibleMessages.length === 0 ? (
                <div className="text-center py-20 text-gray-500 text-base">
                  {session.transcript.length === 0
                    ? 'לא נשמרו הודעות למפגש זה.'
                    : 'לא נמצאו הודעות התואמות לחיפוש.'}
                </div>
              ) : (
                visibleMessages.map((msg) => {
                  if (msg.speaker === 'THERAPIST_STEERING') {
                    return (
                      <div
                        key={msg.sequenceNumber}
                        className="mx-auto w-full max-w-lg p-3.5 bg-amber-50/90 rounded-xl border border-dashed border-amber-300 text-sm"
                      >
                        <div className="flex items-center justify-between mb-1.5">
                          <span className="inline-flex items-center gap-1.5 font-semibold text-amber-800">
                            <Wand2 className="w-4 h-4 text-amber-600" />
                            הנחיית מטפל
                          </span>
                          <span className="text-xs text-amber-700 font-mono">
                            {new Date(msg.timestamp).toLocaleTimeString('he-IL', {
                              hour: '2-digit',
                              minute: '2-digit',
                            })}
                          </span>
                        </div>
                        <p className="text-amber-950 leading-relaxed whitespace-pre-wrap">
                          {msg.content}
                        </p>
                      </div>
                    );
                  }

                  const isChild = msg.speaker === 'CHILD';

                  return (
                    <div
                      key={msg.sequenceNumber}
                      className={`flex items-start gap-3 ${
                        isChild ? 'flex-row' : 'flex-row-reverse'
                      }`}
                    >
                      <div
                        className={`w-9 h-9 rounded-full flex items-center justify-center shrink-0 ${
                          isChild
                            ? 'bg-blue-100 text-blue-700 border border-blue-200'
                            : 'bg-purple-100 text-therapy-strong border border-purple-200'
                        }`}
                      >
                        {isChild ? <User className="w-4 h-4" /> : <Bot className="w-4 h-4" />}
                      </div>

                      <div
                        className={`max-w-[82%] rounded-2xl px-4 py-3 text-base leading-relaxed shadow-xs space-y-1 ${
                          isChild
                            ? 'bg-white border border-gray-200 text-gray-900 rounded-tr-none'
                            : 'bg-therapy-soft/75 border border-purple-200/80 text-purple-950 rounded-tl-none'
                        }`}
                      >
                        <div className="flex items-center justify-between gap-4 text-xs text-gray-500">
                          <span className="font-semibold text-gray-700">
                            {isChild
                              ? patientDisplayName || 'הילד/ה'
                              : characterDisplayName || session.characterId}
                          </span>
                          <span className="font-mono">
                            {new Date(msg.timestamp).toLocaleTimeString('he-IL', {
                              hour: '2-digit',
                              minute: '2-digit',
                            })}
                          </span>
                        </div>

                        <p className="text-gray-800 whitespace-pre-wrap">{msg.content}</p>
                      </div>
                    </div>
                  );
                })
              )}
            </div>
          </div>

          {/* Side Column (5/12 on desktop): AI Summary + Notes + Collapsible Plan */}
          <div className="lg:col-span-5 flex flex-col min-h-0 overflow-y-auto p-5 space-y-5 bg-white">
            {/* AI Summary — shown ONLY if returned by the server */}
            {session.aiSummary && (
              <div className="bg-gradient-to-br from-therapy-soft/65 via-purple-50/40 to-white rounded-2xl p-5 border border-purple-200/70 space-y-2.5">
                <div className="flex items-center gap-2">
                  <div className="p-1.5 bg-therapy-medium text-white rounded-lg">
                    <Sparkles className="w-4 h-4" />
                  </div>
                  <h3 className="font-bold text-gray-900 text-base">סיכום AI</h3>
                </div>
                <p className="text-base text-gray-700 leading-relaxed whitespace-pre-wrap">
                  {session.aiSummary}
                </p>
              </div>
            )}

            {/* Editable Therapist Notes */}
            <div className="flex-1 flex flex-col p-5 bg-gray-50 rounded-2xl border border-gray-200 space-y-3.5">
              <div className="flex items-center justify-between gap-2">
                <div className="flex items-center gap-2">
                  <FileText className="w-5 h-5 text-gray-700" />
                  <h4 className="text-base font-bold text-gray-900">הערות מטפל</h4>
                </div>
                {saveSuccess ? (
                  <span className="inline-flex items-center gap-1 text-xs text-emerald-700 bg-emerald-50 px-2.5 py-1 rounded-full border border-emerald-200 font-medium">
                    <CheckCircle2 className="w-3.5 h-3.5" />
                    נשמר
                  </span>
                ) : (
                  hasUnsavedChanges && (
                    <span className="text-xs text-amber-700 bg-amber-50 px-2.5 py-1 rounded-full border border-amber-200 font-medium">
                      שינויים שלא נשמרו
                    </span>
                  )
                )}
              </div>

              {saveError && (
                <div className="bg-red-50 border border-red-200 rounded-xl px-3.5 py-2.5 flex items-center gap-2 text-sm text-red-700">
                  <AlertCircle className="w-4 h-4 shrink-0" />
                  <span>{saveError}</span>
                </div>
              )}

              <textarea
                rows={7}
                className="flex-1 min-h-[160px] w-full border border-gray-300 rounded-xl p-3.5 text-base bg-white placeholder-gray-400 focus:outline-none focus:ring-2 focus:ring-therapy-medium transition-colors leading-relaxed resize-y"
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
                  size="md"
                  loading={savingNotes}
                  disabled={!hasUnsavedChanges || savingNotes}
                  icon={<Save className="w-4 h-4" />}
                  onClick={() => void handleSaveNotes()}
                >
                  שמור הערות
                </Button>
              </div>
            </div>

            {/* Collapsible Session Plan Details */}
            {hasSessionPlan && (
              <details className="group rounded-2xl border border-gray-200 bg-gray-50/60 overflow-hidden">
                <summary className="list-none flex items-center justify-between px-4 py-3 cursor-pointer text-sm font-semibold text-gray-700 hover:bg-gray-100/70 transition-colors">
                  <span>פרטי המפגש שהוגדרו</span>
                  <ChevronDown className="w-4 h-4 text-gray-500 transition-transform group-open:rotate-180" />
                </summary>
                <div className="px-4 pb-4 pt-2 space-y-3 text-sm border-t border-gray-200/70">
                  {session.sessionGoals && (
                    <div className="flex items-start gap-2">
                      <Target className="w-4 h-4 text-therapy-medium shrink-0 mt-0.5" />
                      <div>
                        <span className="font-semibold text-gray-800">מטרות: </span>
                        <span className="text-gray-700 whitespace-pre-wrap">
                          {session.sessionGoals}
                        </span>
                      </div>
                    </div>
                  )}

                  {session.focusTopics && (
                    <div className="flex items-start gap-2">
                      <Compass className="w-4 h-4 text-brand-600 shrink-0 mt-0.5" />
                      <div>
                        <span className="font-semibold text-gray-800">נושאי מיקוד: </span>
                        <span className="text-gray-700 whitespace-pre-wrap">
                          {session.focusTopics}
                        </span>
                      </div>
                    </div>
                  )}

                  {session.sensitiveBoundaries && (
                    <div className="flex items-start gap-2">
                      <ShieldAlert className="w-4 h-4 text-amber-600 shrink-0 mt-0.5" />
                      <div>
                        <span className="font-semibold text-amber-900">גבולות רגישים: </span>
                        <span className="text-amber-900/90 whitespace-pre-wrap">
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

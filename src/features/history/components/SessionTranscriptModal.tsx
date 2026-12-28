import { useState, useEffect, useMemo, useRef } from 'react';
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
} from 'lucide-react';
import { Button } from '@/components/ui/Button';
import { updateTherapistNotes } from '@/features/history/api/historyApi';
import {
  formatDurationHe,
  formatSessionDateTimeHe,
  resolveDurationSeconds,
} from '@/features/history/utils/formatSessionTime';
import type { SessionDetails } from '@/types/session.types';

export interface SessionTranscriptModalProps {
  isOpen: boolean;
  onClose: () => void;
  session: SessionDetails | null;
  loadingTranscript?: boolean;
  patientDisplayName?: string;
  characterDisplayName?: string;
  onNotesUpdated?: (sessionId: string, newNotes: string) => void;
}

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
  hug_gesture: 'מחווה של חיבוק',
};

export function SessionTranscriptModal({
  isOpen,
  onClose,
  session,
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

  // Close on Escape key
  useEffect(() => {
    const handleKeyDown = (e: globalThis.KeyboardEvent) => {
      if (e.key === 'Escape' && isOpen) {
        onClose();
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [isOpen, onClose]);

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
  const hasUnsavedChanges = notes !== savedNotesSnapshot;

  const handleSaveNotes = async () => {
    setSavingNotes(true);
    setSaveSuccess(false);
    setSaveError(null);
    try {
      const updated = await updateTherapistNotes(session.id, notes);
      const persisted = updated.therapistSessionNotes ?? notes;
      setSavedNotesSnapshot(persisted);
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
      className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-5 bg-black/60 backdrop-blur-xs transition-opacity"
      onClick={onClose}
    >
      <div
        className="relative w-full max-w-6xl bg-white rounded-2xl shadow-2xl border border-gray-100 flex flex-col h-[90vh] overflow-hidden text-right"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Modal Header */}
        <div className="flex items-center justify-between px-6 py-4 border-b border-gray-100 bg-gray-50/80 shrink-0">
          <div className="flex items-center gap-3 min-w-0">
            <div className="w-10 h-10 rounded-xl bg-therapy-soft text-therapy-medium flex items-center justify-center shrink-0">
              <MessageSquare className="w-5 h-5" />
            </div>
            <div className="min-w-0">
              <h2 className="text-base sm:text-lg font-bold text-gray-900 truncate">
                מפגש עם {patientDisplayName || session.patientId}
              </h2>
              <div className="flex flex-wrap items-center gap-2 text-xs text-gray-500 mt-1">
                <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-purple-50 text-purple-700 border border-purple-100 font-medium">
                  <Bot className="w-3.5 h-3.5" />
                  {characterDisplayName || session.characterId}
                </span>
                {dateTime && (
                  <span className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full bg-white border border-gray-200 text-gray-700">
                    <Calendar className="w-3.5 h-3.5 text-gray-400" />
                    <span className="font-medium">{dateTime.dateLabel}</span>
                    <span className="text-gray-300">|</span>
                    <span dir="ltr" className="font-mono text-gray-600">
                      {dateTime.timeLabel}
                    </span>
                  </span>
                )}
                {durationLabel && (
                  <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full bg-therapy-soft/50 border border-purple-100 text-therapy-strong font-medium">
                    <Clock className="w-3.5 h-3.5 text-therapy-medium" />
                    {durationLabel}
                  </span>
                )}
              </div>
            </div>
          </div>

          <button
            type="button"
            onClick={onClose}
            aria-label="סגור חלונית"
            className="p-2 text-gray-400 hover:text-gray-700 rounded-lg hover:bg-gray-100 transition-colors"
            title="סגור (Esc)"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* 2-Column Body: Transcript (main) + Summary & Notes (side) */}
        <div className="flex-1 min-h-0 grid grid-cols-1 lg:grid-cols-12 overflow-hidden">
          {/* Transcript Column (7/12 on desktop) */}
          <div className="lg:col-span-7 flex flex-col min-h-0 border-b lg:border-b-0 lg:border-l border-gray-100">
            {/* Transcript Toolbar */}
            <div className="px-5 py-3 bg-white border-b border-gray-100 flex flex-wrap items-center gap-2 shrink-0">
              <div className="relative flex-1 min-w-[180px]">
                <Search className="w-3.5 h-3.5 text-gray-400 absolute right-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                <input
                  type="text"
                  value={transcriptQuery}
                  onChange={(e) => setTranscriptQuery(e.target.value)}
                  placeholder="חיפוש בתוך התמליל..."
                  className="w-full border border-gray-200 rounded-lg ps-8 pe-8 py-1.5 text-xs bg-gray-50 focus:bg-white focus:outline-none focus:ring-2 focus:ring-brand-500 transition-colors"
                />
                {transcriptQuery && (
                  <button
                    type="button"
                    onClick={() => setTranscriptQuery('')}
                    aria-label="נקה חיפוש בתמליל"
                    className="absolute left-2 top-1/2 -translate-y-1/2 text-gray-400 hover:text-gray-700"
                  >
                    <X className="w-3.5 h-3.5" />
                  </button>
                )}
              </div>

              <button
                type="button"
                onClick={() => setShowSteering((prev) => !prev)}
                className={`inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg text-xs font-medium border transition-colors ${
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

              <span className="text-[11px] text-gray-400">
                {visibleMessages.length} הודעות
              </span>
            </div>

            {/* Scrollable Messages */}
            <div className="flex-1 overflow-y-auto p-5 space-y-3.5 bg-gray-50/70">
              {loadingTranscript ? (
                <div className="flex flex-col items-center justify-center py-16 text-gray-500">
                  <RefreshCw className="w-6 h-6 text-therapy-medium animate-spin mb-2" />
                  <p className="text-xs font-medium">טוען את התמליל המלא...</p>
                </div>
              ) : visibleMessages.length === 0 ? (
                <div className="text-center py-16 text-gray-400 text-sm">
                  {session.transcript.length === 0
                    ? 'לא נשמרו הודעות תמליל למפגש זה.'
                    : 'לא נמצאו הודעות התואמות לחיפוש.'}
                </div>
              ) : (
                visibleMessages.map((msg) => {
                  if (msg.speaker === 'THERAPIST_STEERING') {
                    return (
                      <div
                        key={msg.sequenceNumber}
                        className="mx-auto w-full max-w-lg p-3 bg-amber-50/90 rounded-xl border border-dashed border-amber-300 text-xs"
                      >
                        <div className="flex items-center justify-between mb-1">
                          <span className="inline-flex items-center gap-1 font-bold text-amber-800">
                            <Wand2 className="w-3.5 h-3.5 text-amber-600" />
                            הנחיית מטפל סמויה
                          </span>
                          <span className="text-[11px] text-amber-600 font-mono">
                            {new Date(msg.timestamp).toLocaleTimeString('he-IL', {
                              hour: '2-digit',
                              minute: '2-digit',
                            })}
                          </span>
                        </div>
                        <p className="text-amber-900 leading-relaxed font-medium whitespace-pre-wrap">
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
                        className={`w-8 h-8 rounded-full flex items-center justify-center shrink-0 ${
                          isChild
                            ? 'bg-blue-100 text-blue-700 border border-blue-200'
                            : 'bg-purple-100 text-therapy-strong border border-purple-200'
                        }`}
                      >
                        {isChild ? <User className="w-4 h-4" /> : <Bot className="w-4 h-4" />}
                      </div>

                      <div
                        className={`max-w-[80%] rounded-2xl px-3.5 py-2.5 text-xs sm:text-sm leading-relaxed shadow-xs space-y-1 ${
                          isChild
                            ? 'bg-white border border-gray-200 text-gray-900 rounded-tr-none'
                            : 'bg-therapy-soft/75 border border-purple-200/80 text-purple-950 rounded-tl-none'
                        }`}
                      >
                        <div className="flex items-center justify-between gap-4 text-[11px] text-gray-400">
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

                        {msg.animationTriggerId && (
                          <div className="pt-1">
                            <span className="text-[10px] px-2 py-0.5 rounded-full bg-purple-100/90 text-purple-800 font-medium">
                              {ANIMATION_LABELS_HE[msg.animationTriggerId] ??
                                msg.animationTriggerId}
                            </span>
                          </div>
                        )}
                      </div>
                    </div>
                  );
                })
              )}
            </div>
          </div>

          {/* Session Metadata (from Team 2 SessionResponseDto) + Clinical Notes Column (5/12 on desktop) */}
          <div className="lg:col-span-5 flex flex-col min-h-0 overflow-y-auto p-5 space-y-4 bg-white">
            {/* Session Plan (real fields from SessionResponseDto) */}
            {(session.sessionGoals ||
              session.focusTopics ||
              session.sensitiveBoundaries) && (
              <div className="rounded-xl p-4 border border-gray-200 bg-gray-50/60 space-y-2.5 text-xs">
                <h3 className="font-bold text-gray-900 text-sm">פרטי המפגש שהוגדרו</h3>

                {session.sessionGoals && (
                  <div className="flex items-start gap-2">
                    <Target className="w-3.5 h-3.5 text-therapy-medium shrink-0 mt-0.5" />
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
                    <Compass className="w-3.5 h-3.5 text-brand-600 shrink-0 mt-0.5" />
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
                    <ShieldAlert className="w-3.5 h-3.5 text-rose-600 shrink-0 mt-0.5" />
                    <div>
                      <span className="font-semibold text-rose-700">גבולות רגישים: </span>
                      <span className="text-rose-900/90 whitespace-pre-wrap">
                        {session.sensitiveBoundaries}
                      </span>
                    </div>
                  </div>
                )}
              </div>
            )}

            {/* AI Summary — shown ONLY if returned by the server */}
            {session.aiSummary && (
              <div className="bg-gradient-to-br from-therapy-soft/65 via-purple-50/40 to-white rounded-xl p-4 border border-purple-200/70 space-y-2">
                <div className="flex items-center gap-2">
                  <div className="p-1.5 bg-therapy-medium text-white rounded-lg">
                    <Sparkles className="w-3.5 h-3.5" />
                  </div>
                  <h3 className="font-bold text-gray-900 text-sm">סיכום AI</h3>
                </div>
                <p className="text-xs sm:text-sm text-gray-700 leading-relaxed whitespace-pre-wrap">
                  {session.aiSummary}
                </p>
              </div>
            )}

            {/* Editable Therapist Notes (PATCH /api/v1/sessions/{id}/notes) */}
            <div className="flex-1 flex flex-col p-4 bg-gray-50 rounded-xl border border-gray-200 space-y-3">
              <div className="flex items-center justify-between gap-2">
                <div className="flex items-center gap-2">
                  <FileText className="w-4 h-4 text-gray-700" />
                  <h4 className="text-sm font-bold text-gray-900">הערות מטפל</h4>
                </div>
                {saveSuccess ? (
                  <span className="inline-flex items-center gap-1 text-xs text-emerald-700 bg-emerald-50 px-2.5 py-0.5 rounded-full border border-emerald-200 font-medium">
                    <CheckCircle2 className="w-3.5 h-3.5" />
                    נשמר!
                  </span>
                ) : (
                  hasUnsavedChanges && (
                    <span className="text-[11px] text-amber-700 bg-amber-50 px-2 py-0.5 rounded-full border border-amber-200 font-medium">
                      שינויים שלא נשמרו
                    </span>
                  )
                )}
              </div>

              {saveError && (
                <div className="bg-red-50 border border-red-200 rounded-lg px-3 py-2 flex items-center gap-2 text-xs text-red-700">
                  <AlertCircle className="w-3.5 h-3.5 shrink-0" />
                  <span>{saveError}</span>
                </div>
              )}

              <textarea
                rows={6}
                className="flex-1 w-full border border-gray-300 rounded-lg p-3 text-xs sm:text-sm bg-white placeholder-gray-400 focus:outline-none focus:ring-2 focus:ring-brand-500 transition-colors leading-relaxed resize-none"
                placeholder="הזן הערות מקצועיות, דגשים למפגש הבא או תובנות תוך כדי קריאת התמליל..."
                value={notes}
                onChange={(e) => setNotes(e.target.value)}
              />

              <div className="flex items-center justify-between gap-2">
                <Button variant="secondary" size="sm" onClick={onClose}>
                  סגור
                </Button>
                <Button
                  type="button"
                  variant="primary"
                  size="sm"
                  loading={savingNotes}
                  disabled={!hasUnsavedChanges || savingNotes}
                  icon={<Save className="w-3.5 h-3.5" />}
                  onClick={() => void handleSaveNotes()}
                >
                  שמור הערות
                </Button>
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}

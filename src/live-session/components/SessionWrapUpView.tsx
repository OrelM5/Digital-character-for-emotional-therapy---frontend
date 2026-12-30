import { useState } from 'react';
import {
  CheckCircle2,
  Clock,
  MessageSquare,
  FileText,
  Save,
  Sparkles,
  RefreshCw,
  Target,
  Eye,
  FolderOpen,
  Users,
} from 'lucide-react';
import { Button } from '@/components/ui/Button';
import { Card } from '@/components/ui/Card';
import { Badge } from '@/components/ui/Badge';
import { Alert } from '@/components/ui/Alert';

export interface SessionWrapUpViewProps {
  patientName?: string;
  patientId?: string;
  sessionId: string;
  durationSeconds: number;
  messageCount: number;
  sessionGoals?: string;
  aiSummary?: string | null;
  refreshingSummary: boolean;
  onRefreshSummary: () => void;
  notes: string;
  onNotesChange: (value: string) => void;
  hasUnsavedNotes: boolean;
  savingNotes: boolean;
  notesSaved: boolean;
  notesError: string | null;
  onSaveNotes: () => Promise<boolean>;
  onNavigate: (path: string) => void;
}

function formatDurationHeLocal(totalSeconds: number): string {
  const safe = Math.max(0, Math.floor(totalSeconds));
  if (safe < 60) {
    return safe === 0 ? 'פחות מדקה' : `${safe} שניות`;
  }
  const minutes = Math.floor(safe / 60);
  const seconds = safe % 60;
  if (seconds === 0) {
    return minutes === 1 ? 'דקה אחת' : `${minutes} דקות`;
  }
  return `${minutes} דק׳ ו-${seconds} שנ׳`;
}

export function SessionWrapUpView({
  patientName,
  patientId,
  sessionId,
  durationSeconds,
  messageCount,
  sessionGoals,
  aiSummary,
  refreshingSummary,
  onRefreshSummary,
  notes,
  onNotesChange,
  hasUnsavedNotes,
  savingNotes,
  notesSaved,
  notesError,
  onSaveNotes,
  onNavigate,
}: SessionWrapUpViewProps) {
  const [pendingDestination, setPendingDestination] = useState<string | null>(null);

  const historyPath = patientId
    ? `/history?patientId=${encodeURIComponent(patientId)}&sessionId=${encodeURIComponent(sessionId)}`
    : `/history?sessionId=${encodeURIComponent(sessionId)}`;
  const patientCardPath = patientId
    ? `/patients/${encodeURIComponent(patientId)}`
    : null;

  function requestNavigate(path: string) {
    if (hasUnsavedNotes) {
      setPendingDestination(path);
      return;
    }
    onNavigate(path);
  }

  async function handleSaveAndContinue() {
    if (!pendingDestination) return;
    const savedOk = await onSaveNotes();
    if (savedOk) {
      const target = pendingDestination;
      setPendingDestination(null);
      onNavigate(target);
    }
  }

  function handleDiscardAndContinue() {
    if (!pendingDestination) return;
    const target = pendingDestination;
    setPendingDestination(null);
    onNavigate(target);
  }

  return (
    <div dir="rtl" className="w-full max-w-5xl mx-auto space-y-6 pb-10">
      {/* Closure Header Card */}
      <Card padding="lg" className="space-y-4">
        <div className="space-y-2.5">
          <Badge variant="success" icon={<CheckCircle2 className="w-3.5 h-3.5" />}>
            המפגש הסתיים ונשמר
          </Badge>
          <h1 className="text-2xl sm:text-[1.75rem] font-semibold text-ink leading-tight">
            סיכום מפגש{patientName ? ` · ${patientName}` : ''}
          </h1>
        </div>

        <div className="flex flex-wrap items-center gap-x-5 gap-y-2 pt-3 border-t border-line text-sm text-ink-secondary tabular-nums">
          <span className="inline-flex items-center gap-1.5">
            <Clock className="w-4 h-4 text-ink-muted shrink-0" aria-hidden="true" />
            <span>משך המפגש:</span>
            <strong className="font-semibold text-ink">
              {formatDurationHeLocal(durationSeconds)}
            </strong>
          </span>

          <span className="inline-flex items-center gap-1.5">
            <MessageSquare className="w-4 h-4 text-ink-muted shrink-0" aria-hidden="true" />
            <span>הודעות שנשמרו:</span>
            <strong className="font-semibold text-ink">{messageCount}</strong>
          </span>
        </div>
      </Card>

      {/* Main 2-column wrap-up area */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
        {/* Therapist Closing Notes (7 cols) */}
        <Card padding="lg" className="lg:col-span-7 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <FileText className="w-4 h-4 text-ink-secondary shrink-0" aria-hidden="true" />
              <h2 className="text-base font-semibold text-ink">
                הערות מטפל לסיכום המפגש
              </h2>
            </div>

            {notesSaved ? (
              <Badge variant="success" icon={<CheckCircle2 className="w-3 h-3" />}>
                נשמר
              </Badge>
            ) : (
              hasUnsavedNotes && <Badge variant="warning">שינויים שלא נשמרו</Badge>
            )}
          </div>

          {notesError && <Alert variant="error">{notesError}</Alert>}

          <textarea
            aria-label="הערות מטפל לסיכום המפגש"
            rows={9}
            value={notes}
            onChange={(e) => {
              onNotesChange(e.target.value);
              if (pendingDestination) setPendingDestination(null);
            }}
            placeholder="כתיבת סיכום קליני, תובנות ונקודות להמשך למפגש הבא..."
            className="w-full min-h-[210px] border border-line-strong rounded-xl p-4 text-[15px] bg-surface text-ink placeholder:text-ink-muted focus:outline-none focus:ring-2 focus:ring-therapy-medium/30 focus:border-therapy-medium transition-colors leading-relaxed resize-y"
          />

          <div className="flex items-center justify-end pt-1">
            <Button
              type="button"
              variant="primary"
              size="md"
              loading={savingNotes}
              disabled={!hasUnsavedNotes || savingNotes}
              icon={<Save className="w-4 h-4" />}
              onClick={() => void onSaveNotes()}
            >
              שמור הערות
            </Button>
          </div>
        </Card>

        {/* Side Column: AI Summary + Goals (5 cols) */}
        <div className="lg:col-span-5 space-y-5">
          {aiSummary?.trim() ? (
            <section className="rounded-xl bg-therapy-soft/65 border border-therapy-border p-5 space-y-2.5">
              <div className="flex items-center justify-between gap-2">
                <div className="flex items-center gap-2">
                  <Sparkles className="w-4 h-4 text-therapy-ink shrink-0" aria-hidden="true" />
                  <h2 className="text-sm font-semibold text-therapy-ink">
                    סיכום אוטומטי (AI)
                  </h2>
                </div>
              </div>
              <p className="text-[15px] text-ink leading-relaxed whitespace-pre-wrap">
                {aiSummary}
              </p>
            </section>
          ) : (
            <Card padding="md" className="space-y-3 bg-surface-muted/45">
              <div className="flex items-center gap-2">
                <Sparkles className="w-4 h-4 text-ink-muted shrink-0" aria-hidden="true" />
                <h2 className="text-sm font-semibold text-ink">
                  סיכום אוטומטי (AI)
                </h2>
              </div>
              <p className="text-sm text-ink-muted leading-relaxed">
                הסיכום האוטומטי עדיין מעובד או אינו זמין כרגע. הוא יופיע גם בהיסטוריית המפגשים.
              </p>
              <div>
                <Button
                  type="button"
                  variant="secondary"
                  size="sm"
                  loading={refreshingSummary}
                  disabled={refreshingSummary}
                  icon={<RefreshCw className="w-3.5 h-3.5" />}
                  onClick={onRefreshSummary}
                >
                  בדוק שוב
                </Button>
              </div>
            </Card>
          )}

          {sessionGoals?.trim() && (
            <Card padding="md" className="bg-surface-muted/50 space-y-2">
              <div className="flex items-center gap-2 text-sm font-semibold text-ink">
                <Target className="w-4 h-4 text-therapy-ink shrink-0" aria-hidden="true" />
                <h2>מטרות שהוגדרו למפגש</h2>
              </div>
              <p className="text-sm text-ink-secondary leading-relaxed whitespace-pre-wrap">
                {sessionGoals}
              </p>
            </Card>
          )}
        </div>
      </div>

      {/* Next-Steps Footer Card */}
      <Card padding="md" className="space-y-4">
        {pendingDestination && (
          <Alert
            variant="warning"
            action={
              <div className="flex flex-wrap items-center gap-2">
                <Button
                  type="button"
                  variant="primary"
                  size="sm"
                  loading={savingNotes}
                  disabled={savingNotes}
                  onClick={() => void handleSaveAndContinue()}
                >
                  שמור והמשך
                </Button>
                <Button
                  type="button"
                  variant="danger"
                  size="sm"
                  disabled={savingNotes}
                  onClick={handleDiscardAndContinue}
                >
                  המשך בלי לשמור
                </Button>
                <Button
                  type="button"
                  variant="secondary"
                  size="sm"
                  disabled={savingNotes}
                  onClick={() => setPendingDestination(null)}
                >
                  ביטול
                </Button>
              </div>
            }
          >
            יש הערות סיכום שלא נשמרו. מה תרצה לעשות לפני המעבר?
          </Alert>
        )}

        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
          <p className="text-sm font-medium text-ink-secondary">לאן להמשיך?</p>

          <div className="flex flex-wrap items-center gap-2.5">
            <Button
              type="button"
              variant="primary"
              size="md"
              icon={<Eye className="w-4 h-4" />}
              onClick={() => requestNavigate(historyPath)}
            >
              צפייה בתמליל המלא
            </Button>

            {patientCardPath && (
              <Button
                type="button"
                variant="secondary"
                size="md"
                icon={<FolderOpen className="w-4 h-4" />}
                onClick={() => requestNavigate(patientCardPath)}
              >
                מעבר לתיק המטופל
              </Button>
            )}

            <Button
              type="button"
              variant="ghost"
              size="md"
              icon={<Users className="w-4 h-4" />}
              onClick={() => requestNavigate('/patients')}
            >
              לרשימת המטופלים
            </Button>
          </div>
        </div>
      </Card>
    </div>
  );
}

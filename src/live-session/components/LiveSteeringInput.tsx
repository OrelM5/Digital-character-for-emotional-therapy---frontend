import { useState, useRef, useEffect, type FormEvent, type KeyboardEvent } from 'react';
import { Send, AlertCircle, CheckCircle2, Reply, X } from 'lucide-react';
import { Button } from '@/components/ui/Button';
import { Alert } from '@/components/ui/Alert';
import { usePreferencesStore } from '@/core/store/usePreferencesStore';
import type { LiveTranscriptItem } from '@/types/websocket.types';

export interface LiveSteeringInputProps {
  onSendSteering: (instruction: string) => Promise<boolean>;
  disabled?: boolean;
  patientName?: string;
  characterName?: string;
  quotedMessage?: LiveTranscriptItem | null;
  onClearQuote?: () => void;
}

/**
 * Outbound Live Steering via Team 2 REST API:
 * POST /api/v1/sessions/{sessionId}/steering
 */
export function LiveSteeringInput({
  onSendSteering,
  disabled = false,
  patientName,
  characterName,
  quotedMessage = null,
  onClearQuote,
}: LiveSteeringInputProps) {
  const [instruction, setInstruction] = useState('');
  const [sending, setSending] = useState(false);
  const [feedback, setFeedback] = useState<{ type: 'success' | 'error'; text: string } | null>(
    null,
  );
  const quickSteerings = usePreferencesStore((state) => state.quickSteerings);
  const feedbackTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const textareaRef = useRef<HTMLTextAreaElement>(null);

  function handleInsertPreset(presetInstruction: string) {
    if (disabled || sending) return;
    setInstruction((prev) => {
      const trimmed = prev.trim();
      return trimmed ? `${trimmed} ${presetInstruction}` : presetInstruction;
    });
    textareaRef.current?.focus();
  }

  useEffect(() => {
    if (quotedMessage && !disabled) {
      textareaRef.current?.focus();
    }
  }, [quotedMessage, disabled]);

  useEffect(() => {
    return () => {
      if (feedbackTimerRef.current) {
        clearTimeout(feedbackTimerRef.current);
      }
    };
  }, []);

  const quotedSpeakerLabel = quotedMessage
    ? quotedMessage.speaker === 'CHARACTER'
      ? characterName || 'הדמות'
      : patientName || 'הילד/ה'
    : '';

  async function submitInstruction() {
    const trimmed = instruction.trim();
    if (!trimmed || disabled || sending) return;

    const finalInstruction = quotedMessage
      ? `בהתייחס לדברי ${quotedSpeakerLabel} ("${quotedMessage.content}"): ${trimmed}`
      : trimmed;

    setSending(true);
    setFeedback(null);

    try {
      const sent = await onSendSteering(finalInstruction);
      if (sent) {
        setInstruction('');
        onClearQuote?.();
        setFeedback({ type: 'success', text: 'ההנחיה נשלחה' });
        if (feedbackTimerRef.current) {
          clearTimeout(feedbackTimerRef.current);
        }
        feedbackTimerRef.current = setTimeout(() => setFeedback(null), 2500);
      } else {
        setFeedback({ type: 'error', text: 'שליחת ההנחיה נכשלה. בדוק את החיבור ונסה שוב.' });
      }
    } finally {
      setSending(false);
    }
  }

  function handleSubmit(e: FormEvent) {
    e.preventDefault();
    void submitInstruction();
  }

  function handleKeyDown(e: KeyboardEvent<HTMLTextAreaElement>) {
    if (e.key === 'Enter' && !e.shiftKey) {
      e.preventDefault();
      void submitInstruction();
    }
  }

  return (
    <div className="bg-surface border-t border-line p-4 space-y-2.5 shrink-0" dir="rtl">
      <div className="flex items-center justify-between gap-2 text-xs sm:text-sm">
        <span className="font-semibold text-ink">הנחיה סמויה לדמות</span>
        {feedback ? (
          <span
            role="status"
            className={`inline-flex items-center gap-1.5 text-xs font-medium ${
              feedback.type === 'success' ? 'text-status-success-ink' : 'text-status-danger-ink'
            }`}
          >
            {feedback.type === 'success' ? (
              <CheckCircle2 className="w-3.5 h-3.5" aria-hidden="true" />
            ) : (
              <AlertCircle className="w-3.5 h-3.5" aria-hidden="true" />
            )}
            {feedback.text}
          </span>
        ) : (
          <span className="hidden sm:inline text-xs text-ink-muted">
            Enter לשליחה · Shift+Enter לשורה חדשה
          </span>
        )}
      </div>

      {quotedMessage && (
        <div className="flex items-start gap-2.5 rounded-xl bg-therapy-soft border border-therapy-border px-3.5 py-2.5 text-sm">
          <Reply className="w-4 h-4 text-therapy-ink shrink-0 mt-0.5" aria-hidden="true" />
          <div className="flex-1 min-w-0">
            <p className="font-semibold text-therapy-ink text-xs">
              מתייחס לדברי {quotedSpeakerLabel}:
            </p>
            <p className="text-ink-secondary truncate mt-0.5">{quotedMessage.content}</p>
          </div>
          {onClearQuote && (
            <button
              type="button"
              onClick={onClearQuote}
              aria-label="בטל ציטוט הודעה"
              className="inline-flex items-center justify-center w-7 h-7 text-therapy-ink-muted hover:text-therapy-ink hover:bg-surface/60 rounded-lg transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-therapy-medium shrink-0"
            >
              <X className="w-4 h-4" />
            </button>
          )}
        </div>
      )}

      {quickSteerings.length > 0 && !disabled && (
        <div className="flex flex-wrap gap-1.5">
          {quickSteerings.map((preset) => (
            <button
              key={preset.id}
              type="button"
              title={preset.instruction}
              onClick={() => handleInsertPreset(preset.instruction)}
              className="px-3 py-1.5 rounded-full text-xs font-medium bg-surface-muted text-ink-secondary border border-line hover:border-therapy-medium hover:text-therapy-ink transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-therapy-medium"
            >
              {preset.label}
            </button>
          ))}
        </div>
      )}

      <form onSubmit={handleSubmit} className="flex items-end gap-2.5">
        <textarea
          ref={textareaRef}
          aria-label="הקלד הנחיה סמויה לדמות"
          value={instruction}
          onChange={(e) => setInstruction(e.target.value)}
          onKeyDown={handleKeyDown}
          placeholder={
            quotedMessage
              ? 'כתוב הנחיה ביחס להודעה המסומנת...'
              : 'הקלד הנחיה סמויה לדמות...'
          }
          disabled={disabled || sending}
          rows={2}
          className="flex-1 border border-line-strong rounded-xl px-3.5 py-2.5 text-sm sm:text-[15px] bg-surface text-ink placeholder:text-ink-muted resize-none focus:outline-none focus:ring-2 focus:ring-therapy-medium/30 focus:border-therapy-medium disabled:bg-surface-muted disabled:text-ink-muted leading-relaxed transition-colors"
          dir="rtl"
        />
        <Button
          type="submit"
          size="lg"
          loading={sending}
          disabled={!instruction.trim() || disabled || sending}
          icon={<Send className="w-4 h-4" />}
          className="shrink-0"
        >
          שלח
        </Button>
      </form>

      {disabled && (
        <Alert variant="warning" className="py-2 px-3 text-xs">
          ההנחיה הסמויה אינה זמינה כרגע (המפגש אינו פעיל).
        </Alert>
      )}
    </div>
  );
}

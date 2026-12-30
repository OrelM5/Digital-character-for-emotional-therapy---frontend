import { useState, useRef, useEffect, type FormEvent, type KeyboardEvent } from 'react';
import { Send, AlertCircle, CheckCircle2, Reply, X } from 'lucide-react';
import { Button } from '@/components/ui/Button';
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
    <div className="bg-white border-t border-gray-200 p-4 space-y-3" dir="rtl">
      <div className="flex items-center justify-between text-sm">
        <span className="font-semibold text-gray-800">הנחיה סמויה לדמות</span>
        {feedback && (
          <span
            className={`inline-flex items-center gap-1.5 font-medium ${
              feedback.type === 'success' ? 'text-emerald-700' : 'text-red-700'
            }`}
          >
            {feedback.type === 'success' ? (
              <CheckCircle2 className="w-4 h-4" />
            ) : (
              <AlertCircle className="w-4 h-4" />
            )}
            {feedback.text}
          </span>
        )}
      </div>

      {quotedMessage && (
        <div className="flex items-start gap-2.5 rounded-xl bg-therapy-soft/50 border-r-4 border-therapy-medium px-3.5 py-2.5 text-sm">
          <Reply className="w-4 h-4 text-therapy-medium shrink-0 mt-0.5" />
          <div className="flex-1 min-w-0">
            <p className="font-semibold text-therapy-strong">
              מתייחס לדברי {quotedSpeakerLabel}:
            </p>
            <p className="text-gray-700 truncate">{quotedMessage.content}</p>
          </div>
          {onClearQuote && (
            <button
              type="button"
              onClick={onClearQuote}
              aria-label="בטל ציטוט הודעה"
              className="p-1 text-gray-400 hover:text-gray-700 rounded-lg transition-colors"
            >
              <X className="w-4 h-4" />
            </button>
          )}
        </div>
      )}

      {quickSteerings.length > 0 && !disabled && (
        <div className="flex flex-wrap gap-2">
          {quickSteerings.map((preset) => (
            <button
              key={preset.id}
              type="button"
              title={preset.instruction}
              onClick={() => handleInsertPreset(preset.instruction)}
              className="px-3 py-1.5 rounded-full text-xs font-medium bg-therapy-soft/60 text-therapy-strong border border-purple-200 hover:bg-purple-100 transition-colors"
            >
              {preset.label}
            </button>
          ))}
        </div>
      )}

      <form onSubmit={handleSubmit} className="flex items-end gap-3">
        <textarea
          ref={textareaRef}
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
          className="flex-1 border border-gray-300 rounded-xl px-4 py-2.5 text-base resize-none focus:outline-none focus:ring-2 focus:ring-therapy-medium disabled:opacity-50 leading-relaxed"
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
        <div className="flex items-center gap-2 text-sm text-amber-800 bg-amber-50 border border-amber-200 rounded-xl px-3.5 py-2.5">
          <AlertCircle className="w-4 h-4 shrink-0" />
          ההנחיה הסמויה אינה זמינה כרגע (המפגש אינו פעיל).
        </div>
      )}
    </div>
  );
}

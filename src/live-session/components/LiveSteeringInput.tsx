import { useState, useRef, useEffect, type FormEvent, type KeyboardEvent } from 'react';
import { Send, AlertCircle, CheckCircle2 } from 'lucide-react';
import { Button } from '@/components/ui/Button';

export interface LiveSteeringInputProps {
  onSendSteering: (instruction: string) => Promise<boolean>;
  disabled?: boolean;
}

/**
 * Outbound Live Steering via Team 2 REST API:
 * POST /api/v1/sessions/{sessionId}/steering
 */
export function LiveSteeringInput({
  onSendSteering,
  disabled = false,
}: LiveSteeringInputProps) {
  const [instruction, setInstruction] = useState('');
  const [sending, setSending] = useState(false);
  const [feedback, setFeedback] = useState<{ type: 'success' | 'error'; text: string } | null>(
    null,
  );
  const feedbackTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  useEffect(() => {
    return () => {
      if (feedbackTimerRef.current) {
        clearTimeout(feedbackTimerRef.current);
      }
    };
  }, []);

  async function submitInstruction() {
    const trimmed = instruction.trim();
    if (!trimmed || disabled || sending) return;

    setSending(true);
    setFeedback(null);

    try {
      const sent = await onSendSteering(trimmed);
      if (sent) {
        setInstruction('');
        setFeedback({ type: 'success', text: 'ההנחיה נשלחה בהצלחה לדמות' });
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
    <div className="bg-white border-t border-gray-200 p-4 space-y-2.5" dir="rtl">
      <div className="flex items-center justify-between text-xs">
        <span className="font-semibold text-gray-700">הנחיה סמויה לדמות</span>
        {feedback && (
          <span
            className={`flex items-center gap-1 ${
              feedback.type === 'success' ? 'text-green-600' : 'text-red-600'
            }`}
          >
            {feedback.type === 'success' ? (
              <CheckCircle2 className="w-3.5 h-3.5" />
            ) : (
              <AlertCircle className="w-3.5 h-3.5" />
            )}
            {feedback.text}
          </span>
        )}
      </div>

      <form onSubmit={handleSubmit} className="flex gap-2">
        <textarea
          value={instruction}
          onChange={(e) => setInstruction(e.target.value)}
          onKeyDown={handleKeyDown}
          placeholder="הקלד הנחיה סמויה לדמות (טון, נושא או תגובה רצויה)... Enter לשליחה"
          disabled={disabled || sending}
          rows={2}
          className="flex-1 border border-gray-300 rounded-lg px-3 py-2 text-sm resize-none focus:outline-none focus:ring-2 focus:ring-brand-500 disabled:opacity-50"
          dir="rtl"
        />
        <Button
          type="submit"
          loading={sending}
          disabled={!instruction.trim() || disabled || sending}
          icon={<Send className="w-4 h-4" />}
          aria-label="שלח הנחיה"
        />
      </form>

      {disabled && (
        <div className="flex items-center gap-2 text-xs text-orange-600 bg-orange-50 rounded-lg px-3 py-2">
          <AlertCircle className="w-3.5 h-3.5 shrink-0" />
          ההנחיה הסמויה אינה זמינה כרגע (המפגש אינו פעיל).
        </div>
      )}
    </div>
  );
}

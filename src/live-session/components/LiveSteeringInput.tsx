import { useState, type FormEvent, type KeyboardEvent } from 'react';
import { Send, AlertCircle, CheckCircle2 } from 'lucide-react';
import { Button } from '@/components/ui/Button';

interface LiveSteeringInputProps {
  onSendSteering: (instruction: string) => boolean;
  disabled?: boolean;
}

/**
 * Outbound Live Steering via Team 5 WebSocket (`live_steering` control message).
 * Single free-text input for `instruction` per contract-2-therapist.md (v1.0.0).
 */
export function LiveSteeringInput({
  onSendSteering,
  disabled = false,
}: LiveSteeringInputProps) {
  const [instruction, setInstruction] = useState('');
  const [feedback, setFeedback] = useState<{ type: 'success' | 'error'; text: string } | null>(
    null,
  );

  function submitInstruction() {
    const trimmed = instruction.trim();
    if (!trimmed || disabled) return;

    const sent = onSendSteering(trimmed);
    if (sent) {
      setInstruction('');
      setFeedback({ type: 'success', text: 'ההנחיה נשלחה בהצלחה לדמות' });
      setTimeout(() => setFeedback(null), 2500);
    } else {
      setFeedback({ type: 'error', text: 'לא ניתן לשלוח — חיבור ה-WebSocket אינו פעיל.' });
    }
  }

  function handleSubmit(e: FormEvent) {
    e.preventDefault();
    submitInstruction();
  }

  function handleKeyDown(e: KeyboardEvent<HTMLTextAreaElement>) {
    if (e.key === 'Enter' && !e.shiftKey) {
      e.preventDefault();
      submitInstruction();
    }
  }

  return (
    <div className="bg-white border-t border-gray-200 p-4 space-y-2.5" dir="rtl">
      <div className="flex items-center justify-between text-xs">
        <span className="font-semibold text-gray-700">הנחיה סמויה לדמות (Live Steering)</span>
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
          disabled={disabled}
          rows={2}
          className="flex-1 border border-gray-300 rounded-lg px-3 py-2 text-sm resize-none focus:outline-none focus:ring-2 focus:ring-brand-500 disabled:opacity-50"
          dir="rtl"
        />
        <Button
          type="submit"
          disabled={!instruction.trim() || disabled}
          icon={<Send className="w-4 h-4" />}
          aria-label="שלח הנחיה"
        />
      </form>

      {disabled && (
        <div className="flex items-center gap-2 text-xs text-orange-600 bg-orange-50 rounded-lg px-3 py-2">
          <AlertCircle className="w-3.5 h-3.5 shrink-0" />
          ממתין לחיבור WebSocket...
        </div>
      )}
    </div>
  );
}

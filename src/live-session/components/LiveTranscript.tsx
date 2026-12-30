import { useEffect, useRef } from 'react';
import { MessageCircle, Bot, Info, Check, Reply, User, FileText } from 'lucide-react';
import type { LiveTranscriptItem } from '@/types/websocket.types';

export interface LiveTranscriptProps {
  messages: LiveTranscriptItem[];
  isConnected?: boolean;
  patientName?: string;
  characterName?: string;
  selectedMessageId?: string | null;
  onSelectMessage?: (item: LiveTranscriptItem) => void;
  onQuoteToNotes?: (item: LiveTranscriptItem) => void;
}

function formatTime(timestampMs: number): string {
  return new Date(timestampMs).toLocaleTimeString('he-IL', {
    hour: '2-digit',
    minute: '2-digit',
  });
}

export function LiveTranscript({
  messages,
  isConnected = false,
  patientName,
  characterName,
  selectedMessageId = null,
  onSelectMessage,
  onQuoteToNotes,
}: LiveTranscriptProps) {
  const bottomRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages]);

  const childLabel = patientName || 'ילד/ה';
  const charLabel = characterName || 'דמות';

  return (
    <div className="flex flex-col h-full" dir="rtl">
      <div className="flex items-center gap-2.5 px-5 py-3.5 border-b border-gray-200 bg-white">
        <MessageCircle className="w-5 h-5 text-therapy-medium" />
        <h2 className="text-base font-bold text-gray-900">תמלול חי</h2>
        {isConnected ? (
          <span className="ms-auto flex items-center gap-1.5 text-sm font-medium text-emerald-700">
            <span className="w-2 h-2 bg-emerald-500 rounded-full animate-pulse-soft" />
            בשידור
          </span>
        ) : (
          <span className="ms-auto flex items-center gap-1.5 text-sm text-gray-500">
            <span className="w-2 h-2 bg-gray-300 rounded-full" />
            לא מחובר
          </span>
        )}
      </div>

      <div className="flex-1 overflow-y-auto p-5 space-y-4 bg-gray-50">
        {messages.length === 0 && (
          <p className="text-center text-gray-500 text-base py-12">
            ממתין לתחילת השיחה...
          </p>
        )}

        {messages.map((item) => {
          const timeLabel = formatTime(item.timestampMs);

          if (item.speaker === 'THERAPIST_STEERING') {
            return (
              <div key={item.id} className="flex justify-center">
                <div
                  className="mx-auto w-full max-w-lg rounded-xl px-4 py-3 bg-amber-50/90 border border-dashed border-amber-300 text-sm text-amber-950"
                  dir="rtl"
                >
                  <div className="flex items-center justify-between gap-3 mb-1">
                    <span className="inline-flex items-center gap-1.5 font-semibold text-amber-800">
                      <Check className="w-4 h-4 text-amber-700" />
                      הנחיית מטפל
                    </span>
                    <span className="text-xs text-amber-700 font-mono">{timeLabel}</span>
                  </div>
                  <p className="text-right leading-relaxed whitespace-pre-wrap">
                    {item.content}
                  </p>
                </div>
              </div>
            );
          }

          if (item.speaker === 'SYSTEM') {
            return (
              <div key={item.id} className="flex justify-center">
                <div className="max-w-[85%] rounded-full px-3.5 py-1.5 text-sm bg-gray-200/70 text-gray-600 flex items-center gap-2">
                  <Info className="w-4 h-4 text-gray-500 shrink-0" />
                  <span>{item.content}</span>
                  <span className="text-xs text-gray-500 ms-1 font-mono">{timeLabel}</span>
                </div>
              </div>
            );
          }

          const isCharacter = item.speaker === 'CHARACTER';
          const isSelected = selectedMessageId === item.id;

          return (
            <div
              key={item.id}
              className={`flex items-start gap-3 ${isCharacter ? 'flex-row-reverse' : 'flex-row'}`}
            >
              <div
                className={`shrink-0 w-9 h-9 rounded-full flex items-center justify-center ${
                  isCharacter
                    ? 'bg-purple-100 text-therapy-strong border border-purple-200'
                    : 'bg-blue-100 text-blue-700 border border-blue-200'
                }`}
              >
                {isCharacter ? <Bot className="w-4 h-4" /> : <User className="w-4 h-4" />}
              </div>

              <div
                className={`max-w-[80%] rounded-2xl px-4 py-3 text-base leading-relaxed transition-shadow ${
                  isCharacter
                    ? 'bg-therapy-soft/75 border border-purple-200/80 text-purple-950 rounded-tl-none'
                    : 'bg-white border border-gray-200 text-gray-900 rounded-tr-none'
                } ${isSelected ? 'ring-2 ring-therapy-medium shadow-md' : ''}`}
              >
                <div className="flex items-center justify-between gap-4 mb-1">
                  <span className="text-xs font-semibold text-gray-700">
                    {isCharacter ? charLabel : childLabel}
                  </span>
                  <div className="flex items-center gap-1">
                    <span className="text-xs text-gray-500 font-mono ms-1">{timeLabel}</span>
                    {!isCharacter && onQuoteToNotes && (
                      <button
                        type="button"
                        onClick={() => onQuoteToNotes(item)}
                        aria-label="הוסף ציטוט להערות המטפל"
                        title="הוסף ציטוט להערות המטפל"
                        className="p-2 rounded-lg text-gray-400 hover:bg-amber-50 hover:text-amber-700 transition-colors"
                      >
                        <FileText className="w-4 h-4" />
                      </button>
                    )}
                    {onSelectMessage && (
                      <button
                        type="button"
                        onClick={() => onSelectMessage(item)}
                        aria-label="התייחס להודעה בהנחיה לדמות"
                        title="התייחס בהנחיה לדמות"
                        className={`p-2 rounded-lg transition-colors ${
                          isSelected
                            ? 'bg-therapy-medium text-white'
                            : 'text-gray-400 hover:bg-gray-100 hover:text-therapy-medium'
                        }`}
                      >
                        <Reply className="w-4 h-4" />
                      </button>
                    )}
                  </div>
                </div>
                <p className="text-gray-800 whitespace-pre-wrap">{item.content}</p>
              </div>
            </div>
          );
        })}

        <div ref={bottomRef} />
      </div>
    </div>
  );
}

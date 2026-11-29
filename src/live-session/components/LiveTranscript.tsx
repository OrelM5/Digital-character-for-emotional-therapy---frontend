import { useEffect, useRef } from 'react';
import { MessageCircle, Bot, ShieldAlert, Info } from 'lucide-react';
import type { LiveTranscriptItem } from '@/types/websocket.types';

interface LiveTranscriptProps {
  messages: LiveTranscriptItem[];
}

function formatTime(timestampMs: number): string {
  return new Date(timestampMs).toLocaleTimeString('he-IL', {
    hour: '2-digit',
    minute: '2-digit',
    second: '2-digit',
  });
}

export function LiveTranscript({ messages }: LiveTranscriptProps) {
  const bottomRef = useRef<HTMLDivElement>(null);

  // Auto-scroll to bottom on new messages
  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages]);

  return (
    <div className="flex flex-col h-full" dir="rtl">
      <div className="flex items-center gap-2 px-4 py-3 border-b border-gray-200 bg-white">
        <MessageCircle className="w-4 h-4 text-therapy-medium" />
        <h2 className="text-sm font-semibold text-gray-900">תמלול חי</h2>
        <span className="ms-auto flex items-center gap-1.5 text-xs text-green-600">
          <span className="w-2 h-2 bg-green-500 rounded-full animate-pulse-soft" />
          בשידור
        </span>
      </div>

      <div className="flex-1 overflow-y-auto p-4 space-y-3 bg-gray-50">
        {messages.length === 0 && (
          <p className="text-center text-gray-400 text-sm py-8">
            ממתין לתחילת השיחה...
          </p>
        )}

        {messages.map((item) => {
          const timeLabel = formatTime(item.timestampMs);

          if (item.speaker === 'SYSTEM') {
            return (
              <div key={item.id} className="flex justify-center">
                <div className="max-w-[85%] rounded-full px-3 py-1 text-xs bg-gray-200/70 text-gray-600 flex items-center gap-1.5">
                  <Info className="w-3.5 h-3.5 text-gray-500 shrink-0" />
                  <span>{item.text}</span>
                  <span className="text-[10px] text-gray-400 ms-1">{timeLabel}</span>
                </div>
              </div>
            );
          }

          if (item.speaker === 'THERAPIST_STEERING') {
            return (
              <div key={item.id} className="flex justify-center">
                <div className="max-w-[85%] rounded-xl px-3.5 py-2 text-xs bg-amber-50 border border-amber-200 text-amber-900 flex flex-col gap-1 shadow-xs">
                  <div className="flex items-center gap-2">
                    <ShieldAlert className="w-3.5 h-3.5 text-amber-600 shrink-0" />
                    <strong className="font-semibold">הנחיית מטפל סמויה</strong>
                    <span className="ms-auto text-[11px] font-medium text-emerald-700 bg-emerald-50 border border-emerald-200 rounded-full px-2 py-0.5">
                      נשלח ✓
                    </span>
                  </div>
                  <p className="text-sm text-amber-950">{item.text}</p>
                  <span className="text-[10px] text-amber-700/75 self-end">{timeLabel}</span>
                </div>
              </div>
            );
          }

          const isCharacter = item.speaker === 'CHARACTER';
          return (
            <div
              key={item.id}
              className={`flex gap-2 ${isCharacter ? 'flex-row-reverse' : ''}`}
            >
              <div
                className={`shrink-0 w-7 h-7 rounded-full flex items-center justify-center ${
                  isCharacter
                    ? 'bg-therapy-medium text-white'
                    : 'bg-gray-200 text-gray-600'
                }`}
              >
                {isCharacter ? (
                  <Bot className="w-4 h-4" />
                ) : (
                  <MessageCircle className="w-4 h-4" />
                )}
              </div>

              <div
                className={`max-w-[75%] rounded-xl px-3 py-2 text-sm ${
                  isCharacter
                    ? 'bg-therapy-soft text-therapy-strong'
                    : 'bg-white text-gray-800 border border-gray-200'
                }`}
              >
                <div className="flex items-center justify-between gap-3 mb-0.5">
                  <span className="text-[11px] font-semibold opacity-75">
                    {isCharacter ? 'דמות' : 'ילד/ה'}
                  </span>
                  <span className="text-[10px] opacity-60">{timeLabel}</span>
                </div>
                <p className="whitespace-pre-wrap">{item.text}</p>
                {isCharacter && item.animationTriggerId && (
                  <div className="mt-1.5 flex flex-wrap gap-1.5 text-[10px]">
                    <span className="px-1.5 py-0.5 rounded bg-black/5 font-mono text-therapy-strong">
                      {item.animationTriggerId}
                    </span>
                  </div>
                )}
              </div>
            </div>
          );
        })}

        <div ref={bottomRef} />
      </div>
    </div>
  );
}

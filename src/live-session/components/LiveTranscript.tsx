import { useEffect, useRef } from 'react';
import { MessageCircle, Bot, Info, Wand2, Reply, User, FileText } from 'lucide-react';
import { Badge } from '@/components/ui/Badge';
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
      <div className="flex items-center justify-between gap-2.5 px-4 sm:px-5 py-3 border-b border-line bg-surface shrink-0">
        <div className="flex items-center gap-2">
          <MessageCircle className="w-4 h-4 text-therapy-ink" aria-hidden="true" />
          <h2 className="text-sm font-semibold text-ink">תמלול חי</h2>
        </div>

        <Badge
          variant={isConnected ? 'success' : 'neutral'}
          dot
          pulse={isConnected}
        >
          {isConnected ? 'בשידור' : 'לא מחובר'}
        </Badge>
      </div>

      <div className="flex-1 overflow-y-auto p-4 sm:p-5 bg-canvas">
        <div className="max-w-[68ch] mx-auto space-y-4">
          {messages.length === 0 && (
            <p className="text-center text-ink-muted text-sm py-14">
              ממתין לתחילת השיחה...
            </p>
          )}

          {messages.map((item) => {
            const timeLabel = formatTime(item.timestampMs);

            if (item.speaker === 'THERAPIST_STEERING') {
              return (
                <div key={item.id} className="flex justify-center">
                  <div
                    className={`mx-auto w-full max-w-lg rounded-xl px-4 py-3 bg-status-warning-bg border border-dashed border-status-warning-border text-sm text-status-warning-ink ${
                      item.optimistic ? 'opacity-80' : ''
                    }`}
                    dir="rtl"
                  >
                    <div className="flex items-center justify-between gap-3 mb-1">
                      <span className="inline-flex items-center gap-1.5 font-semibold">
                        <Wand2 className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                        {item.optimistic ? 'הנחיית מטפל · בשליחה...' : 'הנחיית מטפל סמויה'}
                      </span>
                      <span className="text-xs opacity-80 tabular-nums">{timeLabel}</span>
                    </div>
                    <p className="text-start leading-relaxed whitespace-pre-wrap">
                      {item.content}
                    </p>
                  </div>
                </div>
              );
            }

            if (item.speaker === 'SYSTEM') {
              return (
                <div key={item.id} className="flex justify-center">
                  <div className="max-w-[85%] rounded-full px-3.5 py-1 text-xs bg-surface-muted border border-line text-ink-secondary flex items-center gap-1.5">
                    <Info className="w-3.5 h-3.5 text-ink-muted shrink-0" aria-hidden="true" />
                    <span>{item.content}</span>
                    <span className="text-ink-muted ms-1 tabular-nums">{timeLabel}</span>
                  </div>
                </div>
              );
            }

            const isCharacter = item.speaker === 'CHARACTER';
            const isSelected = selectedMessageId === item.id;

            return (
              <div
                key={item.id}
                className={`flex items-start gap-2.5 ${isCharacter ? 'flex-row-reverse' : 'flex-row'}`}
              >
                <div
                  className={`shrink-0 w-8 h-8 rounded-full flex items-center justify-center mt-0.5 ${
                    isCharacter
                      ? 'bg-therapy-soft text-therapy-ink border border-therapy-border'
                      : 'bg-status-info-bg text-status-info-ink border border-status-info-border'
                  }`}
                  aria-hidden="true"
                >
                  {isCharacter ? <Bot className="w-4 h-4" /> : <User className="w-4 h-4" />}
                </div>

                <div
                  className={`max-w-[82%] rounded-2xl px-4 py-3 text-[15px] leading-relaxed border transition-colors ${
                    isCharacter
                      ? 'bg-therapy-soft border-therapy-border text-ink'
                      : 'bg-surface border-line text-ink'
                  } ${isSelected ? 'ring-2 ring-therapy-medium' : ''} ${
                    item.optimistic ? 'opacity-80' : ''
                  }`}
                >
                  <div
                    className={`flex items-center justify-between gap-3 mb-1 ${
                      isCharacter ? 'text-therapy-ink-muted' : 'text-ink-muted'
                    }`}
                  >
                    <span
                      className={`text-xs font-semibold ${
                        isCharacter ? 'text-therapy-ink' : 'text-ink-secondary'
                      }`}
                    >
                      {isCharacter ? charLabel : childLabel}
                    </span>
                    <div className="flex items-center gap-0.5">
                      <span className="text-xs tabular-nums me-1">
                        {item.optimistic ? 'בשליחה...' : timeLabel}
                      </span>
                      {!isCharacter && onQuoteToNotes && (
                        <button
                          type="button"
                          onClick={() => onQuoteToNotes(item)}
                          aria-label="הוסף ציטוט להערות המטפל"
                          title="הוסף ציטוט להערות המטפל"
                          className="inline-flex items-center justify-center w-8 h-8 rounded-lg text-ink-muted hover:bg-status-warning-bg hover:text-status-warning-ink transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-therapy-medium"
                        >
                          <FileText className="w-3.5 h-3.5" aria-hidden="true" />
                        </button>
                      )}
                      {onSelectMessage && (
                        <button
                          type="button"
                          onClick={() => onSelectMessage(item)}
                          aria-label="התייחס להודעה בהנחיה לדמות"
                          title="התייחס בהנחיה לדמות"
                          className={`inline-flex items-center justify-center w-8 h-8 rounded-lg transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-therapy-medium ${
                            isSelected
                              ? 'bg-therapy-medium text-white'
                              : isCharacter
                              ? 'text-therapy-ink-muted hover:bg-surface/70 hover:text-therapy-ink'
                              : 'text-ink-muted hover:bg-surface-muted hover:text-ink'
                          }`}
                        >
                          <Reply className="w-3.5 h-3.5" aria-hidden="true" />
                        </button>
                      )}
                    </div>
                  </div>
                  <p className="whitespace-pre-wrap">{item.content}</p>
                </div>
              </div>
            );
          })}

          <div ref={bottomRef} />
        </div>
      </div>
    </div>
  );
}

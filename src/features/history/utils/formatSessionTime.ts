import type { Session } from '@/types/session.types';

/**
 * Resolves session duration in seconds using `durationSeconds` first,
 * falling back to `endedAt - startedAt` when the server omits `durationSeconds`.
 */
export function resolveDurationSeconds(
  session: Pick<Session, 'durationSeconds' | 'startedAt' | 'endedAt'>,
): number | null {
  if (
    typeof session.durationSeconds === 'number' &&
    Number.isFinite(session.durationSeconds) &&
    session.durationSeconds >= 0
  ) {
    return Math.round(session.durationSeconds);
  }
  if (session.startedAt && session.endedAt) {
    const startMs = Date.parse(session.startedAt);
    const endMs = Date.parse(session.endedAt);
    if (!Number.isNaN(startMs) && !Number.isNaN(endMs) && endMs >= startMs) {
      return Math.round((endMs - startMs) / 1000);
    }
  }
  return null;
}

export function formatDurationHe(totalSeconds: number | null): string | null {
  if (totalSeconds === null) return null;
  if (totalSeconds === 0) {
    return 'פחות מדקה';
  }
  if (totalSeconds < 60) {
    return `${totalSeconds} שניות`;
  }
  const totalMinutes = Math.round(totalSeconds / 60);
  if (totalMinutes < 60) {
    return totalMinutes === 1 ? 'דקה אחת' : `${totalMinutes} דקות`;
  }
  const hours = Math.floor(totalMinutes / 60);
  const mins = totalMinutes % 60;
  const hourLabel = hours === 1 ? 'שעה' : `${hours} שעות`;
  return mins > 0 ? `${hourLabel} ו-${mins} דק׳` : hourLabel;
}

export interface FormattedSessionDateTime {
  dateLabel: string;
  timeLabel: string;
}

export function formatSessionDateTimeHe(
  isoDate: string | null | undefined,
): FormattedSessionDateTime | null {
  if (!isoDate) return null;
  const date = new Date(isoDate);
  if (Number.isNaN(date.getTime())) return null;

  const now = new Date();
  const isSameDay =
    date.getFullYear() === now.getFullYear() &&
    date.getMonth() === now.getMonth() &&
    date.getDate() === now.getDate();

  const yesterday = new Date(now);
  yesterday.setDate(now.getDate() - 1);
  const isYesterday =
    date.getFullYear() === yesterday.getFullYear() &&
    date.getMonth() === yesterday.getMonth() &&
    date.getDate() === yesterday.getDate();

  let dateLabel: string;
  if (isSameDay) {
    dateLabel = 'היום';
  } else if (isYesterday) {
    dateLabel = 'אתמול';
  } else {
    dateLabel = date.toLocaleDateString('he-IL', {
      day: 'numeric',
      month: 'long',
      ...(date.getFullYear() !== now.getFullYear() ? { year: 'numeric' } : {}),
    });
  }

  const timeLabel = date.toLocaleTimeString('he-IL', {
    hour: '2-digit',
    minute: '2-digit',
  });

  return { dateLabel, timeLabel };
}

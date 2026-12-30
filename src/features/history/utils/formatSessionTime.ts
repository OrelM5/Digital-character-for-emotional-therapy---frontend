import type { Session, TranscriptMessage } from '@/types/session.types';

/**
 * Resolves session duration in seconds with layered fallbacks so a backend
 * default of `0` or missing `durationSeconds` never masks real elapsed time:
 * 1. Positive `durationSeconds`
 * 2. `endedAt - startedAt` (when rounded seconds > 0)
 * 3. First-to-last valid transcript message timestamp delta (when rounded seconds > 0)
 * Otherwise returns `null` so no misleading "פחות מדקה" badge is shown.
 */
export function resolveDurationSeconds(
  session: Pick<Session, 'durationSeconds' | 'startedAt' | 'endedAt'> & {
    transcript?: TranscriptMessage[];
  },
): number | null {
  if (
    typeof session.durationSeconds === 'number' &&
    Number.isFinite(session.durationSeconds) &&
    Math.round(session.durationSeconds) > 0
  ) {
    return Math.round(session.durationSeconds);
  }

  if (session.startedAt && session.endedAt) {
    const startMs = Date.parse(session.startedAt);
    const endMs = Date.parse(session.endedAt);
    if (!Number.isNaN(startMs) && !Number.isNaN(endMs) && endMs > startMs) {
      const diffSeconds = Math.round((endMs - startMs) / 1000);
      if (diffSeconds > 0) {
        return diffSeconds;
      }
    }
  }

  if (Array.isArray(session.transcript) && session.transcript.length >= 2) {
    let minMs = Infinity;
    let maxMs = -Infinity;
    for (const msg of session.transcript) {
      const ts = Date.parse(msg.timestamp);
      if (!Number.isNaN(ts)) {
        if (ts < minMs) minMs = ts;
        if (ts > maxMs) maxMs = ts;
      }
    }
    if (minMs !== Infinity && maxMs > minMs) {
      const diffSeconds = Math.round((maxMs - minMs) / 1000);
      if (diffSeconds > 0) {
        return diffSeconds;
      }
    }
  }

  return null;
}

export function formatDurationHe(totalSeconds: number | null): string | null {
  if (totalSeconds === null || !Number.isFinite(totalSeconds) || totalSeconds <= 0) {
    return null;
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

/**
 * Assigns stable 1-based per-patient session numbers ordered oldest → newest
 * across started sessions (`COMPLETED` and `ACTIVE`). Unstarted `CREATED` stubs
 * are excluded from numbering.
 */
export function buildPatientSessionNumberMap(
  sessions: Pick<Session, 'id' | 'patientId' | 'status' | 'startedAt' | 'endedAt'>[],
): Map<string, number> {
  const byPatient = new Map<
    string,
    { id: string; time: number; index: number }[]
  >();

  sessions.forEach((session, index) => {
    if (session.status === 'CREATED') return;
    const rawDate = session.startedAt || session.endedAt;
    const parsed = rawDate ? Date.parse(rawDate) : 0;
    const time = Number.isNaN(parsed) ? 0 : parsed;
    const group = byPatient.get(session.patientId) ?? [];
    group.push({ id: session.id, time, index });
    byPatient.set(session.patientId, group);
  });

  const numberMap = new Map<string, number>();
  for (const group of byPatient.values()) {
    group.sort((a, b) => {
      if (a.time !== b.time) return a.time - b.time;
      return a.index - b.index;
    });
    group.forEach((item, idx) => {
      numberMap.set(item.id, idx + 1);
    });
  }

  return numberMap;
}

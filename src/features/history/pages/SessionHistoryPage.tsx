import { useState, useEffect, useCallback, useMemo } from 'react';
import { useSearchParams, Link } from 'react-router-dom';
import {
  History,
  Search,
  FileText,
  Eye,
  RefreshCw,
  ArrowUpDown,
  X,
  Radio,
  ChevronDown,
} from 'lucide-react';
import { Button } from '@/components/ui/Button';
import { Card } from '@/components/ui/Card';
import { Input } from '@/components/ui/Input';
import { Badge } from '@/components/ui/Badge';
import { Alert } from '@/components/ui/Alert';
import { EmptyState } from '@/components/ui/EmptyState';
import { PageHeader } from '@/components/ui/PageHeader';
import { LoadingState } from '@/components/ui/LoadingState';
import { getPatients } from '@/features/patients/api/patientsApi';
import { getCharacters } from '@/features/sessions/api/sessionSetupApi';
import type { Patient } from '@/types/patient.types';
import type { Character } from '@/types/character.types';
import type { SessionDetails } from '@/types/session.types';
import {
  getAllSessions,
  getSessionsByPatient,
  getSessionDetails,
} from '@/features/history/api/historyApi';
import type { SessionHistoryPageProps } from '@/features/history/types/history.types';
import { SessionTranscriptModal } from '@/features/history/components/SessionTranscriptModal';
import {
  buildPatientSessionNumberMap,
  formatDurationHe,
  formatSessionDateTimeHe,
  resolveDurationSeconds,
} from '@/features/history/utils/formatSessionTime';

type SortOrder = 'newest' | 'oldest';

export function SessionHistoryPage({
  initialPatientId,
}: SessionHistoryPageProps) {
  const [searchParams, setSearchParams] = useSearchParams();
  const queryPatientId = initialPatientId || searchParams.get('patientId') || '';
  const querySessionId = searchParams.get('sessionId') || '';

  const [patients, setPatients] = useState<Patient[]>([]);
  const [characters, setCharacters] = useState<Character[]>([]);
  const [selectedPatientId, setSelectedPatientId] = useState(queryPatientId);
  const [sortOrder, setSortOrder] = useState<SortOrder>('newest');
  const [sessions, setSessions] = useState<SessionDetails[]>([]);
  const [searchQuery, setSearchQuery] = useState('');
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  // Modal State
  const [selectedSession, setSelectedSession] = useState<SessionDetails | null>(null);
  const [loadingTranscript, setLoadingTranscript] = useState(false);
  const [isModalOpen, setIsModalOpen] = useState(false);

  const patientNameMap = useMemo(() => {
    const map: Record<string, string> = {};
    for (const p of patients) {
      map[p.id] = p.displayAlias;
    }
    return map;
  }, [patients]);

  const characterNameMap = useMemo(() => {
    const map: Record<string, string> = {};
    for (const c of characters) {
      map[c.id] = c.name;
    }
    return map;
  }, [characters]);

  useEffect(() => {
    Promise.all([getPatients(), getCharacters()])
      .then(([pData, cData]) => {
        setPatients(pData);
        setCharacters(cData);
      })
      .catch(() => {});
  }, []);

  // Always sync filter with URL query (fixes stale filter when clicking Sidebar link)
  useEffect(() => {
    setSelectedPatientId(queryPatientId);
  }, [queryPatientId]);

  const fetchSessions = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const data = selectedPatientId
        ? await getSessionsByPatient(selectedPatientId)
        : await getAllSessions();
      setSessions(data);
    } catch {
      setError('שגיאה בטעינת היסטוריית המפגשים. אנא נסה שוב.');
    } finally {
      setLoading(false);
    }
  }, [selectedPatientId]);

  useEffect(() => {
    void fetchSessions();
  }, [fetchSessions]);

  const handleOpenTranscript = useCallback(async (session: SessionDetails) => {
    setSelectedSession(session);
    setIsModalOpen(true);
    if (session.transcript.length === 0) {
      setLoadingTranscript(true);
      try {
        const fullDetails = await getSessionDetails(session.id);
        setSelectedSession(fullDetails);
        setSessions((prev) =>
          prev.map((s) => (s.id === fullDetails.id ? { ...s, ...fullDetails } : s)),
        );
      } catch {
        // Keep existing summary view if details fail
      } finally {
        setLoadingTranscript(false);
      }
    }
  }, []);

  // Auto-open modal when deep-linked via ?sessionId=...
  useEffect(() => {
    if (!querySessionId || loading || isModalOpen) return;
    const match = sessions.find((s) => s.id === querySessionId);
    if (match) {
      void handleOpenTranscript(match);
    }
  }, [querySessionId, loading, isModalOpen, sessions, handleOpenTranscript]);

  const handlePatientFilterChange = (id: string) => {
    setSelectedPatientId(id);
    if (id) {
      setSearchParams({ patientId: id });
    } else {
      setSearchParams({});
    }
  };

  const handleCloseModal = () => {
    setIsModalOpen(false);
    setSelectedSession(null);
    setLoadingTranscript(false);
    if (querySessionId) {
      const next: Record<string, string> = {};
      if (selectedPatientId) {
        next.patientId = selectedPatientId;
      }
      setSearchParams(next, { replace: true });
    }
  };

  const handleNotesUpdated = (sessionId: string, newNotes: string) => {
    setSessions((prev) =>
      prev.map((s) =>
        s.id === sessionId ? { ...s, therapistSessionNotes: newNotes } : s,
      ),
    );
    if (selectedSession && selectedSession.id === sessionId) {
      setSelectedSession((prev) =>
        prev ? { ...prev, therapistSessionNotes: newNotes } : null,
      );
    }
  };

  const sessionNumberMap = useMemo(
    () => buildPatientSessionNumberMap(sessions),
    [sessions],
  );

  const activeSessions = useMemo(
    () => sessions.filter((s) => s.status === 'ACTIVE'),
    [sessions],
  );

  const completedSessions = useMemo(() => {
    const term = searchQuery.trim().toLowerCase();

    const filtered = sessions.filter((s) => {
      if (s.status !== 'COMPLETED') return false;
      if (!term) return true;
      const pName = (patientNameMap[s.patientId] || s.patientId).toLowerCase();
      const goals = s.sessionGoals.toLowerCase();
      const summary = (s.aiSummary || '').toLowerCase();
      const notes = (s.therapistSessionNotes || '').toLowerCase();
      const num = sessionNumberMap.get(s.id);
      const numLabel = num ? `מפגש ${num}` : '';
      return (
        pName.includes(term) ||
        numLabel.includes(term) ||
        goals.includes(term) ||
        summary.includes(term) ||
        notes.includes(term)
      );
    });

    return [...filtered].sort((a, b) => {
      const timeA = a.startedAt ? new Date(a.startedAt).getTime() : 0;
      const timeB = b.startedAt ? new Date(b.startedAt).getTime() : 0;
      return sortOrder === 'newest' ? timeB - timeA : timeA - timeB;
    });
  }, [sessions, searchQuery, sortOrder, patientNameMap, sessionNumberMap]);

  const hasActiveFilters = Boolean(searchQuery.trim()) || Boolean(selectedPatientId);

  const resetAllFilters = () => {
    setSearchQuery('');
    handlePatientFilterChange('');
  };

  return (
    <div dir="rtl" className="w-full max-w-6xl mx-auto space-y-6 pb-12">
      {/* Header */}
      <PageHeader
        title="היסטוריית מפגשים"
        description="עיון בסיכומים, תמלילי שיחה והערות מטפל ממפגשים קודמים"
        action={
          <Button
            variant="secondary"
            size="md"
            onClick={() => void fetchSessions()}
            disabled={loading}
            icon={<RefreshCw className={`w-4 h-4 ${loading ? 'animate-spin' : ''}`} />}
          >
            רענן
          </Button>
        }
      />

      {/* Active Session Banner */}
      {!loading && activeSessions.length > 0 && (
        <div className="space-y-2.5">
          {activeSessions.map((active) => {
            const patientLabel = patientNameMap[active.patientId] || active.patientId;
            const num = sessionNumberMap.get(active.id);

            return (
              <div
                key={active.id}
                className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3 rounded-xl bg-therapy-soft border border-therapy-border px-5 py-4"
              >
                <div className="flex flex-wrap items-center gap-3 min-w-0">
                  <Badge variant="accent" dot pulse>
                    מפגש פעיל
                  </Badge>
                  <p className="text-sm sm:text-base font-semibold text-therapy-ink">
                    {patientLabel}
                    {num ? (
                      <span className="font-normal text-therapy-ink-muted tabular-nums">
                        {' '}· מפגש {num}
                      </span>
                    ) : null}
                  </p>
                </div>

                <Button
                  as={Link}
                  to={`/sessions/${active.id}/live`}
                  variant="primary"
                  size="sm"
                  icon={<Radio className="w-4 h-4" />}
                  className="shrink-0"
                >
                  חזרה למפגש הפעיל
                </Button>
              </div>
            );
          })}
        </div>
      )}

      {/* Filter & Search Bar */}
      <Card padding="md" className="space-y-3.5">
        <div className="grid grid-cols-1 md:grid-cols-12 gap-3">
          {/* Patient Select */}
          <div className="md:col-span-4 relative">
            <select
              id="history-patient-filter"
              name="patientId"
              aria-label="סינון לפי מטופל"
              value={selectedPatientId}
              onChange={(e) => handlePatientFilterChange(e.target.value)}
              className="w-full appearance-none border border-line-strong rounded-xl ps-3.5 pe-10 py-2.5 text-sm bg-surface text-ink focus:outline-none focus:ring-2 focus:ring-therapy-medium/30 focus:border-therapy-medium transition-colors"
            >
              <option value="">כל המטופלים</option>
              {patients.map((p) => (
                <option key={p.id} value={p.id}>
                  {p.displayAlias} (גיל {p.age})
                </option>
              ))}
            </select>
            <ChevronDown
              className="w-4 h-4 text-ink-muted pointer-events-none absolute end-3 top-1/2 -translate-y-1/2"
              aria-hidden="true"
            />
          </div>

          {/* Search Input */}
          <div className="md:col-span-8">
            <Input
              id="history-search"
              name="historySearch"
              aria-label="חיפוש בהיסטוריית המפגשים"
              placeholder="חיפוש לפי מטופל, מטרות, סיכום או הערות..."
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              icon={<Search className="w-4 h-4" />}
              className="rounded-xl"
              endAdornment={
                searchQuery ? (
                  <button
                    type="button"
                    onClick={() => setSearchQuery('')}
                    aria-label="נקה חיפוש"
                    className="inline-flex items-center justify-center w-8 h-8 text-ink-muted hover:text-ink rounded-lg transition-colors"
                  >
                    <X className="w-4 h-4" />
                  </button>
                ) : undefined
              }
            />
          </div>
        </div>

        {/* Result Count + Reset + Sort */}
        <div className="flex flex-wrap items-center justify-between gap-3 pt-3 border-t border-line text-sm text-ink-muted">
          <div className="flex items-center gap-4">
            <span className="tabular-nums">
              סה״כ{' '}
              <span className="font-semibold text-ink">
                {completedSessions.length}
              </span>{' '}
              מפגשים
            </span>

            {hasActiveFilters && (
              <button
                type="button"
                onClick={resetAllFilters}
                className="text-therapy-ink hover:text-therapy-strong font-medium underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-therapy-medium rounded"
              >
                נקה סינון
              </button>
            )}
          </div>

          <button
            type="button"
            onClick={() =>
              setSortOrder((prev) => (prev === 'newest' ? 'oldest' : 'newest'))
            }
            className="inline-flex items-center gap-2 px-3 py-1.5 rounded-lg border border-line bg-surface text-xs font-medium text-ink-secondary hover:bg-surface-muted hover:text-ink transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-therapy-medium"
          >
            <ArrowUpDown className="w-3.5 h-3.5 text-ink-muted" aria-hidden="true" />
            {sortOrder === 'newest' ? 'חדש לישן' : 'ישן לחדש'}
          </button>
        </div>
      </Card>

      {/* Main Content */}
      {loading ? (
        <LoadingState variant="list" label="טוען את היסטוריית המפגשים..." />
      ) : error ? (
        <Alert
          variant="error"
          action={
            <Button size="sm" variant="secondary" onClick={() => void fetchSessions()}>
              נסה שוב
            </Button>
          }
        >
          {error}
        </Alert>
      ) : completedSessions.length === 0 ? (
        <EmptyState
          icon={<History className="w-6 h-6" />}
          title="לא נמצאו מפגשים"
          description={
            hasActiveFilters
              ? 'לא נמצאו מפגשים התואמים את הסינון שנבחר.'
              : 'לאחר סיום מפגש חי, הוא יופיע כאן.'
          }
          action={
            hasActiveFilters ? (
              <Button variant="secondary" size="md" onClick={resetAllFilters}>
                איפוס סינונים
              </Button>
            ) : undefined
          }
        />
      ) : (
        <div className="space-y-3">
          {completedSessions.map((session) => {
            const patientLabel = patientNameMap[session.patientId] || session.patientId;
            const sessionNumber = sessionNumberMap.get(session.id);
            const dateTime = formatSessionDateTimeHe(session.startedAt || session.endedAt);
            const durationLabel = formatDurationHe(resolveDurationSeconds(session));
            const hasNotes = Boolean(session.therapistSessionNotes?.trim());

            return (
              <article
                key={session.id}
                className="bg-surface rounded-xl border border-line hover:border-line-strong shadow-card transition-colors p-5"
              >
                <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
                  <div className="space-y-1.5 min-w-0">
                    {/* Identity row */}
                    <div className="flex flex-wrap items-center gap-2.5">
                      <h2 className="text-base sm:text-lg font-semibold text-ink truncate">
                        {patientLabel}
                      </h2>
                      {sessionNumber && (
                        <span className="text-sm font-medium text-ink-muted tabular-nums">
                          · מפגש {sessionNumber}
                        </span>
                      )}
                      {hasNotes && (
                        <Badge variant="neutral" icon={<FileText className="w-3 h-3" />}>
                          כולל הערות
                        </Badge>
                      )}
                    </div>

                    {/* Metadata row */}
                    <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5 text-sm text-ink-muted tabular-nums">
                      {dateTime && (
                        <span>
                          {dateTime.dateLabel}{' '}
                          <span dir="ltr">{dateTime.timeLabel}</span>
                        </span>
                      )}
                      {durationLabel && (
                        <>
                          {dateTime && <span aria-hidden="true">·</span>}
                          <span>{durationLabel}</span>
                        </>
                      )}
                    </div>
                  </div>

                  <div className="shrink-0">
                    <Button
                      variant="secondary"
                      size="md"
                      icon={<Eye className="w-4 h-4" />}
                      onClick={() => void handleOpenTranscript(session)}
                    >
                      צפייה במפגש
                    </Button>
                  </div>
                </div>
              </article>
            );
          })}
        </div>
      )}

      <SessionTranscriptModal
        isOpen={isModalOpen}
        onClose={handleCloseModal}
        session={selectedSession}
        sessionNumber={
          selectedSession ? sessionNumberMap.get(selectedSession.id) : undefined
        }
        loadingTranscript={loadingTranscript}
        patientDisplayName={
          selectedSession
            ? patientNameMap[selectedSession.patientId] || selectedSession.patientId
            : undefined
        }
        characterDisplayName={
          selectedSession
            ? characterNameMap[selectedSession.characterId] ||
              selectedSession.characterId
            : undefined
        }
        onNotesUpdated={handleNotesUpdated}
      />
    </div>
  );
}

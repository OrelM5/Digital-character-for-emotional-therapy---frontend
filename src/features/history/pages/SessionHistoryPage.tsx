import { useState, useEffect, useCallback, useMemo } from 'react';
import { useSearchParams, Link } from 'react-router-dom';
import {
  History,
  Search,
  FileText,
  Eye,
  RefreshCw,
  AlertCircle,
  ArrowUpDown,
  X,
  Radio,
} from 'lucide-react';
import { Button } from '@/components/ui/Button';
import { Card } from '@/components/ui/Card';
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
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4 pb-5 border-b border-gray-200">
        <div className="flex items-center gap-3">
          <div className="p-2.5 bg-therapy-soft rounded-xl text-therapy-medium">
            <History className="w-7 h-7" />
          </div>
          <h1 className="text-3xl font-bold text-gray-900">היסטוריית מפגשים</h1>
        </div>

        <Button
          variant="secondary"
          size="md"
          onClick={() => void fetchSessions()}
          disabled={loading}
          icon={<RefreshCw className={`w-4 h-4 ${loading ? 'animate-spin' : ''}`} />}
        >
          רענן
        </Button>
      </div>

      {/* Active Session Banner */}
      {!loading && activeSessions.length > 0 && (
        <div className="space-y-3">
          {activeSessions.map((active) => {
            const patientLabel = patientNameMap[active.patientId] || active.patientId;
            const num = sessionNumberMap.get(active.id);

            return (
              <div
                key={active.id}
                className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4 rounded-2xl bg-gradient-to-l from-therapy-soft via-purple-50 to-white border border-therapy-medium/30 px-5 py-4 shadow-sm"
              >
                <div className="flex items-center gap-3.5 min-w-0">
                  <div className="w-11 h-11 rounded-full bg-therapy-medium/15 text-therapy-medium flex items-center justify-center shrink-0">
                    <Radio className="w-5 h-5 animate-pulse-soft" />
                  </div>
                  <div className="min-w-0">
                    <p className="text-base font-bold text-gray-900">
                      מפגש פעיל כרגע עם {patientLabel}
                      {num ? (
                        <span className="font-medium text-gray-600"> · מפגש {num}</span>
                      ) : null}
                    </p>
                  </div>
                </div>

                <Button
                  as={Link}
                  to={`/sessions/${active.id}/live`}
                  variant="primary"
                  size="md"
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
      <Card padding="lg" className="border-gray-200 space-y-4">
        <div className="grid grid-cols-1 md:grid-cols-12 gap-4">
          {/* Patient Select */}
          <div className="md:col-span-4">
            <select
              aria-label="סינון לפי מטופל"
              value={selectedPatientId}
              onChange={(e) => handlePatientFilterChange(e.target.value)}
              className="w-full border border-gray-300 rounded-xl px-4 py-3 text-base bg-white focus:outline-none focus:ring-2 focus:ring-therapy-medium transition-colors"
            >
              <option value="">כל המטופלים</option>
              {patients.map((p) => (
                <option key={p.id} value={p.id}>
                  {p.displayAlias} (גיל {p.age})
                </option>
              ))}
            </select>
          </div>

          {/* Search Input */}
          <div className="md:col-span-8">
            <div className="relative">
              <Search className="w-5 h-5 text-gray-400 absolute right-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
              <input
                type="text"
                aria-label="חיפוש בהיסטוריית המפגשים"
                placeholder="חיפוש בהיסטוריית המפגשים..."
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                className="w-full border border-gray-300 rounded-xl pr-11 pl-10 py-3 text-base bg-white placeholder-gray-400 focus:outline-none focus:ring-2 focus:ring-therapy-medium transition-colors"
              />
              {searchQuery && (
                <button
                  type="button"
                  onClick={() => setSearchQuery('')}
                  aria-label="נקה חיפוש"
                  className="absolute left-3 top-1/2 -translate-y-1/2 p-1.5 text-gray-400 hover:text-gray-700 rounded-lg"
                >
                  <X className="w-4 h-4" />
                </button>
              )}
            </div>
          </div>
        </div>

        {/* Result Count + Reset + Sort */}
        <div className="flex flex-wrap items-center justify-between gap-3 pt-3 border-t border-gray-100 text-sm text-gray-600">
          <div className="flex items-center gap-4">
            <span>
              סה״כ:{' '}
              <span className="font-bold text-gray-900">
                {completedSessions.length}
              </span>{' '}
              מפגשים
            </span>

            {hasActiveFilters && (
              <button
                type="button"
                onClick={resetAllFilters}
                className="text-therapy-medium hover:text-therapy-strong font-medium underline underline-offset-2"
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
            className="inline-flex items-center gap-2 px-3.5 py-2 rounded-xl border border-gray-200 bg-white text-sm font-medium text-gray-700 hover:bg-gray-50 transition-colors"
          >
            <ArrowUpDown className="w-4 h-4 text-gray-400" />
            {sortOrder === 'newest' ? 'חדש לישן' : 'ישן לחדש'}
          </button>
        </div>
      </Card>

      {/* Main Content */}
      {loading ? (
        <div className="flex flex-col items-center justify-center py-24 bg-white rounded-2xl border border-gray-200 shadow-sm">
          <RefreshCw className="w-9 h-9 text-therapy-medium animate-spin mb-4" />
          <p className="text-base font-medium text-gray-600">
            טוען את היסטוריית המפגשים...
          </p>
        </div>
      ) : error ? (
        <div className="p-6 bg-red-50 border border-red-200 rounded-2xl flex flex-col sm:flex-row sm:items-center justify-between gap-4 text-red-700">
          <div className="flex items-center gap-3">
            <AlertCircle className="w-6 h-6 shrink-0" />
            <span className="text-base font-medium">{error}</span>
          </div>
          <Button size="md" variant="secondary" onClick={() => void fetchSessions()}>
            נסה שוב
          </Button>
        </div>
      ) : completedSessions.length === 0 ? (
        <div className="text-center py-20 bg-white rounded-2xl border border-dashed border-gray-300 p-8 space-y-5">
          <div className="mx-auto w-16 h-16 rounded-full bg-gray-100 flex items-center justify-center text-gray-400">
            <History className="w-8 h-8" />
          </div>
          <div>
            <h3 className="text-xl font-semibold text-gray-900">לא נמצאו מפגשים</h3>
            <p className="text-base text-gray-500 mt-2">
              {hasActiveFilters
                ? 'לא נמצאו מפגשים התואמים את הסינון שנבחר.'
                : 'לאחר סיום מפגש חי, הוא יופיע כאן.'}
            </p>
          </div>
          {hasActiveFilters && (
            <Button variant="secondary" size="md" onClick={resetAllFilters}>
              איפוס סינונים
            </Button>
          )}
        </div>
      ) : (
        <div className="space-y-4">
          {completedSessions.map((session) => {
            const patientLabel = patientNameMap[session.patientId] || session.patientId;
            const sessionNumber = sessionNumberMap.get(session.id);
            const dateTime = formatSessionDateTimeHe(session.startedAt || session.endedAt);
            const durationLabel = formatDurationHe(resolveDurationSeconds(session));
            const hasNotes = Boolean(session.therapistSessionNotes?.trim());

            return (
              <div
                key={session.id}
                role="button"
                tabIndex={0}
                onClick={() => void handleOpenTranscript(session)}
                onKeyDown={(e) => {
                  if (e.key === 'Enter' || e.key === ' ') {
                    e.preventDefault();
                    void handleOpenTranscript(session);
                  }
                }}
                className="bg-white rounded-2xl border border-gray-200 hover:border-therapy-medium/60 hover:shadow-md transition-all p-5 sm:p-6 cursor-pointer focus:outline-none focus:ring-2 focus:ring-therapy-medium/40"
              >
                <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
                  <div className="space-y-2 min-w-0">
                    {/* Identity row: Bold patient name + calm session number */}
                    <div className="flex flex-wrap items-baseline gap-x-2.5 gap-y-1">
                      <h2 className="text-xl font-bold text-gray-900 truncate">
                        {patientLabel}
                      </h2>
                      {sessionNumber && (
                        <span className="text-base font-medium text-gray-500">
                          · מפגש {sessionNumber}
                        </span>
                      )}
                      {hasNotes && (
                        <span className="inline-flex items-center gap-1 text-xs font-medium text-gray-500 ms-1">
                          <FileText className="w-3.5 h-3.5" />
                          כולל הערות
                        </span>
                      )}
                    </div>

                    {/* Calm single metadata row */}
                    <div className="flex flex-wrap items-center gap-x-2.5 gap-y-1 text-sm sm:text-base text-gray-600">
                      {dateTime && (
                        <span>
                          {dateTime.dateLabel}{' '}
                          <span dir="ltr" className="font-mono text-gray-500">
                            {dateTime.timeLabel}
                          </span>
                        </span>
                      )}
                      {durationLabel && (
                        <>
                          {dateTime && <span className="text-gray-300">·</span>}
                          <span>{durationLabel}</span>
                        </>
                      )}
                    </div>
                  </div>

                  <div className="shrink-0" onClick={(e) => e.stopPropagation()}>
                    <Button
                      variant="primary"
                      size="md"
                      icon={<Eye className="w-4 h-4" />}
                      onClick={() => void handleOpenTranscript(session)}
                    >
                      צפייה במפגש
                    </Button>
                  </div>
                </div>
              </div>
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

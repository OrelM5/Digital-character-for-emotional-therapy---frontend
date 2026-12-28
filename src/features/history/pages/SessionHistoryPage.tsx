import { useState, useEffect, useCallback, useMemo } from 'react';
import { useSearchParams, Link } from 'react-router-dom';
import {
  Archive,
  Calendar,
  Clock,
  Search,
  Bot,
  User,
  Sparkles,
  FileText,
  Eye,
  RefreshCw,
  AlertCircle,
  Filter,
  Target,
  PlayCircle,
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
      .catch(() => { });
  }, []);

  useEffect(() => {
    if (queryPatientId) {
      setSelectedPatientId(queryPatientId);
    }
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
      setError('שגיאה בטעינת ארכיון המפגשים. אנא נסה שוב.');
    } finally {
      setLoading(false);
    }
  }, [selectedPatientId]);

  useEffect(() => {
    void fetchSessions();
  }, [fetchSessions]);

  const handlePatientFilterChange = (id: string) => {
    setSelectedPatientId(id);
    if (id) {
      setSearchParams({ patientId: id });
    } else {
      setSearchParams({});
    }
  };

  const handleOpenTranscript = async (session: SessionDetails) => {
    setSelectedSession(session);
    setIsModalOpen(true);
    if (session.transcript.length === 0) {
      setLoadingTranscript(true);
      try {
        const fullDetails = await getSessionDetails(session.id);
        setSelectedSession(fullDetails);
      } catch {
        // Keep existing summary view if details fail
      } finally {
        setLoadingTranscript(false);
      }
    }
  };

  const handleCloseModal = () => {
    setIsModalOpen(false);
    setSelectedSession(null);
    setLoadingTranscript(false);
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

  // Separate live/active session(s) from the completed archive
  const activeSessions = useMemo(
    () => sessions.filter((s) => s.status === 'ACTIVE'),
    [sessions],
  );

  const completedArchiveSessions = useMemo(() => {
    const term = searchQuery.trim().toLowerCase();

    const filtered = sessions.filter((s) => {
      if (s.status !== 'COMPLETED') return false;
      if (!term) return true;
      const pName = (patientNameMap[s.patientId] || s.patientId).toLowerCase();
      const cName = (characterNameMap[s.characterId] || s.characterId).toLowerCase();
      const goals = s.sessionGoals.toLowerCase();
      const summary = (s.aiSummary || '').toLowerCase();
      const notes = (s.therapistSessionNotes || '').toLowerCase();
      return (
        pName.includes(term) ||
        cName.includes(term) ||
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
  }, [sessions, searchQuery, sortOrder, patientNameMap, characterNameMap]);

  const hasActiveFilters = Boolean(searchQuery.trim()) || Boolean(selectedPatientId);

  const resetAllFilters = () => {
    setSearchQuery('');
    handlePatientFilterChange('');
  };

  return (
    <div dir="rtl" className="w-full max-w-6xl mx-auto space-y-5 pb-12">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4 pb-3 border-b border-gray-200">
        <div>
          <div className="flex items-center gap-2.5">
            <div className="p-2 bg-therapy-soft rounded-xl text-therapy-medium">
              <Archive className="w-5 h-5" />
            </div>
            <h1 className="text-2xl font-bold text-gray-900">ארכיון מפגשים</h1>
          </div>
          <p className="mt-1 text-sm text-gray-500">
            צפייה בתמלילי מפגשים שהסתיימו וכתיבת הערות מטפל
          </p>
        </div>

        <div className="flex items-center gap-2">
          <Button
            variant="secondary"
            size="sm"
            onClick={() => void fetchSessions()}
            disabled={loading}
            icon={<RefreshCw className={`w-3.5 h-3.5 ${loading ? 'animate-spin' : ''}`} />}
          >
            רענן
          </Button>
          <Button
            as={Link}
            to="/sessions/new"
            variant="primary"
            size="sm"
            icon={<PlayCircle className="w-4 h-4" />}
          >
            מפגש חדש
          </Button>
        </div>
      </div>

      {/* Dedicated Live Session Banner (completely separate from the completed archive) */}
      {!loading && activeSessions.length > 0 && (
        <div className="space-y-2">
          {activeSessions.map((active) => {
            const patientLabel = patientNameMap[active.patientId] || active.patientId;
            const characterLabel =
              characterNameMap[active.characterId] || active.characterId;

            return (
              <div
                key={active.id}
                className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3 rounded-xl bg-gradient-to-l from-therapy-soft via-purple-50 to-white border border-therapy-medium/30 px-4 py-3 shadow-xs"
              >
                <div className="flex items-center gap-3 min-w-0">
                  <div className="w-9 h-9 rounded-full bg-therapy-medium/15 text-therapy-medium flex items-center justify-center shrink-0">
                    <Radio className="w-4 h-4 animate-pulse-soft" />
                  </div>
                  <div className="min-w-0">
                    <p className="text-sm font-bold text-gray-900">
                      מפגש פעיל כרגע עם {patientLabel}
                    </p>
                    <p className="text-xs text-gray-600 truncate">
                      דמות: {characterLabel}
                      {active.sessionGoals ? ` · ${active.sessionGoals}` : ''}
                    </p>
                  </div>
                </div>

                <Button
                  as={Link}
                  to={`/sessions/${active.id}/live`}
                  variant="primary"
                  size="sm"
                  icon={<Radio className="w-3.5 h-3.5" />}
                  className="shrink-0"
                >
                  עבור למפגש הפעיל
                </Button>
              </div>
            );
          })}
        </div>
      )}

      {/* Filter & Search Bar */}
      <Card padding="md" className="border-gray-200/80 space-y-3">
        <div className="grid grid-cols-1 md:grid-cols-12 gap-3">
          {/* Patient Select */}
          <div className="md:col-span-4">
            <label className="text-xs font-medium text-gray-600 mb-1 flex items-center gap-1">
              <Filter className="w-3.5 h-3.5 text-therapy-medium" />
              מטופל
            </label>
            <select
              value={selectedPatientId}
              onChange={(e) => handlePatientFilterChange(e.target.value)}
              className="w-full border border-gray-300 rounded-lg px-3 py-2 text-sm bg-white focus:outline-none focus:ring-2 focus:ring-brand-500 transition-colors"
            >
              <option value="">כל המטופלים</option>
              {patients.map((p) => (
                <option key={p.id} value={p.id}>
                  {p.displayAlias} (גיל {p.age})
                </option>
              ))}
            </select>
          </div>

          {/* Search Input with Clear Button */}
          <div className="md:col-span-8">
            <label className="text-xs font-medium text-gray-600 mb-1 flex items-center gap-1">
              <Search className="w-3.5 h-3.5 text-gray-400" />
              חיפוש חופשי
            </label>
            <div className="relative">
              <input
                type="text"
                placeholder="חיפוש לפי שם מטופל, דמות, מטרה, סיכום או הערות..."
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                className="w-full border border-gray-300 rounded-lg ps-3 pe-9 py-2 text-sm bg-white focus:outline-none focus:ring-2 focus:ring-brand-500 transition-colors"
              />
              {searchQuery && (
                <button
                  type="button"
                  onClick={() => setSearchQuery('')}
                  aria-label="נקה חיפוש"
                  className="absolute left-2.5 top-1/2 -translate-y-1/2 p-1 text-gray-400 hover:text-gray-700 rounded"
                >
                  <X className="w-4 h-4" />
                </button>
              )}
            </div>
          </div>
        </div>

        {/* Result Counter + Clear + Sort */}
        <div className="flex flex-wrap items-center justify-between gap-2 pt-2 border-t border-gray-100 text-xs text-gray-500">
          <div className="flex items-center gap-3">

            {hasActiveFilters && (
              <button
                type="button"
                onClick={resetAllFilters}
                className="text-gray-500 hover:text-gray-800 underline underline-offset-2"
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
            className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg border border-gray-200 bg-white text-gray-700 hover:bg-gray-50 transition-colors"
          >
            <ArrowUpDown className="w-3.5 h-3.5 text-gray-400" />
            {sortOrder === 'newest' ? 'חדש לישן' : 'ישן לחדש'}
          </button>
        </div>
      </Card>

      {/* Main Content Area */}
      {loading ? (
        <div className="flex flex-col items-center justify-center py-20 bg-white rounded-xl border border-gray-200">
          <RefreshCw className="w-8 h-8 text-therapy-medium animate-spin mb-3" />
          <p className="text-sm font-medium text-gray-600">טוען את ארכיון המפגשים...</p>
        </div>
      ) : error ? (
        <div className="p-6 bg-red-50 border border-red-200 rounded-xl flex items-center justify-between text-red-700">
          <div className="flex items-center gap-3">
            <AlertCircle className="w-5 h-5 shrink-0" />
            <span className="text-sm font-medium">{error}</span>
          </div>
          <Button size="sm" variant="secondary" onClick={() => void fetchSessions()}>
            נסה שוב
          </Button>
        </div>
      ) : completedArchiveSessions.length === 0 ? (
        <div className="text-center py-16 bg-white rounded-xl border border-dashed border-gray-300 p-8 space-y-4">
          <div className="mx-auto w-14 h-14 rounded-full bg-gray-100 flex items-center justify-center text-gray-400">
            <Archive className="w-7 h-7" />
          </div>
          <div>
            <h3 className="text-base font-semibold text-gray-900">
              לא נמצאו מפגשים בארכיון
            </h3>
            <p className="text-sm text-gray-500 mt-1">
              {hasActiveFilters
                ? 'לא נמצאו מפגשים התואמים את הסינון שנבחר.'
                : 'טרם הושלמו מפגשים במערכת. לאחר סיום מפגש בחדר הבקרה, הפרוטוקול והסיכום יופיעו כאן.'}
            </p>
          </div>
          {hasActiveFilters && (
            <Button variant="secondary" size="sm" onClick={resetAllFilters}>
              איפוס סינונים
            </Button>
          )}
        </div>
      ) : (
        <div className="space-y-3">
          {completedArchiveSessions.map((session) => {
            const patientLabel = patientNameMap[session.patientId] || session.patientId;
            const characterLabel =
              characterNameMap[session.characterId] || session.characterId;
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
                className="group bg-white rounded-xl border border-gray-200 hover:border-therapy-medium/60 hover:shadow-md transition-all p-4 cursor-pointer focus:outline-none focus:ring-2 focus:ring-therapy-medium/40"
              >
                <div className="flex flex-col lg:flex-row lg:items-center lg:justify-between gap-3">
                  {/* Main Info */}
                  <div className="space-y-2 flex-1 min-w-0">
                    {/* Top Row: Patient, Character, Notes Badge, Date, Duration */}
                    <div className="flex flex-wrap items-center gap-2 text-xs">
                      <span className="inline-flex items-center gap-1.5 font-bold text-gray-900 text-sm">
                        <User className="w-4 h-4 text-therapy-medium" />
                        {patientLabel}
                      </span>

                      <span className="inline-flex items-center gap-1 text-purple-700 bg-purple-50 px-2 py-0.5 rounded-full font-medium border border-purple-100">
                        <Bot className="w-3 h-3" />
                        {characterLabel}
                      </span>

                      {hasNotes && (
                        <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[11px] bg-blue-50 text-blue-700 border border-blue-100 font-medium">
                          <FileText className="w-3 h-3" />
                          כולל הערות מטפל
                        </span>
                      )}

                      <div className="flex flex-wrap items-center gap-2 sm:ms-auto">
                        {dateTime && (
                          <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-gray-50 border border-gray-200/80 text-gray-700 text-xs">
                            <Calendar className="w-3.5 h-3.5 text-gray-400 shrink-0" />
                            <span className="font-medium">{dateTime.dateLabel}</span>
                            <span className="text-gray-300">|</span>
                            <span dir="ltr" className="font-mono text-gray-600">
                              {dateTime.timeLabel}
                            </span>
                          </span>
                        )}
                        {durationLabel && (
                          <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-therapy-soft/45 border border-purple-100 text-therapy-strong text-xs font-medium">
                            <Clock className="w-3.5 h-3.5 text-therapy-medium shrink-0" />
                            {durationLabel}
                          </span>
                        )}
                      </div>
                    </div>

                    {/* Goal — concise single line */}
                    {session.sessionGoals && (
                      <div className="text-xs text-gray-700 flex items-center gap-1.5 truncate">
                        <Target className="w-3.5 h-3.5 text-brand-600 shrink-0" />
                        <span className="font-semibold text-gray-800 shrink-0">מטרה:</span>
                        <span className="text-gray-600 truncate">{session.sessionGoals}</span>
                      </div>
                    )}

                    {/* Compact AI Summary preview */}
                    {session.aiSummary && (
                      <div className="text-xs text-gray-600 flex items-start gap-1.5 bg-therapy-soft/35 rounded-lg px-2.5 py-1.5 border border-purple-100/70">
                        <Sparkles className="w-3.5 h-3.5 text-therapy-medium shrink-0 mt-0.5" />
                        <p className="line-clamp-1">{session.aiSummary}</p>
                      </div>
                    )}
                  </div>

                  {/* Quick Action */}
                  <div
                    className="flex items-center gap-2 shrink-0 pt-1 lg:pt-0"
                    onClick={(e) => e.stopPropagation()}
                  >
                    <Button
                      variant="primary"
                      size="sm"
                      icon={<Eye className="w-4 h-4" />}
                      onClick={() => void handleOpenTranscript(session)}
                    >
                      פתח פרוטוקול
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

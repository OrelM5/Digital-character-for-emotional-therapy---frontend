import { useState, useEffect, useMemo, useCallback, type FormEvent } from 'react';
import { useNavigate, useSearchParams, Link } from 'react-router-dom';
import {
  Sparkles,
  PlayCircle,
  ArrowRight,
  ArrowLeft,
  ShieldAlert,
  CheckCircle2,
  RefreshCw,
  AlertCircle,
  Search,
  X,
  History,
  Users,
  Trash2,
} from 'lucide-react';
import { Button } from '@/components/ui/Button';
import { Card } from '@/components/ui/Card';
import { Input } from '@/components/ui/Input';
import { getPatients } from '@/features/patients/api/patientsApi';
import { getSessionsByPatient, getSessionDetails } from '@/features/history/api/historyApi';
import type { Patient } from '@/types/patient.types';
import type { Character } from '@/types/character.types';
import type { CreateSessionRequest, SessionDetails } from '@/types/session.types';
import { getCharacters, createSession } from '../api/sessionSetupApi';
import type { SessionSetupPageProps } from '../types/sessionSetup.types';

type WizardStep = 1 | 2;

interface SmartDefaults {
  sessionGoals: string;
  focusTopics: string;
  sensitiveBoundaries: string;
}

const STEP_LABELS: { id: WizardStep; title: string }[] = [
  { id: 1, title: 'בחירת מטופל' },
  { id: 2, title: 'פרטי המפגש' },
];

function sortSessionsMostRecentFirst(sessions: SessionDetails[]): SessionDetails[] {
  const indexed = sessions.map((session, index) => ({
    session,
    index,
    time: session.startedAt ? new Date(session.startedAt).getTime() : 0,
  }));
  indexed.sort((a, b) => {
    const timeA = Number.isNaN(a.time) ? 0 : a.time;
    const timeB = Number.isNaN(b.time) ? 0 : b.time;
    if (timeB !== timeA) return timeB - timeA;
    return a.index - b.index;
  });
  return indexed.map((item) => item.session);
}

function findLatestField(
  sessions: SessionDetails[],
  getter: (session: SessionDetails) => string | null | undefined,
): string {
  for (const session of sessions) {
    const value = getter(session)?.trim();
    if (value) return value;
  }
  return '';
}

export function SessionSetupPage({
  preselectedPatientId,
  onSessionCreated,
}: SessionSetupPageProps) {
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const initialPatientId =
    preselectedPatientId || searchParams.get('patientId') || '';

  const [step, setStep] = useState<WizardStep>(1);
  const [patients, setPatients] = useState<Patient[]>([]);
  const [characters, setCharacters] = useState<Character[]>([]);
  const [patientSessions, setPatientSessions] = useState<SessionDetails[]>([]);
  const [patientSearch, setPatientSearch] = useState('');

  const [selectedPatientId, setSelectedPatientId] = useState('');
  const [selectedCharacterId, setSelectedCharacterId] = useState('');
  const [sessionGoals, setSessionGoals] = useState('');
  const [focusTopics, setFocusTopics] = useState('');
  const [sensitiveBoundaries, setSensitiveBoundaries] = useState('');
  const [confirmOverwrite, setConfirmOverwrite] = useState(false);

  const [initialLoading, setInitialLoading] = useState(true);
  const [sessionsLoading, setSessionsLoading] = useState(false);
  const [sessionsLoadedForPatientId, setSessionsLoadedForPatientId] = useState<string | null>(
    null,
  );
  const [submitting, setSubmitting] = useState(false);
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [loadError, setLoadError] = useState<string | null>(null);

  const loadInitialData = useCallback(
    async (preserveSelection = false) => {
      setInitialLoading(true);
      setLoadError(null);
      try {
        const [patientsData, charactersData] = await Promise.all([
          getPatients(),
          getCharacters(),
        ]);
        setPatients(patientsData);
        setCharacters(charactersData);
        // Single active character: auto-select first character from DB
        setSelectedCharacterId(charactersData[0]?.id ?? '');

        if (!preserveSelection) {
          if (initialPatientId && patientsData.some((p) => p.id === initialPatientId)) {
            setSelectedPatientId(initialPatientId);
            setStep(2);
          } else {
            setSelectedPatientId('');
            setStep(1);
          }
        }
      } catch {
        setLoadError('שגיאה בטעינת הנתונים לצורך הגדרת המפגש');
      } finally {
        setInitialLoading(false);
      }
    },
    [initialPatientId],
  );

  useEffect(() => {
    void loadInitialData(false);
  }, [loadInitialData]);

  useEffect(() => {
    if (!selectedPatientId) {
      setPatientSessions([]);
      setSessionsLoadedForPatientId(null);
      setSessionsLoading(false);
      return;
    }

    let mounted = true;
    setSessionsLoading(true);
    getSessionsByPatient(selectedPatientId)
      .then(async (sessions) => {
        const sorted = sortSessionsMostRecentFirst(sessions);
        if (
          sorted.length > 0 &&
          (!sorted[0].focusTopics?.trim() || !sorted[0].sensitiveBoundaries?.trim())
        ) {
          try {
            const hydrated = await getSessionDetails(sorted[0].id);
            sorted[0] = {
              ...sorted[0],
              ...hydrated,
            };
          } catch {
            // Keep list data if detail fetch fails
          }
        }
        if (!mounted) return;
        setPatientSessions(sorted);
      })
      .catch(() => {
        if (!mounted) return;
        setPatientSessions([]);
      })
      .finally(() => {
        if (!mounted) return;
        setSessionsLoadedForPatientId(selectedPatientId);
        setSessionsLoading(false);
      });

    return () => {
      mounted = false;
    };
  }, [selectedPatientId]);

  const selectedPatient = useMemo(
    () => patients.find((p) => p.id === selectedPatientId) ?? null,
    [patients, selectedPatientId],
  );

  const smartDefaults: SmartDefaults = useMemo(() => {
    const isLoaded = sessionsLoadedForPatientId === selectedPatientId;
    const sortedSessions = isLoaded ? sortSessionsMostRecentFirst(patientSessions) : [];

    return {
      sessionGoals: findLatestField(sortedSessions, (s) => s.sessionGoals),
      focusTopics: findLatestField(sortedSessions, (s) => s.focusTopics),
      sensitiveBoundaries: findLatestField(sortedSessions, (s) => s.sensitiveBoundaries),
    };
  }, [patientSessions, selectedPatientId, sessionsLoadedForPatientId]);

  const hasTextDefaults = Boolean(
    smartDefaults.sessionGoals ||
      smartDefaults.focusTopics ||
      smartDefaults.sensitiveBoundaries,
  );

  const hasAnyTextInput = Boolean(
    sessionGoals.trim() || focusTopics.trim() || sensitiveBoundaries.trim(),
  );

  const filteredPatients = useMemo(() => {
    const term = patientSearch.trim().toLowerCase();
    if (!term) return patients;
    return patients.filter((p) => p.displayAlias.toLowerCase().includes(term));
  }, [patients, patientSearch]);

  const handleSelectPatient = (patientId: string) => {
    if (patientId !== selectedPatientId) {
      setSelectedPatientId(patientId);
      setSessionGoals('');
      setFocusTopics('');
      setSensitiveBoundaries('');
      setConfirmOverwrite(false);
      setErrors({});
    }
    setStep(2);
  };

  const applyTextDefaults = () => {
    setSessionGoals(smartDefaults.sessionGoals);
    setFocusTopics(smartDefaults.focusTopics);
    setSensitiveBoundaries(smartDefaults.sensitiveBoundaries);
    setConfirmOverwrite(false);
    setErrors({});
  };

  const handleLoadDefaultsClick = () => {
    if (hasAnyTextInput) {
      setConfirmOverwrite(true);
    } else {
      applyTextDefaults();
    }
  };

  const handleClearFields = () => {
    setSessionGoals('');
    setFocusTopics('');
    setSensitiveBoundaries('');
    setConfirmOverwrite(false);
    setErrors({});
  };

  const canGoToStep = (target: WizardStep): boolean => {
    if (submitting) return false;
    if (target === 1) return true;
    return Boolean(selectedPatientId);
  };

  const validate = (): boolean => {
    const newErrors: Record<string, string> = {};

    if (!selectedPatientId) {
      newErrors.patient = 'יש לבחור מטופל עבור המפגש';
    }
    if (!selectedCharacterId) {
      newErrors.submit = 'אין דמות זמינה כרגע במערכת. אנא נסה לטעון מחדש.';
    }
    if (!sessionGoals.trim() || sessionGoals.trim().length < 5) {
      newErrors.sessionGoals = 'נא להגדיר את מטרות המפגש (לפחות 5 תווים)';
    }

    setErrors(newErrors);
    return Object.keys(newErrors).length === 0;
  };

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    if (!validate()) return;

    setSubmitting(true);
    try {
      const payload: CreateSessionRequest = {
        patientId: selectedPatientId,
        characterId: selectedCharacterId,
        sessionGoals: sessionGoals.trim(),
        focusTopics: focusTopics.trim(),
        sensitiveBoundaries: sensitiveBoundaries.trim(),
      };

      const createdSession = await createSession(payload);

      if (onSessionCreated) {
        onSessionCreated(createdSession.id);
      } else {
        navigate(`/sessions/${createdSession.id}/live`);
      }
    } catch {
      setErrors((prev) => ({
        ...prev,
        submit: 'אירעה שגיאה ביצירת המפגש. אנא נסה שנית.',
      }));
    } finally {
      setSubmitting(false);
    }
  };

  if (initialLoading) {
    return (
      <div
        dir="rtl"
        className="w-full max-w-5xl mx-auto flex flex-col items-center justify-center py-24 bg-white rounded-2xl border border-gray-200 shadow-sm"
      >
        <RefreshCw className="w-9 h-9 text-therapy-medium animate-spin mb-4" />
        <p className="text-base font-medium text-gray-600">טוען נתוני מטופלים...</p>
      </div>
    );
  }

  if (loadError) {
    return (
      <div dir="rtl" className="w-full max-w-3xl mx-auto">
        <Card padding="lg" className="text-center space-y-4 py-14 border-red-200 bg-red-50/40">
          <div className="mx-auto w-14 h-14 rounded-full bg-red-100 text-red-600 flex items-center justify-center">
            <AlertCircle className="w-7 h-7" />
          </div>
          <h2 className="text-xl font-bold text-red-800">{loadError}</h2>
          <div className="pt-2">
            <Button variant="secondary" size="lg" onClick={() => void loadInitialData(false)}>
              נסה שוב
            </Button>
          </div>
        </Card>
      </div>
    );
  }

  return (
    <div dir="rtl" className="w-full max-w-5xl mx-auto space-y-6 pb-12">
      {/* Header */}
      <div className="flex items-center gap-3 pb-5 border-b border-gray-200">
        <div className="p-2.5 bg-therapy-soft rounded-xl text-therapy-medium">
          <Sparkles className="w-7 h-7" />
        </div>
        <h1 className="text-3xl font-bold text-gray-900">מפגש חדש</h1>
      </div>

      {/* Quiet 2-Step Progress Stepper */}
      <nav aria-label="שלבי יצירת מפגש" className="grid grid-cols-2 gap-3">
        {STEP_LABELS.map((item) => {
          const isActive = step === item.id;
          const isCompleted = step > item.id;
          const reachable = canGoToStep(item.id);

          return (
            <button
              key={item.id}
              type="button"
              disabled={!reachable}
              aria-current={isActive ? 'step' : undefined}
              onClick={() => reachable && setStep(item.id)}
              className={`flex items-center justify-center gap-2.5 py-3 px-4 rounded-xl text-sm sm:text-base font-semibold text-center leading-tight transition-colors ${
                isActive
                  ? 'border-2 border-therapy-medium bg-therapy-soft/40 text-therapy-strong'
                  : isCompleted
                    ? 'border border-purple-200 bg-white text-gray-700 hover:bg-gray-50'
                    : reachable
                      ? 'border border-gray-200 bg-white text-gray-600 hover:bg-gray-50'
                      : 'border border-gray-100 bg-gray-50 text-gray-400 cursor-not-allowed'
              }`}
            >
              <span
                className={`w-6 h-6 rounded-full text-xs font-bold flex items-center justify-center shrink-0 ${
                  isActive
                    ? 'bg-therapy-medium text-white'
                    : isCompleted
                      ? 'bg-therapy-soft text-therapy-strong'
                      : 'bg-gray-200 text-gray-500'
                }`}
              >
                {isCompleted ? <CheckCircle2 className="w-3.5 h-3.5" /> : item.id}
              </span>
              <span>{item.title}</span>
            </button>
          );
        })}
      </nav>

      {/* Step 1: Select Patient */}
      {step === 1 && (
        <div className="space-y-5">
          <h2 className="text-2xl font-bold text-gray-900">בחירת מטופל למפגש</h2>

          {patients.length > 0 && (
            <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-4">
              <div className="relative flex-1">
                <Input
                  placeholder="חיפוש מטופל לפי שם..."
                  value={patientSearch}
                  onChange={(e) => setPatientSearch(e.target.value)}
                  icon={<Search className="w-5 h-5 text-gray-400" />}
                  className="py-3 pr-10 pl-10 text-base rounded-xl"
                />
                {patientSearch && (
                  <button
                    type="button"
                    onClick={() => setPatientSearch('')}
                    className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-400 hover:text-gray-600 p-1.5"
                    aria-label="נקה חיפוש"
                  >
                    <X className="w-4 h-4" />
                  </button>
                )}
              </div>

              <div className="text-sm text-gray-600 self-center whitespace-nowrap">
                סה״כ: <span className="font-bold text-gray-900">{filteredPatients.length}</span> מטופלים
              </div>
            </div>
          )}

          {patients.length === 0 ? (
            <Card padding="lg" className="text-center py-16 space-y-4 border-dashed border-gray-300">
              <div className="mx-auto w-16 h-16 rounded-full bg-gray-100 flex items-center justify-center text-gray-400">
                <Users className="w-8 h-8" />
              </div>
              <h3 className="text-xl font-semibold text-gray-900">אין מטופלים במערכת</h3>
              <p className="text-base text-gray-500">
                יש להוסיף מטופל קודם כדי להתחיל מפגש.
              </p>
              <div className="pt-2">
                <Button as={Link} to="/patients" variant="primary" size="lg">
                  מעבר למטופלים
                </Button>
              </div>
            </Card>
          ) : filteredPatients.length === 0 ? (
            <Card padding="lg" className="text-center py-12 space-y-3 border-dashed border-gray-300">
              <p className="text-base text-gray-600">
                לא נמצאו מטופלים התואמים לחיפוש &quot;{patientSearch}&quot;.
              </p>
              <Button variant="secondary" size="md" onClick={() => setPatientSearch('')}>
                איפוס חיפוש
              </Button>
            </Card>
          ) : (
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              {filteredPatients.map((patient) => {
                const isSelected = patient.id === selectedPatientId;
                return (
                  <button
                    key={patient.id}
                    type="button"
                    aria-pressed={isSelected}
                    onClick={() => handleSelectPatient(patient.id)}
                    className={`w-full text-right p-5 rounded-2xl border-2 transition-all flex items-center justify-between gap-4 bg-white ${
                      isSelected
                        ? 'border-therapy-medium ring-1 ring-therapy-medium bg-therapy-soft/30 shadow-sm'
                        : 'border-gray-200 hover:border-therapy-soft hover:shadow-md'
                    }`}
                  >
                    <div className="flex items-center gap-4 min-w-0">
                      <div className="w-14 h-14 rounded-full bg-gradient-to-br from-therapy-soft to-purple-100 text-therapy-strong font-bold text-xl flex items-center justify-center border border-purple-200 shrink-0">
                        {patient.displayAlias.slice(0, 1)}
                      </div>
                      <div className="flex flex-wrap items-center gap-3 min-w-0">
                        <span className="text-xl font-bold text-gray-900 truncate">
                          {patient.displayAlias}
                        </span>
                        <span className="px-3 py-1 rounded-full text-sm font-semibold bg-purple-50 text-purple-700 border border-purple-200 whitespace-nowrap">
                          גיל {patient.age}
                        </span>
                      </div>
                    </div>

                    {isSelected ? (
                      <CheckCircle2 className="w-6 h-6 text-therapy-medium shrink-0" />
                    ) : (
                      <ArrowLeft className="w-5 h-5 text-gray-400 shrink-0" />
                    )}
                  </button>
                );
              })}
            </div>
          )}
        </div>
      )}

      {/* Step 2: Session Details & Launch */}
      {step === 2 && (
        <form onSubmit={handleSubmit} className="space-y-5">
          {/* Single-row read-only patient summary */}
          {selectedPatient && (
            <div className="flex items-center gap-3.5 bg-white border border-gray-200 rounded-2xl px-5 py-3 shadow-sm">
              <div className="w-10 h-10 rounded-full bg-gradient-to-br from-therapy-soft to-purple-100 text-therapy-strong font-bold text-base flex items-center justify-center border border-purple-200 shrink-0">
                {selectedPatient.displayAlias.slice(0, 1)}
              </div>
              <div className="flex flex-wrap items-center gap-2.5 min-w-0">
                <span className="text-lg font-bold text-gray-900 truncate">
                  {selectedPatient.displayAlias}
                </span>
                <span className="px-2.5 py-0.5 rounded-full text-sm font-semibold bg-purple-50 text-purple-700 border border-purple-200">
                  גיל {selectedPatient.age}
                </span>
              </div>
            </div>
          )}

          {/* Missing character guard */}
          {characters.length === 0 && (
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 p-4 rounded-xl bg-amber-50 border border-amber-200 text-amber-900">
              <div className="flex items-center gap-2.5 text-sm sm:text-base font-medium">
                <AlertCircle className="w-5 h-5 shrink-0" />
                <span>לא ניתן להתחיל מפגש כרגע — הדמות אינה זמינה.</span>
              </div>
              <Button
                type="button"
                variant="secondary"
                size="sm"
                icon={<RefreshCw className="w-4 h-4" />}
                onClick={() => void loadInitialData(true)}
              >
                נסה שוב
              </Button>
            </div>
          )}

          {/* Step 2 Title & Distinct Action Controls */}
          <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3 pt-1">
            <h2 className="text-2xl font-bold text-gray-900">פרטי המפגש</h2>

            <div className="flex flex-wrap items-center gap-2.5">
              {hasAnyTextInput && (
                <button
                  type="button"
                  disabled={submitting}
                  onClick={handleClearFields}
                  className="inline-flex items-center justify-center gap-2 px-4 py-2 rounded-lg text-sm font-medium bg-red-50 text-red-700 border border-red-200 hover:bg-red-100 transition-colors disabled:opacity-50"
                >
                  <Trash2 className="w-4 h-4 shrink-0" />
                  <span>נקה שדות</span>
                </button>
              )}

              {!sessionsLoading && hasTextDefaults && (
                <button
                  type="button"
                  disabled={submitting}
                  onClick={handleLoadDefaultsClick}
                  className="inline-flex items-center justify-center gap-2 px-4 py-2 rounded-lg text-sm font-semibold bg-emerald-600 text-white border border-emerald-600 hover:bg-emerald-700 shadow-sm transition-colors disabled:opacity-50"
                >
                  <History className="w-4 h-4 shrink-0" />
                  <span>מלא אוטומטית</span>
                </button>
              )}
            </div>
          </div>

          {/* Inline Overwrite Confirmation */}
          {confirmOverwrite && (
            <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3 px-4 py-3 rounded-xl bg-gray-50 border border-gray-200 text-gray-800">
              <span className="text-sm sm:text-base font-medium">
                להחליף את התוכן הקיים?
              </span>
              <div className="flex items-center gap-2 shrink-0">
                <Button
                  type="button"
                  variant="primary"
                  size="sm"
                  onClick={applyTextDefaults}
                >
                  החלף
                </Button>
                <Button
                  type="button"
                  variant="secondary"
                  size="sm"
                  onClick={() => setConfirmOverwrite(false)}
                >
                  ביטול
                </Button>
              </div>
            </div>
          )}

          <Card padding="lg" className="space-y-6 border-gray-200">
            <Input
              as="textarea"
              label="מטרות המפגש"
              placeholder="מה תרצו שיקרה במפגש? איך לפתוח את השיחה?"
              value={sessionGoals}
              onChange={(e) => {
                setSessionGoals(e.target.value);
                setConfirmOverwrite(false);
                if (errors.sessionGoals) {
                  setErrors((prev) => ({ ...prev, sessionGoals: '' }));
                }
              }}
              error={errors.sessionGoals}
              rows={4}
              className="text-base leading-relaxed p-3.5 rounded-xl"
            />

            <Input
              as="textarea"
              label="נושאי מיקוד וטון שיחה (אופציונלי)"
              placeholder="נושאים שכדאי לעלות או סגנון שיחה מועדף..."
              value={focusTopics}
              onChange={(e) => {
                setFocusTopics(e.target.value);
                setConfirmOverwrite(false);
              }}
              rows={2}
              className="text-base leading-relaxed p-3.5 rounded-xl"
            />
          </Card>

          {/* Sensitive Boundaries */}
          <div className="bg-amber-50/60 border border-amber-200 rounded-2xl p-5 space-y-3">
            <div className="flex items-center gap-2.5">
              <div className="w-8 h-8 rounded-lg bg-amber-100 text-amber-700 flex items-center justify-center shrink-0">
                <ShieldAlert className="w-4 h-4" />
              </div>
              <label
                htmlFor="sensitive-boundaries"
                className="text-base font-semibold text-amber-950"
              >
                גבולות רגישים (אופציונלי)
              </label>
            </div>
            <textarea
              id="sensitive-boundaries"
              className="w-full border border-amber-300 rounded-xl px-4 py-3 text-base bg-white placeholder-gray-400 focus:outline-none focus:ring-2 focus:ring-amber-500 transition-colors leading-relaxed"
              rows={3}
              placeholder="נושאים, מילים או מצבים שהדמות צריכה להימנע מהם..."
              value={sensitiveBoundaries}
              onChange={(e) => {
                setSensitiveBoundaries(e.target.value);
                setConfirmOverwrite(false);
              }}
            />
          </div>

          {errors.submit && (
            <div className="p-4 bg-red-50 border border-red-200 rounded-xl text-red-700 text-base flex items-center gap-3">
              <AlertCircle className="w-5 h-5 shrink-0" />
              <span>{errors.submit}</span>
            </div>
          )}

          {/* Footer */}
          <div className="flex flex-col-reverse sm:flex-row sm:items-center sm:justify-between gap-3 pt-5 border-t border-gray-200">
            <Button
              type="button"
              variant="secondary"
              size="lg"
              icon={<ArrowRight className="w-5 h-5" />}
              onClick={() => setStep(1)}
              disabled={submitting}
            >
              חזור
            </Button>

            <Button
              type="submit"
              variant="primary"
              size="lg"
              loading={submitting}
              disabled={!selectedCharacterId || submitting}
              icon={<PlayCircle className="w-5 h-5" />}
              className="px-10 shadow-md"
            >
              הפעל מפגש
            </Button>
          </div>
        </form>
      )}
    </div>
  );
}

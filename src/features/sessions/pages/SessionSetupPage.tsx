import { useState, useEffect, useMemo, useCallback, type FormEvent } from 'react';
import { useNavigate, useSearchParams, Link } from 'react-router-dom';
import {
  PlayCircle,
  ArrowRight,
  ArrowLeft,
  ShieldAlert,
  CheckCircle2,
  RefreshCw,
  Search,
  X,
  History,
  Users,
  Trash2,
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
      <div dir="rtl" className="w-full max-w-4xl mx-auto pb-12">
        <LoadingState variant="cards" label="טוען נתוני מטופלים..." />
      </div>
    );
  }

  if (loadError) {
    return (
      <div dir="rtl" className="w-full max-w-3xl mx-auto">
        <Alert
          variant="error"
          action={
            <Button variant="secondary" size="sm" onClick={() => void loadInitialData(false)}>
              נסה שוב
            </Button>
          }
        >
          {loadError}
        </Alert>
      </div>
    );
  }

  return (
    <div dir="rtl" className="w-full max-w-4xl mx-auto space-y-6 pb-12">
      {/* Header */}
      <PageHeader
        title="מפגש חדש"
        description="בחירת מטופל והגדרת המטרות, נושאי המיקוד והגבולות למפגש"
      />

      {/* Quiet 2-Step Progress Indicator */}
      <nav
        aria-label="שלבי יצירת מפגש"
        className="grid grid-cols-2 gap-1.5 p-1.5 bg-surface-muted rounded-xl border border-line"
      >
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
              className={`flex items-center justify-center gap-2 py-2.5 px-3 rounded-lg text-sm font-semibold transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-therapy-medium ${
                isActive
                  ? 'bg-surface text-therapy-ink shadow-card border border-line'
                  : isCompleted
                    ? 'text-ink-secondary hover:bg-surface/60 hover:text-ink border border-transparent'
                    : reachable
                      ? 'text-ink-secondary hover:bg-surface/60 hover:text-ink border border-transparent'
                      : 'text-ink-muted/70 cursor-not-allowed border border-transparent'
              }`}
            >
              <span
                className={`w-5 h-5 rounded-full text-xs font-semibold flex items-center justify-center shrink-0 tabular-nums ${
                  isActive
                    ? 'bg-therapy-medium text-white'
                    : isCompleted
                      ? 'bg-therapy-soft text-therapy-ink border border-therapy-border'
                      : 'bg-line text-ink-secondary'
                }`}
              >
                {isCompleted ? <CheckCircle2 className="w-3.5 h-3.5" aria-hidden="true" /> : item.id}
              </span>
              <span>{item.title}</span>
            </button>
          );
        })}
      </nav>

      {/* Step 1: Select Patient */}
      {step === 1 && (
        <div className="space-y-5">
          <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2">
            <h2 className="text-lg font-semibold text-ink">בחירת מטופל למפגש</h2>
            {patients.length > 0 && (
              <span className="text-sm text-ink-muted tabular-nums">
                {filteredPatients.length} מטופלים
              </span>
            )}
          </div>

          {patients.length > 0 && (
            <Input
              aria-label="חיפוש מטופל לפי שם"
              placeholder="חיפוש מטופל לפי שם..."
              value={patientSearch}
              onChange={(e) => setPatientSearch(e.target.value)}
              icon={<Search className="w-[18px] h-[18px]" />}
              className="py-2.5 text-[15px] rounded-xl"
              endAdornment={
                patientSearch ? (
                  <button
                    type="button"
                    onClick={() => setPatientSearch('')}
                    className="inline-flex items-center justify-center w-8 h-8 text-ink-muted hover:text-ink rounded-lg transition-colors"
                    aria-label="נקה חיפוש"
                  >
                    <X className="w-4 h-4" />
                  </button>
                ) : undefined
              }
            />
          )}

          {patients.length === 0 ? (
            <EmptyState
              icon={<Users className="w-6 h-6" />}
              title="אין מטופלים במערכת"
              description="יש להוסיף מטופל קודם כדי להתחיל מפגש."
              action={
                <Button as={Link} to="/patients" variant="primary" size="md">
                  מעבר למטופלים
                </Button>
              }
            />
          ) : filteredPatients.length === 0 ? (
            <EmptyState
              icon={<Search className="w-6 h-6" />}
              title="לא נמצאו מטופלים"
              description={`לא נמצאו מטופלים התואמים לחיפוש "${patientSearch}".`}
              action={
                <Button variant="secondary" size="md" onClick={() => setPatientSearch('')}>
                  איפוס חיפוש
                </Button>
              }
            />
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
                    className={`w-full text-start p-4 rounded-xl border transition-colors flex items-center justify-between gap-4 bg-surface focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-therapy-medium ${
                      isSelected
                        ? 'border-therapy-medium ring-1 ring-therapy-medium bg-therapy-soft/45'
                        : 'border-line hover:border-line-strong hover:bg-surface-muted/35'
                    }`}
                  >
                    <div className="flex items-center gap-3.5 min-w-0">
                      <div className="w-11 h-11 rounded-full bg-therapy-soft text-therapy-ink font-semibold text-base flex items-center justify-center border border-therapy-border shrink-0">
                        {patient.displayAlias.slice(0, 1)}
                      </div>
                      <div className="min-w-0 space-y-0.5">
                        <p className="text-base font-semibold text-ink truncate">
                          {patient.displayAlias}
                        </p>
                        <p className="text-xs text-ink-muted tabular-nums">
                          גיל {patient.age}
                        </p>
                      </div>
                    </div>

                    {isSelected ? (
                      <CheckCircle2 className="w-5 h-5 text-therapy-medium shrink-0" aria-hidden="true" />
                    ) : (
                      <ArrowLeft className="w-4 h-4 text-ink-muted shrink-0" aria-hidden="true" />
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
          {/* Selected patient summary bar */}
          {selectedPatient && (
            <div className="flex items-center justify-between gap-3 bg-surface border border-line rounded-xl px-4 py-3 shadow-card">
              <div className="flex items-center gap-3 min-w-0">
                <div className="w-9 h-9 rounded-full bg-therapy-soft text-therapy-ink font-semibold text-sm flex items-center justify-center border border-therapy-border shrink-0">
                  {selectedPatient.displayAlias.slice(0, 1)}
                </div>
                <div className="flex flex-wrap items-center gap-2 min-w-0">
                  <span className="text-base font-semibold text-ink truncate">
                    {selectedPatient.displayAlias}
                  </span>
                  <Badge variant="neutral" className="tabular-nums">
                    גיל {selectedPatient.age}
                  </Badge>
                </div>
              </div>

              <Button
                type="button"
                variant="ghost"
                size="sm"
                onClick={() => setStep(1)}
                disabled={submitting}
              >
                החלף מטופל
              </Button>
            </div>
          )}

          {/* Missing character guard (no character picker) */}
          {characters.length === 0 && (
            <Alert
              variant="warning"
              action={
                <Button
                  type="button"
                  variant="secondary"
                  size="sm"
                  icon={<RefreshCw className="w-4 h-4" />}
                  onClick={() => void loadInitialData(true)}
                >
                  נסה שוב
                </Button>
              }
            >
              לא ניתן להתחיל מפגש כרגע — הדמות אינה זמינה.
            </Alert>
          )}

          {/* Step 2 Title & Calm Utility Controls */}
          <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3 pt-1">
            <h2 className="text-lg font-semibold text-ink">מטרות ופרטי המפגש</h2>

            <div className="flex flex-wrap items-center gap-2">
              {hasAnyTextInput && (
                <Button
                  type="button"
                  variant="ghost"
                  size="sm"
                  disabled={submitting}
                  onClick={handleClearFields}
                  icon={<Trash2 className="w-3.5 h-3.5" />}
                >
                  נקה שדות
                </Button>
              )}

              {!sessionsLoading && hasTextDefaults && (
                <Button
                  type="button"
                  variant="primary"
                  size="sm"
                  disabled={submitting}
                  onClick={handleLoadDefaultsClick}
                  icon={<History className="w-3.5 h-3.5" />}
                >
                  טען מהמפגש הקודם
                </Button>
              )}
            </div>
          </div>

          {/* Inline Overwrite Confirmation */}
          {confirmOverwrite && (
            <Alert
              variant="info"
              action={
                <div className="flex items-center gap-2">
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
              }
            >
              להחליף את התוכן הקיים בנתונים מהמפגש הקודם?
            </Alert>
          )}

          <Card padding="lg" className="space-y-5">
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
              className="text-[15px] rounded-xl"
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
              className="text-[15px] rounded-xl"
            />
          </Card>

          {/* Sensitive Boundaries */}
          <div className="bg-status-warning-bg/75 border border-status-warning-border rounded-xl p-5 space-y-3">
            <div className="flex items-center gap-2 text-status-warning-ink">
              <ShieldAlert className="w-4 h-4 shrink-0" aria-hidden="true" />
              <label
                htmlFor="sensitive-boundaries"
                className="text-sm font-semibold"
              >
                גבולות רגישים (אופציונלי)
              </label>
            </div>
            <textarea
              id="sensitive-boundaries"
              className="w-full border border-status-warning-border rounded-xl px-3.5 py-2.5 text-[15px] bg-surface text-ink placeholder:text-ink-muted focus:outline-none focus:ring-2 focus:ring-status-warning-ink/30 transition-colors leading-relaxed"
              rows={3}
              placeholder="נושאים, מילים או מצבים שהדמות צריכה להימנע מהם..."
              value={sensitiveBoundaries}
              onChange={(e) => {
                setSensitiveBoundaries(e.target.value);
                setConfirmOverwrite(false);
              }}
            />
          </div>

          {errors.submit && <Alert variant="error">{errors.submit}</Alert>}

          {/* Footer */}
          <div className="flex flex-col-reverse sm:flex-row sm:items-center sm:justify-between gap-3 pt-5 border-t border-line">
            <Button
              type="button"
              variant="secondary"
              size="lg"
              icon={<ArrowRight className="w-4 h-4" />}
              onClick={() => setStep(1)}
              disabled={submitting}
            >
              חזור לבחירת מטופל
            </Button>

            <Button
              type="submit"
              variant="primary"
              size="lg"
              loading={submitting}
              disabled={!selectedCharacterId || submitting}
              icon={<PlayCircle className="w-[18px] h-[18px]" />}
              className="px-8"
            >
              הפעל מפגש
            </Button>
          </div>
        </form>
      )}
    </div>
  );
}

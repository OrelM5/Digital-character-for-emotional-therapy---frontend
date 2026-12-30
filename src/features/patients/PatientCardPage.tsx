import { useEffect, useState, useMemo } from 'react';
import { useParams, Link } from 'react-router-dom';
import {
  ArrowRight,
  PlayCircle,
  Clock,
  Edit3,
  Shield,
  Heart,
  Sparkles,
  Target,
  FileText,
  AlertCircle,
  History,
  Eye,
} from 'lucide-react';
import { Button } from '@/components/ui/Button';
import { Card } from '@/components/ui/Card';
import { Badge } from '@/components/ui/Badge';
import { Toast } from '@/components/ui/Toast';
import { EmptyState } from '@/components/ui/EmptyState';
import { LoadingState } from '@/components/ui/LoadingState';
import { PatientFormModal } from './components/PatientFormModal';
import { getPatientById, updatePatient } from './api/patientsApi';
import { getSessionsByPatient } from '@/features/history/api/historyApi';
import {
  buildPatientSessionNumberMap,
  formatDurationHe,
  formatSessionDateTimeHe,
  resolveDurationSeconds,
} from '@/features/history/utils/formatSessionTime';
import type { Patient, CreatePatientRequest } from '@/types/patient.types';
import type { SessionDetails } from '@/types/session.types';

export function PatientCardPage() {
  const { patientId } = useParams<{ patientId: string }>();
  const [patient, setPatient] = useState<Patient | null>(null);
  const [sessions, setSessions] = useState<SessionDetails[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const [isEditOpen, setIsEditOpen] = useState(false);
  const [toastMessage, setToastMessage] = useState<string | null>(null);

  useEffect(() => {
    if (!patientId) return;
    let mounted = true;
    setLoading(true);
    setError(null);

    Promise.all([getPatientById(patientId), getSessionsByPatient(patientId)])
      .then(([pData, sData]) => {
        if (!mounted) return;
        setPatient(pData);
        setSessions(sData);
      })
      .catch((err) => {
        console.error(err);
        if (!mounted) return;
        setPatient(null);
        setError('לא ניתן לטעון את תיק המטופל כעת.');
      })
      .finally(() => {
        if (mounted) setLoading(false);
      });

    return () => {
      mounted = false;
    };
  }, [patientId]);

  const sessionNumberMap = useMemo(
    () => buildPatientSessionNumberMap(sessions),
    [sessions],
  );

  const sortedSessions = useMemo(() => {
    return [...sessions].sort((a, b) => {
      const timeA = a.startedAt || a.endedAt ? Date.parse(a.startedAt || a.endedAt || '') : 0;
      const timeB = b.startedAt || b.endedAt ? Date.parse(b.startedAt || b.endedAt || '') : 0;
      return (Number.isNaN(timeB) ? 0 : timeB) - (Number.isNaN(timeA) ? 0 : timeA);
    });
  }, [sessions]);

  const handleUpdatePatient = async (formData: CreatePatientRequest) => {
    if (!patient) return;
    const updated = await updatePatient(patient.id, formData);
    setPatient(updated);
    const msg = `פרטי המטופל/ת ${updated.displayAlias} עודכנו בהצלחה`;
    setToastMessage(msg);
    setTimeout(() => {
      setToastMessage((current) => (current === msg ? null : current));
    }, 4000);
  };

  if (loading) {
    return (
      <div dir="rtl" className="w-full max-w-5xl mx-auto pb-12">
        <LoadingState variant="detail" label="טוען את תיק המטופל..." />
      </div>
    );
  }

  if (!patient || error) {
    return (
      <div dir="rtl" className="w-full max-w-3xl mx-auto">
        <EmptyState
          icon={<AlertCircle className="w-6 h-6 text-status-danger-ink" />}
          title={error ?? 'מטופל לא נמצא'}
          description="בדוק שהקישור תקין או חזור לרשימת המטופלים."
          action={
            <Button
              as={Link}
              to="/patients"
              variant="primary"
              size="md"
              icon={<ArrowRight className="w-4 h-4" />}
            >
              חזרה לרשימת המטופלים
            </Button>
          }
        />
      </div>
    );
  }

  return (
    <div dir="rtl" className="w-full max-w-5xl mx-auto space-y-6 pb-12">
      <Toast message={toastMessage} onClose={() => setToastMessage(null)} />

      {/* Back navigation */}
      <div>
        <Button
          as={Link}
          to="/patients"
          variant="ghost"
          size="sm"
          icon={<ArrowRight className="w-4 h-4" />}
        >
          חזרה לרשימת המטופלים
        </Button>
      </div>

      {/* Patient Dossier Header */}
      <Card padding="lg">
        <div className="flex flex-col md:flex-row md:items-center md:justify-between gap-5">
          <div className="flex items-center gap-4 min-w-0">
            <div className="w-14 h-14 rounded-full bg-therapy-soft text-therapy-ink font-semibold text-xl flex items-center justify-center border border-therapy-border shrink-0">
              {patient.displayAlias.slice(0, 1)}
            </div>
            <div className="space-y-1.5 min-w-0">
              <h1 className="text-2xl sm:text-[1.75rem] font-semibold text-ink truncate">
                {patient.displayAlias}
              </h1>
              <div className="flex flex-wrap items-center gap-2">
                <Badge variant="accent" className="tabular-nums">
                  גיל {patient.age}
                </Badge>
                <Badge variant="neutral" className="tabular-nums">
                  {sortedSessions.length} מפגשים
                </Badge>
              </div>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2.5 shrink-0">
            <Button
              as={Link}
              to={`/sessions/new?patientId=${patient.id}`}
              variant="primary"
              size="md"
              icon={<PlayCircle className="w-4 h-4" />}
            >
              התחל מפגש
            </Button>
            <Button
              variant="secondary"
              size="md"
              icon={<Edit3 className="w-4 h-4" />}
              onClick={() => setIsEditOpen(true)}
            >
              עריכת פרטים
            </Button>
          </div>
        </div>
      </Card>

      {/* Clinical Hierarchy: Main Profile (8 cols) + Confidential & Notes (4 cols) */}
      <section className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
        <Card padding="lg" className="lg:col-span-8 space-y-6">
          <div className="space-y-2">
            <h2 className="text-sm font-semibold text-ink-secondary flex items-center gap-2">
              <Heart className="w-4 h-4 text-therapy-ink shrink-0" aria-hidden="true" />
              <span>רקע רגשי</span>
            </h2>
            <p className="text-[15px] leading-relaxed text-ink whitespace-pre-line max-w-[68ch]">
              {patient.emotionalBackground || 'לא הוזן רקע רגשי'}
            </p>
          </div>

          <div className="space-y-2 pt-5 border-t border-line">
            <h2 className="text-sm font-semibold text-ink-secondary flex items-center gap-2">
              <Sparkles className="w-4 h-4 text-therapy-ink shrink-0" aria-hidden="true" />
              <span>תחומי עניין ונושאים בטוחים</span>
            </h2>
            <p className="text-[15px] leading-relaxed text-ink whitespace-pre-line max-w-[68ch]">
              {patient.interestsAndSafeTopics || 'לא הוזנו תחומי עניין'}
            </p>
          </div>

          <div className="space-y-2 pt-5 border-t border-line">
            <h2 className="text-sm font-semibold text-ink-secondary flex items-center gap-2">
              <Target className="w-4 h-4 text-therapy-ink shrink-0" aria-hidden="true" />
              <span>מטרות טיפוליות ארוכות טווח</span>
            </h2>
            <p className="text-[15px] leading-relaxed text-ink whitespace-pre-line max-w-[68ch]">
              {patient.longTermGoals || 'לא הוזנו מטרות טיפוליות'}
            </p>
          </div>
        </Card>

        <div className="lg:col-span-4 space-y-5">
          {/* Confidential Card */}
          <div className="rounded-xl bg-status-warning-bg/75 border border-status-warning-border p-5 space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h2 className="text-sm font-semibold text-status-warning-ink flex items-center gap-1.5">
                <Shield className="w-4 h-4 shrink-0" aria-hidden="true" />
                <span>פרטים אישיים</span>
              </h2>
              <Badge variant="warning">חסוי — למטפל בלבד</Badge>
            </div>
            <p className="text-sm leading-relaxed text-status-warning-ink whitespace-pre-line">
              {patient.personalDetails || 'לא הוזנו פרטים אישיים'}
            </p>
          </div>

          {/* Therapist Notes */}
          {patient.therapistNotes && (
            <Card padding="md" className="bg-surface-muted/60 space-y-2.5">
              <h2 className="text-sm font-semibold text-ink flex items-center gap-2">
                <FileText className="w-4 h-4 text-ink-secondary shrink-0" aria-hidden="true" />
                <span>הערות מטפל</span>
              </h2>
              <p className="text-sm leading-relaxed text-ink-secondary whitespace-pre-line">
                {patient.therapistNotes}
              </p>
            </Card>
          )}
        </div>
      </section>

      {/* Session history section */}
      <section className="space-y-4 pt-2">
        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
          <div className="flex items-center gap-2.5">
            <Clock className="w-5 h-5 text-therapy-ink" aria-hidden="true" />
            <h2 className="text-lg font-semibold text-ink">היסטוריית מפגשים</h2>
            <Badge variant="neutral" className="tabular-nums">
              {sortedSessions.length}
            </Badge>
          </div>

          <Button
            as={Link}
            to={`/history?patientId=${patient.id}`}
            variant="secondary"
            size="sm"
            icon={<History className="w-4 h-4" />}
          >
            לכל היסטוריית המפגשים
          </Button>
        </div>

        {sortedSessions.length === 0 ? (
          <EmptyState
            icon={<Clock className="w-5 h-5" />}
            title={`טרם התקיימו מפגשים עם ${patient.displayAlias}`}
            description="לאחר קיום מפגש חי, הוא יופיע כאן עם סיכום ותמלול מלא."
          />
        ) : (
          <div className="space-y-2.5">
            {sortedSessions.map((s) => {
              const sessionNumber = sessionNumberMap.get(s.id);
              const dateTime = formatSessionDateTimeHe(s.startedAt || s.endedAt);
              const durationLabel = formatDurationHe(resolveDurationSeconds(s));
              const titleText = sessionNumber
                ? `מפגש ${sessionNumber}`
                : dateTime?.dateLabel ?? 'מפגש';

              return (
                <Card key={s.id} padding="md" className="hover:border-line-strong transition-colors">
                  <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                    <div className="space-y-1 min-w-0">
                      <div className="flex flex-wrap items-center gap-2.5">
                        <span className="text-base font-semibold text-ink">{titleText}</span>

                        {s.status === 'ACTIVE' && (
                          <Badge variant="accent" dot pulse>
                            פעיל
                          </Badge>
                        )}

                        {s.status === 'CREATED' && (
                          <Badge variant="neutral">ממתין להתחלה</Badge>
                        )}
                      </div>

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
                      {s.status === 'ACTIVE' ? (
                        <Button
                          as={Link}
                          to={`/sessions/${s.id}/live`}
                          variant="primary"
                          size="sm"
                          icon={<PlayCircle className="w-4 h-4" />}
                        >
                          כניסה למפגש פעיל
                        </Button>
                      ) : s.status === 'CREATED' ? (
                        <Button
                          as={Link}
                          to={`/sessions/${s.id}/live`}
                          variant="secondary"
                          size="sm"
                          icon={<PlayCircle className="w-4 h-4" />}
                        >
                          פתיחת מפגש
                        </Button>
                      ) : (
                        <Button
                          as={Link}
                          to={`/history?patientId=${patient.id}&sessionId=${s.id}`}
                          variant="secondary"
                          size="sm"
                          icon={<Eye className="w-4 h-4" />}
                        >
                          צפייה במפגש
                        </Button>
                      )}
                    </div>
                  </div>
                </Card>
              );
            })}
          </div>
        )}
      </section>

      <PatientFormModal
        isOpen={isEditOpen}
        onClose={() => setIsEditOpen(false)}
        onSubmit={handleUpdatePatient}
        patient={patient}
      />
    </div>
  );
}

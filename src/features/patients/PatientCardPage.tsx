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
  RefreshCw,
  CheckCircle2,
  X,
  AlertCircle,
  History,
  Eye,
} from 'lucide-react';
import { Button } from '@/components/ui/Button';
import { Card } from '@/components/ui/Card';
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
      <div
        dir="rtl"
        className="w-full max-w-5xl mx-auto flex flex-col items-center justify-center py-24 bg-white rounded-2xl border border-gray-200 shadow-sm"
      >
        <RefreshCw className="w-9 h-9 text-therapy-medium animate-spin mb-4" />
        <p className="text-base font-medium text-gray-600">טוען את תיק המטופל...</p>
      </div>
    );
  }

  if (!patient || error) {
    return (
      <div dir="rtl" className="w-full max-w-3xl mx-auto space-y-6">
        <Card padding="lg" className="text-center space-y-4 py-14">
          <div className="mx-auto w-14 h-14 rounded-full bg-red-50 text-red-600 flex items-center justify-center">
            <AlertCircle className="w-7 h-7" />
          </div>
          <h1 className="text-xl font-bold text-gray-900">
            {error ?? 'מטופל לא נמצא'}
          </h1>
          <p className="text-base text-gray-500">
            בדוק שהקישור תקין או חזור לרשימת המטופלים.
          </p>
          <div className="pt-2">
            <Button
              as={Link}
              to="/patients"
              variant="primary"
              size="lg"
              icon={<ArrowRight className="w-5 h-5" />}
            >
              חזרה לרשימת המטופלים
            </Button>
          </div>
        </Card>
      </div>
    );
  }

  return (
    <div dir="rtl" className="w-full max-w-5xl mx-auto space-y-6 pb-12">
      {toastMessage && (
        <div className="fixed bottom-6 left-6 z-50 flex items-center gap-3 bg-emerald-600 text-white px-5 py-3.5 rounded-xl shadow-lg">
          <CheckCircle2 className="w-5 h-5 shrink-0" />
          <span className="text-base font-medium">{toastMessage}</span>
          <button
            type="button"
            onClick={() => setToastMessage(null)}
            className="mr-2 text-emerald-200 hover:text-white"
            aria-label="סגור הודעה"
          >
            <X className="w-4 h-4" />
          </button>
        </div>
      )}

      {/* Back navigation */}
      <div>
        <Button
          as={Link}
          to="/patients"
          variant="ghost"
          size="md"
          icon={<ArrowRight className="w-5 h-5" />}
          className="text-base text-gray-700 hover:text-gray-900"
        >
          חזרה לרשימת המטופלים
        </Button>
      </div>

      {/* Hero card */}
      <Card padding="lg" className="border-gray-200">
        <div className="flex flex-col md:flex-row md:items-center md:justify-between gap-6">
          <div className="flex items-center gap-5">
            <div className="w-16 h-16 rounded-full bg-gradient-to-br from-therapy-soft to-purple-100 text-therapy-strong font-bold text-2xl flex items-center justify-center border border-purple-200 shrink-0">
              {patient.displayAlias.slice(0, 1)}
            </div>
            <div className="flex flex-wrap items-center gap-3">
              <h1 className="text-3xl font-bold text-gray-900">{patient.displayAlias}</h1>
              <span className="inline-flex items-center px-3.5 py-1 rounded-full text-base font-semibold bg-purple-50 text-purple-700 border border-purple-200">
                גיל {patient.age}
              </span>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-3">
            <Button
              as={Link}
              to={`/sessions/new?patientId=${patient.id}`}
              variant="primary"
              size="lg"
              icon={<PlayCircle className="w-5 h-5" />}
            >
              התחל מפגש
            </Button>
            <Button
              variant="secondary"
              size="lg"
              icon={<Edit3 className="w-5 h-5" />}
              onClick={() => setIsEditOpen(true)}
            >
              עריכת פרטים
            </Button>
          </div>
        </div>
      </Card>

      {/* Patient details grid */}
      <section className="space-y-4">
        <h2 className="text-xl font-bold text-gray-900">פרטי תיק המטופל</h2>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
          {/* Personal details (confidential) */}
          <Card padding="lg" className="space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-2 text-sm font-semibold text-gray-600">
                <Shield className="w-4 h-4 text-amber-600 shrink-0" />
                <span>פרטים אישיים</span>
              </div>
              <span className="px-2.5 py-0.5 rounded-full text-xs font-medium text-amber-700 bg-amber-50 border border-amber-200">
                חסוי — למטפל בלבד
              </span>
            </div>
            <p className="text-base leading-relaxed text-gray-800 whitespace-pre-line">
              {patient.personalDetails || 'לא הוזנו פרטים אישיים'}
            </p>
          </Card>

          {/* Emotional background */}
          <Card padding="lg" className="space-y-3">
            <div className="flex items-center gap-2 text-sm font-semibold text-gray-600">
              <Heart className="w-4 h-4 text-rose-500 shrink-0" />
              <span>רקע רגשי</span>
            </div>
            <p className="text-base leading-relaxed text-gray-800 whitespace-pre-line">
              {patient.emotionalBackground || 'לא הוזן רקע רגשי'}
            </p>
          </Card>

          {/* Interests & safe topics */}
          <Card padding="lg" className="space-y-3">
            <div className="flex items-center gap-2 text-sm font-semibold text-gray-600">
              <Sparkles className="w-4 h-4 text-therapy-medium shrink-0" />
              <span>תחומי עניין ונושאים בטוחים</span>
            </div>
            <p className="text-base leading-relaxed text-gray-800 whitespace-pre-line">
              {patient.interestsAndSafeTopics || 'לא הוזנו תחומי עניין'}
            </p>
          </Card>

          {/* Long-term goals */}
          <Card padding="lg" className="space-y-3">
            <div className="flex items-center gap-2 text-sm font-semibold text-gray-600">
              <Target className="w-4 h-4 text-therapy-medium shrink-0" />
              <span>מטרות טיפוליות ארוכות טווח</span>
            </div>
            <p className="text-base leading-relaxed text-gray-800 whitespace-pre-line">
              {patient.longTermGoals || 'לא הוזנו מטרות טיפוליות'}
            </p>
          </Card>

          {/* Therapist notes (optional) */}
          {patient.therapistNotes && (
            <Card padding="lg" className="space-y-3 bg-amber-50/50 border-amber-200 md:col-span-2">
              <div className="flex items-center gap-2 text-sm font-semibold text-amber-800">
                <FileText className="w-4 h-4 shrink-0" />
                <span>הערות מטפל</span>
              </div>
              <p className="text-base leading-relaxed text-gray-800 whitespace-pre-line">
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
            <Clock className="w-6 h-6 text-therapy-medium" />
            <h2 className="text-xl font-bold text-gray-900">היסטוריית מפגשים</h2>
            <span className="px-2.5 py-0.5 rounded-full text-sm font-semibold bg-gray-100 text-gray-700">
              {sortedSessions.length}
            </span>
          </div>

          <Button
            as={Link}
            to={`/history?patientId=${patient.id}`}
            variant="secondary"
            size="md"
            icon={<History className="w-4 h-4" />}
          >
            לכל היסטוריית המפגשים
          </Button>
        </div>

        {sortedSessions.length === 0 ? (
          <Card padding="lg" className="text-center py-12 border-dashed border-gray-300">
            <p className="text-base text-gray-500">
              טרם התקיימו מפגשים עם {patient.displayAlias}
            </p>
          </Card>
        ) : (
          <div className="space-y-3">
            {sortedSessions.map((s) => {
              const sessionNumber = sessionNumberMap.get(s.id);
              const dateTime = formatSessionDateTimeHe(s.startedAt || s.endedAt);
              const durationLabel = formatDurationHe(resolveDurationSeconds(s));
              const titleText = sessionNumber
                ? `מפגש ${sessionNumber}`
                : dateTime?.dateLabel ?? 'מפגש';

              return (
                <Card key={s.id} padding="lg" className="hover:border-therapy-soft transition-colors">
                  <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                    <div className="space-y-1.5 min-w-0">
                      <div className="flex flex-wrap items-center gap-3">
                        <span className="text-lg font-bold text-gray-900">{titleText}</span>

                        {s.status === 'ACTIVE' && (
                          <span className="inline-flex items-center gap-1.5 px-3 py-0.5 rounded-full text-sm font-semibold bg-purple-50 text-purple-700 border border-purple-200">
                            <span className="w-2 h-2 rounded-full bg-therapy-medium animate-pulse-soft" />
                            פעיל
                          </span>
                        )}

                        {s.status === 'CREATED' && (
                          <span className="px-3 py-0.5 rounded-full text-sm font-medium bg-gray-100 text-gray-600 border border-gray-200">
                            ממתין להתחלה
                          </span>
                        )}
                      </div>

                      <div className="flex flex-wrap items-center gap-x-2.5 gap-y-1 text-sm text-gray-600">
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

                    <div className="shrink-0">
                      {s.status === 'ACTIVE' ? (
                        <Button
                          as={Link}
                          to={`/sessions/${s.id}/live`}
                          variant="primary"
                          size="md"
                          icon={<PlayCircle className="w-4 h-4" />}
                        >
                          כניסה למפגש פעיל
                        </Button>
                      ) : s.status === 'CREATED' ? (
                        <Button
                          as={Link}
                          to={`/sessions/${s.id}/live`}
                          variant="secondary"
                          size="md"
                          icon={<PlayCircle className="w-4 h-4" />}
                        >
                          פתיחת מפגש
                        </Button>
                      ) : (
                        <Button
                          as={Link}
                          to={`/history?patientId=${patient.id}&sessionId=${s.id}`}
                          variant="secondary"
                          size="md"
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

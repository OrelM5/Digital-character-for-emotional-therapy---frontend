import { useState, useEffect, useCallback } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  Users,
  UserPlus,
  Search,
  PlayCircle,
  Clock,
  FolderOpen,
  X,
  Calendar,
  Target,
} from 'lucide-react';
import { Button } from '@/components/ui/Button';
import { Card } from '@/components/ui/Card';
import { Input } from '@/components/ui/Input';
import { Badge } from '@/components/ui/Badge';
import { Alert } from '@/components/ui/Alert';
import { EmptyState } from '@/components/ui/EmptyState';
import { Toast } from '@/components/ui/Toast';
import { PageHeader } from '@/components/ui/PageHeader';
import { LoadingState } from '@/components/ui/LoadingState';
import { PatientFormModal } from '../components/PatientFormModal';
import {
  getPatientsWithMeta,
  createPatient,
  type PatientWithMeta,
} from '../api/patientsApi';
import { formatSessionDateTimeHe } from '@/features/history/utils/formatSessionTime';
import type { CreatePatientRequest } from '@/types/patient.types';

export interface PatientsPageProps {
  onStartSession?: (patientId: string) => void;
  onViewHistory?: (patientId: string) => void;
}

export function PatientsPage({ onStartSession, onViewHistory }: PatientsPageProps) {
  const navigate = useNavigate();

  const [patients, setPatients] = useState<PatientWithMeta[]>([]);
  const [search, setSearch] = useState('');
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const [isModalOpen, setIsModalOpen] = useState(false);
  const [toastMessage, setToastMessage] = useState<string | null>(null);

  const fetchPatientsList = useCallback(async (searchTerm?: string) => {
    setLoading(true);
    setError(null);
    try {
      const data = await getPatientsWithMeta(searchTerm);
      setPatients(data);
    } catch {
      setError('לא ניתן לטעון את רשימת המטופלים כעת. אנא נסה שוב מאוחר יותר.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    const timer = setTimeout(() => {
      void fetchPatientsList(search);
    }, 200);
    return () => clearTimeout(timer);
  }, [search, fetchPatientsList]);

  const handleStartSession = (patientId: string) => {
    if (onStartSession) {
      onStartSession(patientId);
    } else {
      navigate(`/sessions/new?patientId=${patientId}`);
    }
  };

  const handleViewHistory = (patientId: string) => {
    if (onViewHistory) {
      onViewHistory(patientId);
    } else {
      navigate(`/history?patientId=${patientId}`);
    }
  };

  const handleOpenCreateModal = () => {
    setIsModalOpen(true);
  };

  const handleCloseModal = () => {
    setIsModalOpen(false);
  };

  const handleSavePatient = async (formData: CreatePatientRequest) => {
    const created = await createPatient(formData);
    setPatients((prev) => [{ patient: created, lastSessionDate: null }, ...prev]);
    showToast(`המטופל/ת ${created.displayAlias} נוסף/ה בהצלחה למערכת`);
  };

  const showToast = (msg: string) => {
    setToastMessage(msg);
    setTimeout(() => {
      setToastMessage((current) => (current === msg ? null : current));
    }, 4000);
  };

  return (
    <div dir="rtl" className="w-full max-w-6xl mx-auto space-y-6 pb-8">
      <Toast message={toastMessage} onClose={() => setToastMessage(null)} />

      {/* Header */}
      <PageHeader
        title="ניהול מטופלים"
        description="בחר מטופל להתחלת מפגש או לפתיחת התיק האישי"
        action={
          <Button
            variant="primary"
            size="lg"
            icon={<UserPlus className="w-[18px] h-[18px]" />}
            onClick={handleOpenCreateModal}
          >
            הוספת מטופל חדש
          </Button>
        }
      />

      {/* Search bar */}
      <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-3">
        <div className="flex-1">
          <Input
            aria-label="חיפוש מטופל לפי שם"
            placeholder="חיפוש מטופל לפי שם..."
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            icon={<Search className="w-[18px] h-[18px]" />}
            className="py-2.5 text-[15px] rounded-xl"
            endAdornment={
              search ? (
                <button
                  type="button"
                  onClick={() => setSearch('')}
                  className="inline-flex items-center justify-center w-8 h-8 text-ink-muted hover:text-ink rounded-lg transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-therapy-medium"
                  title="נקה חיפוש"
                  aria-label="נקה חיפוש"
                >
                  <X className="w-4 h-4" />
                </button>
              ) : undefined
            }
          />
        </div>

        <div className="text-sm text-ink-muted self-start sm:self-center whitespace-nowrap tabular-nums">
          סה״כ <span className="font-semibold text-ink">{patients.length}</span> מטופלים
        </div>
      </div>

      {/* Content */}
      {loading ? (
        <LoadingState variant="cards" label="טוען את רשימת המטופלים..." />
      ) : error ? (
        <Alert
          variant="error"
          action={
            <Button
              size="sm"
              variant="secondary"
              onClick={() => void fetchPatientsList(search)}
            >
              נסה שוב
            </Button>
          }
        >
          {error}
        </Alert>
      ) : patients.length === 0 ? (
        <EmptyState
          icon={<Users className="w-6 h-6" />}
          title={search ? 'לא נמצאו תוצאות' : 'טרם נוספו מטופלים'}
          description={
            search
              ? `לא נמצאו מטופלים התואמים לחיפוש "${search}".`
              : 'הוסף את המטופל הראשון כדי לפתוח תיק ולהתחיל מפגש.'
          }
          action={
            search ? (
              <Button variant="secondary" size="md" onClick={() => setSearch('')}>
                איפוס חיפוש
              </Button>
            ) : (
              <Button
                variant="primary"
                size="md"
                icon={<UserPlus className="w-4 h-4" />}
                onClick={handleOpenCreateModal}
              >
                הוספת מטופל חדש
              </Button>
            )
          }
        />
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
          {patients.map(({ patient, lastSessionDate }) => {
            const lastSession = formatSessionDateTimeHe(lastSessionDate);

            return (
              <Card
                key={patient.id}
                padding="lg"
                className="flex flex-col justify-between gap-5 hover:border-line-strong transition-colors"
              >
                {/* Identity + calm metadata */}
                <div className="space-y-3.5">
                  <div className="flex items-center justify-between gap-3">
                    <div className="flex items-center gap-3.5 min-w-0">
                      <div className="w-11 h-11 rounded-full bg-therapy-soft text-therapy-ink font-semibold text-base flex items-center justify-center border border-therapy-border shrink-0">
                        {patient.displayAlias.slice(0, 1)}
                      </div>
                      <div className="min-w-0">
                        <h2 className="text-lg font-semibold text-ink truncate">
                          {patient.displayAlias}
                        </h2>
                        <div className="flex items-center gap-1.5 text-xs text-ink-muted mt-0.5 tabular-nums">
                          <Calendar className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                          <span>
                            {lastSession
                              ? `מפגש אחרון: ${lastSession.dateLabel}`
                              : 'טרם התקיים מפגש'}
                          </span>
                        </div>
                      </div>
                    </div>

                    <Badge variant="neutral" className="tabular-nums shrink-0">
                      גיל {patient.age}
                    </Badge>
                  </div>

                  {patient.longTermGoals?.trim() && (
                    <div className="flex items-start gap-2 min-w-0 text-sm text-ink-secondary">
                      <Target className="w-4 h-4 text-therapy-ink shrink-0 mt-0.5" aria-hidden="true" />
                      <p className="line-clamp-2 leading-relaxed">
                        {patient.longTermGoals}
                      </p>
                    </div>
                  )}
                </div>

                {/* Streamlined Actions */}
                <div className="grid grid-cols-2 sm:flex sm:items-center gap-2 pt-4 border-t border-line">
                  <Button
                    variant="primary"
                    size="md"
                    className="col-span-2 sm:flex-1 sm:min-w-[130px]"
                    icon={<PlayCircle className="w-4 h-4" />}
                    onClick={() => handleStartSession(patient.id)}
                  >
                    התחל מפגש
                  </Button>

                  <Button
                    variant="secondary"
                    size="md"
                    icon={<FolderOpen className="w-4 h-4" />}
                    onClick={() => navigate(`/patients/${patient.id}`)}
                  >
                    תיק
                  </Button>

                  <Button
                    variant="ghost"
                    size="md"
                    icon={<Clock className="w-4 h-4" />}
                    onClick={() => handleViewHistory(patient.id)}
                  >
                    היסטוריה
                  </Button>
                </div>
              </Card>
            );
          })}
        </div>
      )}

      <PatientFormModal
        isOpen={isModalOpen}
        onClose={handleCloseModal}
        onSubmit={handleSavePatient}
      />
    </div>
  );
}

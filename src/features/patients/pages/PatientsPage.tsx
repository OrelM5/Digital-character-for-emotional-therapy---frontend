import { useState, useEffect, useCallback } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  Users,
  UserPlus,
  Search,
  PlayCircle,
  Clock,
  FolderOpen,
  AlertCircle,
  RefreshCw,
  CheckCircle2,
  X,
  Calendar,
  Target,
} from 'lucide-react';
import { Button } from '@/components/ui/Button';
import { Card } from '@/components/ui/Card';
import { Input } from '@/components/ui/Input';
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
    <div dir="rtl" className="w-full max-w-6xl mx-auto space-y-8">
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

      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-5 pb-5 border-b border-gray-200">
        <div>
          <div className="flex items-center gap-3">
            <div className="p-2.5 bg-therapy-soft rounded-xl text-therapy-medium">
              <Users className="w-7 h-7" />
            </div>
            <h1 className="text-3xl font-bold text-gray-900">ניהול מטופלים</h1>
          </div>
          <p className="mt-2 text-base text-gray-500">
            בחר מטופל להתחלת מפגש או לפתיחת התיק האישי
          </p>
        </div>

        <Button
          variant="primary"
          size="lg"
          icon={<UserPlus className="w-5 h-5" />}
          onClick={handleOpenCreateModal}
        >
          הוספת מטופל חדש
        </Button>
      </div>

      {/* Search bar */}
      <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-4">
        <div className="relative flex-1">
          <Input
            placeholder="חיפוש מטופל לפי שם..."
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            icon={<Search className="w-5 h-5 text-gray-400" />}
            className="py-3 pr-10 pl-10 text-base rounded-xl"
          />
          {search && (
            <button
              type="button"
              onClick={() => setSearch('')}
              className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-400 hover:text-gray-600 p-1.5 rounded-lg"
              title="נקה חיפוש"
              aria-label="נקה חיפוש"
            >
              <X className="w-4 h-4" />
            </button>
          )}
        </div>

        <div className="text-sm text-gray-600 self-center whitespace-nowrap">
          סה״כ: <span className="font-bold text-gray-900">{patients.length}</span> מטופלים
        </div>
      </div>

      {/* Content */}
      {loading ? (
        <div className="flex flex-col items-center justify-center py-24 bg-white rounded-2xl border border-gray-200 shadow-sm">
          <RefreshCw className="w-9 h-9 text-therapy-medium animate-spin mb-4" />
          <p className="text-base font-medium text-gray-600">טוען את רשימת המטופלים...</p>
        </div>
      ) : error ? (
        <div className="p-6 bg-red-50 border border-red-200 rounded-2xl flex flex-col sm:flex-row sm:items-center justify-between gap-4 text-red-700">
          <div className="flex items-center gap-3">
            <AlertCircle className="w-6 h-6 shrink-0" />
            <span className="text-base font-medium">{error}</span>
          </div>
          <Button
            size="md"
            variant="secondary"
            onClick={() => void fetchPatientsList(search)}
          >
            נסה שוב
          </Button>
        </div>
      ) : patients.length === 0 ? (
        <div className="text-center py-20 bg-white rounded-2xl border border-dashed border-gray-300 p-8 space-y-5">
          <div className="mx-auto w-16 h-16 rounded-full bg-gray-100 flex items-center justify-center text-gray-400">
            <Users className="w-8 h-8" />
          </div>
          <div>
            <h3 className="text-xl font-semibold text-gray-900">
              {search ? 'לא נמצאו תוצאות' : 'טרם נוספו מטופלים'}
            </h3>
            <p className="text-base text-gray-500 mt-2">
              {search
                ? `לא נמצאו מטופלים התואמים לחיפוש "${search}".`
                : 'לחץ על "הוספת מטופל חדש" כדי להתחיל.'}
            </p>
          </div>
          <div>
            {search ? (
              <Button variant="secondary" size="md" onClick={() => setSearch('')}>
                איפוס חיפוש
              </Button>
            ) : (
              <Button
                variant="primary"
                size="md"
                icon={<UserPlus className="w-5 h-5" />}
                onClick={handleOpenCreateModal}
              >
                הוספת מטופל חדש
              </Button>
            )}
          </div>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
          {patients.map(({ patient, lastSessionDate }) => {
            const lastSession = formatSessionDateTimeHe(lastSessionDate);

            return (
              <Card
                key={patient.id}
                padding="lg"
                className="flex flex-col justify-between gap-5 hover:shadow-md transition-shadow border-gray-200 hover:border-therapy-soft"
              >
                {/* Identity + minimal calm metadata */}
                <div className="space-y-4">
                  <div className="flex items-center gap-4">
                    <div className="w-14 h-14 rounded-full bg-gradient-to-br from-therapy-soft to-purple-100 text-therapy-strong font-bold text-xl flex items-center justify-center border border-purple-200 shrink-0">
                      {patient.displayAlias.slice(0, 1)}
                    </div>
                    <div className="flex flex-wrap items-center gap-3 min-w-0">
                      <h2 className="text-xl font-bold text-gray-900 truncate">
                        {patient.displayAlias}
                      </h2>
                      <span className="inline-flex items-center px-3 py-1 rounded-full text-sm font-semibold bg-purple-50 text-purple-700 border border-purple-200 whitespace-nowrap">
                        גיל {patient.age}
                      </span>
                    </div>
                  </div>

                  <div className="space-y-1.5 text-sm text-gray-600 pr-1">
                    <div className="flex items-center gap-2">
                      <Calendar className="w-4 h-4 text-gray-400 shrink-0" />
                      <span>
                        {lastSession
                          ? `מפגש אחרון: ${lastSession.dateLabel}`
                          : 'טרם התקיים מפגש'}
                      </span>
                    </div>

                    {patient.longTermGoals?.trim() && (
                      <div className="flex items-center gap-2 min-w-0">
                        <Target className="w-4 h-4 text-therapy-medium shrink-0" />
                        <p className="line-clamp-1">
                          <span className="font-medium text-gray-700">מטרה: </span>
                          {patient.longTermGoals}
                        </p>
                      </div>
                    )}
                  </div>
                </div>

                {/* Actions */}
                <div className="space-y-3 pt-4 border-t border-gray-100">
                  <Button
                    variant="primary"
                    size="lg"
                    fullWidth
                    icon={<PlayCircle className="w-5 h-5" />}
                    onClick={() => handleStartSession(patient.id)}
                  >
                    התחל מפגש
                  </Button>

                  <div className="grid grid-cols-2 gap-3">
                    <Button
                      variant="secondary"
                      size="md"
                      className="py-2.5 text-sm font-medium"
                      icon={<FolderOpen className="w-4 h-4" />}
                      onClick={() => navigate(`/patients/${patient.id}`)}
                    >
                      תיק מטופל
                    </Button>

                    <Button
                      variant="secondary"
                      size="md"
                      className="py-2.5 text-sm font-medium"
                      icon={<Clock className="w-4 h-4" />}
                      onClick={() => handleViewHistory(patient.id)}
                    >
                      היסטוריית מפגשים
                    </Button>
                  </div>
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

import { useState, useEffect, type FormEvent } from 'react';
import { X, UserPlus, UserCheck, Shield, AlertCircle } from 'lucide-react';
import { Button } from '@/components/ui/Button';
import { Input } from '@/components/ui/Input';
import type { Patient, CreatePatientRequest } from '@/types/patient.types';

export interface PatientFormModalProps {
  isOpen: boolean;
  onClose: () => void;
  onSubmit: (data: CreatePatientRequest) => Promise<void> | void;
  patient?: Patient | null;
  loading?: boolean;
}

export function PatientFormModal({
  isOpen,
  onClose,
  onSubmit,
  patient,
  loading = false,
}: PatientFormModalProps) {
  const isEditMode = Boolean(patient);

  const [displayAlias, setDisplayAlias] = useState('');
  const [personalDetails, setPersonalDetails] = useState('');
  const [age, setAge] = useState<number | ''>('');
  const [emotionalBackground, setEmotionalBackground] = useState('');
  const [interestsAndSafeTopics, setInterestsAndSafeTopics] = useState('');
  const [longTermGoals, setLongTermGoals] = useState('');
  const [therapistNotes, setTherapistNotes] = useState('');
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [submitError, setSubmitError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  useEffect(() => {
    if (patient) {
      setDisplayAlias(patient.displayAlias);
      setPersonalDetails(patient.personalDetails);
      setAge(patient.age);
      setEmotionalBackground(patient.emotionalBackground);
      setInterestsAndSafeTopics(patient.interestsAndSafeTopics);
      setLongTermGoals(patient.longTermGoals);
      setTherapistNotes(patient.therapistNotes || '');
    } else {
      setDisplayAlias('');
      setPersonalDetails('');
      setAge('');
      setEmotionalBackground('');
      setInterestsAndSafeTopics('');
      setLongTermGoals('');
      setTherapistNotes('');
    }
    setErrors({});
    setSubmitError(null);
  }, [patient, isOpen]);

  useEffect(() => {
    const handleKeyDown = (e: globalThis.KeyboardEvent) => {
      if (e.key === 'Escape' && isOpen) {
        onClose();
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [isOpen, onClose]);

  if (!isOpen) return null;

  const validate = (): boolean => {
    const newErrors: Record<string, string> = {};

    if (!displayAlias.trim()) {
      newErrors.displayAlias = 'נא להזין שם תצוגה / כינוי לשיחה';
    }
    if (!personalDetails.trim()) {
      newErrors.personalDetails = 'נא להזין פרטים מזהים ורקע אישי';
    }
    if (age === '' || isNaN(Number(age)) || Number(age) < 3 || Number(age) > 18) {
      newErrors.age = 'נא להזין גיל תקין בין 3 ל-18';
    }
    if (!emotionalBackground.trim() || emotionalBackground.trim().length < 5) {
      newErrors.emotionalBackground = 'נא למלא רקע רגשי (לפחות 5 תווים)';
    }
    if (!interestsAndSafeTopics.trim()) {
      newErrors.interestsAndSafeTopics = 'נא להזין תחומי עניין ונושאים בטוחים';
    }
    if (!longTermGoals.trim()) {
      newErrors.longTermGoals = 'נא להגדיר מטרות טיפוליות ארוכות טווח';
    }

    setErrors(newErrors);
    return Object.keys(newErrors).length === 0;
  };

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    if (!validate()) return;

    const data: CreatePatientRequest = {
      displayAlias: displayAlias.trim(),
      personalDetails: personalDetails.trim(),
      age: Number(age),
      emotionalBackground: emotionalBackground.trim(),
      interestsAndSafeTopics: interestsAndSafeTopics.trim(),
      longTermGoals: longTermGoals.trim(),
      therapistNotes: therapistNotes.trim(),
      preferredCharacterIds: patient?.preferredCharacterIds ?? [],
    };

    try {
      setSubmitting(true);
      setSubmitError(null);
      await onSubmit(data);
      onClose();
    } catch {
      setSubmitError('אירעה שגיאה בשמירת פרטי המטופל. אנא נסה שוב.');
    } finally {
      setSubmitting(false);
    }
  };

  const isProcessing = loading || submitting;

  return (
    <div
      dir="rtl"
      className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/50 backdrop-blur-xs transition-opacity"
      onClick={onClose}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="patient-form-modal-title"
        className="relative w-full max-w-2xl bg-white rounded-2xl shadow-2xl border border-gray-100 flex flex-col max-h-[92vh] overflow-hidden text-right"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center justify-between px-6 py-5 border-b border-gray-100 bg-gray-50/70">
          <div className="flex items-center gap-3">
            <div className="w-11 h-11 rounded-xl bg-therapy-soft text-therapy-medium flex items-center justify-center font-bold">
              {isEditMode ? (
                <UserCheck className="w-6 h-6 text-therapy-medium" />
              ) : (
                <UserPlus className="w-6 h-6 text-therapy-medium" />
              )}
            </div>
            <div>
              <h2 id="patient-form-modal-title" className="text-xl font-bold text-gray-900">
                {isEditMode ? 'עריכת פרטי מטופל' : 'הוספת מטופל חדש'}
              </h2>
              <p className="text-sm text-gray-500 mt-0.5">
                פרטי הילד/ה והרקע הרגשי לניהול התהליך הטיפולי
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="inline-flex items-center justify-center w-10 h-10 rounded-xl border border-gray-200 bg-white text-gray-600 hover:text-gray-900 hover:bg-gray-100 transition-colors shrink-0"
            title="סגור"
            aria-label="סגור"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="flex-1 overflow-y-auto p-6 space-y-6">
          {submitError && (
            <div className="bg-red-50 border border-red-200 rounded-xl p-3.5 flex items-center gap-2.5 text-sm text-red-700">
              <AlertCircle className="w-5 h-5 shrink-0" />
              <span>{submitError}</span>
            </div>
          )}

          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            <div className="md:col-span-2">
              <Input
                label="כינוי / שם פרטי לתצוגה"
                placeholder="לדוגמה: דניאל"
                value={displayAlias}
                onChange={(e) => setDisplayAlias(e.target.value)}
                error={errors.displayAlias}
              />
            </div>
            <div className="md:col-span-1">
              <Input
                label="גיל (3-18)"
                type="number"
                min={3}
                max={18}
                placeholder="8"
                value={age === '' ? '' : age}
                onChange={(e) =>
                  setAge(e.target.value === '' ? '' : Number(e.target.value))
                }
                error={errors.age}
              />
            </div>
          </div>

          <div>
            <div className="flex items-center gap-1.5 mb-1.5">
              <Shield className="w-4 h-4 text-amber-600" />
              <span className="text-sm text-amber-700 font-medium">
                שדה חסוי — נשמר למטפל בלבד ואינו נשלח למערכת השיחה
              </span>
            </div>
            <Input
              label="פרטים אישיים מלאים (שם מלא ורקע משפחתי)"
              placeholder="שם מלא, כיתה ורקע משפחתי רלוונטי..."
              value={personalDetails}
              onChange={(e) => setPersonalDetails(e.target.value)}
              error={errors.personalDetails}
            />
          </div>

          <Input
            as="textarea"
            label="תחומי עניין ונושאים בטוחים"
            placeholder="תחביבים, משחקים או נושאי שיחה שנעימים לילד/ה..."
            value={interestsAndSafeTopics}
            onChange={(e) => setInterestsAndSafeTopics(e.target.value)}
            error={errors.interestsAndSafeTopics}
            rows={2}
          />

          <Input
            as="textarea"
            label="רקע רגשי וקשיים עיקריים"
            placeholder="תיאור הרקע הרגשי, קשיים עיקריים וטריגרים רלוונטיים..."
            value={emotionalBackground}
            onChange={(e) => setEmotionalBackground(e.target.value)}
            error={errors.emotionalBackground}
            rows={3}
          />

          <Input
            as="textarea"
            label="מטרות טיפוליות ארוכות טווח"
            placeholder="יעדים מרכזיים בתהליך הטיפולי..."
            value={longTermGoals}
            onChange={(e) => setLongTermGoals(e.target.value)}
            error={errors.longTermGoals}
            rows={3}
          />

          <Input
            as="textarea"
            label="הערות מטפל (אופציונלי)"
            placeholder="רשמים ממפגשים, תובנות, נקודות לחיזוק..."
            value={therapistNotes}
            onChange={(e) => setTherapistNotes(e.target.value)}
            rows={2}
          />

          <div className="flex items-center justify-end gap-3 pt-5 border-t border-gray-100">
            <Button
              type="button"
              variant="secondary"
              size="lg"
              onClick={onClose}
              disabled={isProcessing}
            >
              ביטול
            </Button>
            <Button
              type="submit"
              variant="primary"
              size="lg"
              loading={isProcessing}
              icon={
                isEditMode ? (
                  <UserCheck className="w-5 h-5" />
                ) : (
                  <UserPlus className="w-5 h-5" />
                )
              }
            >
              {isEditMode ? 'שמירת שינויים' : 'הוספת מטופל'}
            </Button>
          </div>
        </form>
      </div>
    </div>
  );
}

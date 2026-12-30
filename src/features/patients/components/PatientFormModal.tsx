import { useState, useEffect, type FormEvent } from 'react';
import { UserPlus, UserCheck, Shield } from 'lucide-react';
import { Button } from '@/components/ui/Button';
import { Input } from '@/components/ui/Input';
import { Modal } from '@/components/ui/Modal';
import { Badge } from '@/components/ui/Badge';
import { Alert } from '@/components/ui/Alert';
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
    <Modal
      isOpen={isOpen}
      onClose={onClose}
      size="lg"
      title={isEditMode ? 'עריכת פרטי מטופל' : 'הוספת מטופל חדש'}
      subtitle="פרטי הילד/ה והרקע הרגשי לניהול התהליך הטיפולי"
      icon={isEditMode ? <UserCheck className="w-5 h-5" /> : <UserPlus className="w-5 h-5" />}
      closeLabel="סגור"
      footer={
        <>
          <Button
            type="button"
            variant="secondary"
            size="md"
            onClick={onClose}
            disabled={isProcessing}
          >
            ביטול
          </Button>
          <Button
            type="submit"
            form="patient-form"
            variant="primary"
            size="md"
            loading={isProcessing}
            icon={
              isEditMode ? (
                <UserCheck className="w-4 h-4" />
              ) : (
                <UserPlus className="w-4 h-4" />
              )
            }
          >
            {isEditMode ? 'שמירת שינויים' : 'הוספת מטופל'}
          </Button>
        </>
      }
    >
      <form id="patient-form" onSubmit={handleSubmit} className="space-y-6">
        {submitError && <Alert variant="error">{submitError}</Alert>}

        {/* Group 1: Identity & Confidentiality */}
        <fieldset className="space-y-4">
          <legend className="text-sm font-semibold text-ink mb-3">
            פרטי זיהוי וחיסיון
          </legend>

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
                label="גיל (3–18)"
                type="number"
                min={3}
                max={18}
                placeholder="8"
                value={age === '' ? '' : age}
                onChange={(e) =>
                  setAge(e.target.value === '' ? '' : Number(e.target.value))
                }
                error={errors.age}
                className="tabular-nums"
              />
            </div>
          </div>

          <div className="rounded-xl bg-status-warning-bg/70 border border-status-warning-border p-4 space-y-3">
            <div className="flex flex-wrap items-center gap-2">
              <Badge variant="warning" icon={<Shield className="w-3.5 h-3.5" />}>
                חסוי — למטפל בלבד
              </Badge>
              <span className="text-xs text-status-warning-ink">
                שדה זה אינו נשלח למערכת השיחה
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
        </fieldset>

        {/* Group 2: Emotional Background & Safe Topics */}
        <fieldset className="space-y-4 pt-5 border-t border-line">
          <legend className="text-sm font-semibold text-ink mb-3">
            רקע רגשי ותחומי עניין
          </legend>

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
        </fieldset>

        {/* Group 3: Goals & Notes */}
        <fieldset className="space-y-4 pt-5 border-t border-line">
          <legend className="text-sm font-semibold text-ink mb-3">
            מטרות והערות
          </legend>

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
        </fieldset>
      </form>
    </Modal>
  );
}

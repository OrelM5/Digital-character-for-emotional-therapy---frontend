import { useState, useEffect, useRef } from 'react';
import { User, Save, AlertCircle, Loader2 } from 'lucide-react';
import { useAuthStore } from '@/core/store/useAuthStore';
import {
  getCurrentTherapist,
  updateCurrentTherapist,
} from '@/core/api/authApi';
import { Button } from '@/components/ui/Button';
import { Input } from '@/components/ui/Input';
import { Card } from '@/components/ui/Card';
import type { UpdateTherapistProfileRequest } from '@/types/patient.types';

export function TherapistProfilePage() {
  const therapist = useAuthStore((state) => state.therapist);
  const token = useAuthStore((state) => state.token);
  const setTherapist = useAuthStore((state) => state.setTherapist);
  const updateProfile = useAuthStore((state) => state.updateProfile);

  const [fullName, setFullName] = useState(therapist?.fullName ?? '');
  const [specialty, setSpecialty] = useState(therapist?.specialty ?? '');
  const [therapeuticPreferences, setTherapeuticPreferences] = useState(
    therapist?.therapeuticPreferences ?? '',
  );
  const [initialLoading, setInitialLoading] = useState(!therapist);
  const [loading, setLoading] = useState(false);
  const [saved, setSaved] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const savedTimeoutRef = useRef<number | null>(null);

  useEffect(() => {
    return () => {
      if (savedTimeoutRef.current !== null) {
        window.clearTimeout(savedTimeoutRef.current);
      }
    };
  }, []);

  useEffect(() => {
    let mounted = true;
    const hasCachedTherapist = Boolean(useAuthStore.getState().therapist);
    if (!hasCachedTherapist) {
      setInitialLoading(true);
    }

    getCurrentTherapist()
      .then((fresh) => {
        if (!mounted) return;
        const currentTherapist = useAuthStore.getState().therapist;
        const mergedTherapist = currentTherapist
          ? {
              ...currentTherapist,
              ...fresh,
              therapeuticPreferences:
                fresh.therapeuticPreferences ?? currentTherapist.therapeuticPreferences,
            }
          : fresh;

        setFullName(mergedTherapist.fullName ?? '');
        setSpecialty(mergedTherapist.specialty ?? '');
        setTherapeuticPreferences(mergedTherapist.therapeuticPreferences ?? '');
        setTherapist(mergedTherapist);
      })
      .catch(() => {
        // Keep existing cached profile if refresh fails
      })
      .finally(() => {
        if (mounted) {
          setInitialLoading(false);
        }
      });

    return () => {
      mounted = false;
    };
  }, [token, setTherapist]);

  async function handleSave() {
    const trimmedFullName = fullName.trim();
    if (!trimmedFullName) {
      setError('יש להזין שם מלא.');
      setSaved(false);
      return;
    }

    setLoading(true);
    setError(null);
    setSaved(false);

    const payload: UpdateTherapistProfileRequest = {
      fullName: trimmedFullName,
      specialty: specialty.trim() || undefined,
      therapeuticPreferences: therapeuticPreferences.trim() || undefined,
    };

    try {
      const updated = await updateCurrentTherapist(payload);
      const currentTherapist = useAuthStore.getState().therapist;
      if (currentTherapist) {
        setTherapist({
          ...currentTherapist,
          ...updated,
          therapeuticPreferences:
            updated.therapeuticPreferences ?? payload.therapeuticPreferences,
        });
      } else {
        updateProfile(payload);
      }

      setSaved(true);
      if (savedTimeoutRef.current !== null) {
        window.clearTimeout(savedTimeoutRef.current);
      }
      savedTimeoutRef.current = window.setTimeout(() => {
        setSaved(false);
        savedTimeoutRef.current = null;
      }, 3000);
    } catch {
      setError('אירעה שגיאה בשמירת הפרופיל. אנא נסה שוב.');
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="max-w-lg mx-auto">
      <div className="flex items-center gap-3 mb-6">
        <User className="w-6 h-6 text-therapy-medium" />
        <h1 className="text-2xl font-bold text-gray-900">הפרופיל שלי</h1>
      </div>

      <Card>
        {initialLoading && !therapist ? (
          <div className="py-10 flex items-center justify-center gap-2 text-sm text-gray-500">
            <Loader2 className="w-4 h-4 animate-spin text-therapy-medium" />
            <span>טוען פרטי פרופיל...</span>
          </div>
        ) : (
          <div className="space-y-4">
            {error && (
              <div
                role="alert"
                className="bg-red-50 border border-red-200 rounded-xl p-3 flex items-center gap-2 text-xs text-red-700"
              >
                <AlertCircle className="w-4 h-4 shrink-0" />
                <span>{error}</span>
              </div>
            )}

            <Input
              label="שם מלא *"
              value={fullName}
              onChange={(e) => setFullName(e.target.value)}
            />
            <Input
              label="אימייל"
              value={therapist?.email ?? ''}
              disabled
              dir="ltr"
            />
            {therapist?.licenseNumber && (
              <Input
                label="מספר רישיון"
                value={therapist.licenseNumber}
                disabled
                dir="ltr"
              />
            )}
            <Input
              label="תחומי התמחות ושיטות טיפול"
              value={specialty}
              onChange={(e) => setSpecialty(e.target.value)}
              placeholder="לדוגמה: חרדה, ADHD, וויסות רגשי, CBT"
            />
            <Input
              label="עקרונות והעדפות טיפוליות"
              as="textarea"
              value={therapeuticPreferences}
              onChange={(e) => setTherapeuticPreferences(e.target.value)}
              placeholder="עקרונות מנחים לאופן שבו הדמות תתקשר במפגשים..."
            />
            <Button
              onClick={handleSave}
              loading={loading}
              icon={<Save className="w-4 h-4" />}
            >
              {saved ? 'נשמר! ✓' : 'שמור שינויים'}
            </Button>
          </div>
        )}
      </Card>
    </div>
  );
}

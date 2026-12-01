import { useState, useEffect } from 'react';
import { User, Save, AlertCircle } from 'lucide-react';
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
  const { therapist, token, setAuth, updateProfile } = useAuthStore();

  const [fullName, setFullName] = useState(therapist?.fullName ?? '');
  const [specialty, setSpecialty] = useState(therapist?.specialty ?? '');
  const [therapeuticPreferences, setTherapeuticPreferences] = useState(
    therapist?.therapeuticPreferences ?? '',
  );
  const [loading, setLoading] = useState(false);
  const [saved, setSaved] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let mounted = true;
    getCurrentTherapist()
      .then((fresh) => {
        if (!mounted) return;
        setFullName(fresh.fullName ?? '');
        setSpecialty(fresh.specialty ?? '');
        setTherapeuticPreferences(
          fresh.therapeuticPreferences ?? therapist?.therapeuticPreferences ?? '',
        );
        if (token) {
          setAuth(token, therapist ? { ...therapist, ...fresh } : fresh);
        }
      })
      .catch(() => {
        // Keep existing cached profile if refresh fails
      });

    return () => {
      mounted = false;
    };
  }, [token]);

  async function handleSave() {
    setLoading(true);
    setError(null);
    setSaved(false);

    const payload: UpdateTherapistProfileRequest = {
      fullName: fullName.trim(),
      specialty: specialty.trim() || undefined,
      therapeuticPreferences: therapeuticPreferences.trim() || undefined,
    };

    try {
      const updated = await updateCurrentTherapist(payload);
      if (token) {
        setAuth(
          token,
          therapist
            ? {
                ...therapist,
                ...updated,
                therapeuticPreferences: payload.therapeuticPreferences,
              }
            : {
                ...updated,
                therapeuticPreferences: payload.therapeuticPreferences,
              },
        );
      } else {
        updateProfile(payload);
      }
      setSaved(true);
      setTimeout(() => setSaved(false), 3000);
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
        <div className="space-y-4">
          {error && (
            <div className="bg-red-50 border border-red-200 rounded-xl p-3 flex items-center gap-2 text-xs text-red-700">
              <AlertCircle className="w-4 h-4 shrink-0" />
              <span>{error}</span>
            </div>
          )}

          <Input
            label="שם מלא"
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
      </Card>
    </div>
  );
}

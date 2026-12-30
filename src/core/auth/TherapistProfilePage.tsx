import { useState, useEffect, useRef, type FormEvent } from 'react';
import {
  User,
  Save,
  AlertCircle,
  RefreshCw,
  CheckCircle2,
  Mail,
  BadgeCheck,
  Type,
  Sun,
  Moon,
  Zap,
  Plus,
  Trash2,
} from 'lucide-react';
import { useAuthStore } from '@/core/store/useAuthStore';
import {
  usePreferencesStore,
  MAX_QUICK_STEERINGS,
  type FontSizePreference,
  type ThemeMode,
} from '@/core/store/usePreferencesStore';
import {
  getCurrentTherapist,
  updateCurrentTherapist,
} from '@/core/api/authApi';
import { Button } from '@/components/ui/Button';
import { Input } from '@/components/ui/Input';
import { Card } from '@/components/ui/Card';
import type { UpdateTherapistProfileRequest } from '@/types/patient.types';

const FONT_SIZE_OPTIONS: { value: FontSizePreference; label: string }[] = [
  { value: 'small', label: 'קטן' },
  { value: 'normal', label: 'רגיל' },
  { value: 'large', label: 'גדול' },
  { value: 'xlarge', label: 'גדול מאוד' },
];

const THEME_OPTIONS: { value: ThemeMode; label: string; icon: 'sun' | 'moon' }[] = [
  { value: 'light', label: 'בהיר', icon: 'sun' },
  { value: 'dark', label: 'כהה', icon: 'moon' },
];

export function TherapistProfilePage() {
  const therapist = useAuthStore((state) => state.therapist);
  const token = useAuthStore((state) => state.token);
  const setTherapist = useAuthStore((state) => state.setTherapist);
  const updateProfile = useAuthStore((state) => state.updateProfile);

  const theme = usePreferencesStore((state) => state.theme);
  const fontSize = usePreferencesStore((state) => state.fontSize);
  const quickSteerings = usePreferencesStore((state) => state.quickSteerings);
  const setTheme = usePreferencesStore((state) => state.setTheme);
  const setFontSize = usePreferencesStore((state) => state.setFontSize);
  const addQuickSteering = usePreferencesStore((state) => state.addQuickSteering);
  const removeQuickSteering = usePreferencesStore((state) => state.removeQuickSteering);

  const [newPresetLabel, setNewPresetLabel] = useState('');
  const [newPresetInstruction, setNewPresetInstruction] = useState('');

  const [fullName, setFullName] = useState(therapist?.fullName ?? '');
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
            }
          : fresh;

        setFullName(mergedTherapist.fullName ?? '');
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

  const savedFullName = (therapist?.fullName ?? '').trim();
  const hasChanges = fullName.trim() !== savedFullName;

  async function handleSave(e: FormEvent) {
    e.preventDefault();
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
    };

    try {
      const updated = await updateCurrentTherapist(payload);
      const currentTherapist = useAuthStore.getState().therapist;
      if (currentTherapist) {
        setTherapist({
          ...currentTherapist,
          ...updated,
        });
      } else {
        updateProfile(payload);
      }
      setFullName(updated.fullName ?? trimmedFullName);

      setSaved(true);
      if (savedTimeoutRef.current !== null) {
        window.clearTimeout(savedTimeoutRef.current);
      }
      savedTimeoutRef.current = window.setTimeout(() => {
        setSaved(false);
        savedTimeoutRef.current = null;
      }, 3000);
    } catch {
      setError('אירעה שגיאה בשמירת הפרטים. אנא נסה שוב.');
    } finally {
      setLoading(false);
    }
  }

  function handleCancelChanges() {
    setFullName(therapist?.fullName ?? '');
    setError(null);
    setSaved(false);
  }

  function handleAddPreset(e: FormEvent) {
    e.preventDefault();
    if (!newPresetLabel.trim() || !newPresetInstruction.trim()) return;
    addQuickSteering(newPresetLabel, newPresetInstruction);
    setNewPresetLabel('');
    setNewPresetInstruction('');
  }

  const avatarInitial = (therapist?.fullName || fullName || 'מ').slice(0, 1);

  return (
    <div dir="rtl" className="w-full max-w-3xl mx-auto space-y-6 pb-12">
      {/* Header */}
      <div className="flex items-center gap-3 pb-5 border-b border-gray-200">
        <div className="p-2.5 bg-therapy-soft rounded-xl text-therapy-medium">
          <User className="w-7 h-7" />
        </div>
        <h1 className="text-3xl font-bold text-gray-900">הפרופיל שלי</h1>
      </div>

      {initialLoading && !therapist ? (
        <div className="flex flex-col items-center justify-center py-24 bg-white rounded-2xl border border-gray-200 shadow-sm">
          <RefreshCw className="w-9 h-9 text-therapy-medium animate-spin mb-4" />
          <p className="text-base font-medium text-gray-600">טוען פרטי חשבון...</p>
        </div>
      ) : (
        <div className="space-y-6">
          {/* Read-only Account Summary */}
          <Card padding="lg" className="space-y-5 border-gray-200">
            <div className="flex items-center gap-4">
              <div className="w-16 h-16 rounded-full bg-gradient-to-br from-therapy-soft to-purple-100 text-therapy-strong font-bold text-2xl flex items-center justify-center border border-purple-200 shrink-0">
                {avatarInitial}
              </div>
              <div className="min-w-0">
                <h2 className="text-xl font-bold text-gray-900 truncate">
                  {therapist?.fullName || '—'}
                </h2>
                <p className="text-sm text-gray-500 mt-0.5">פרטי חשבון</p>
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 pt-4 border-t border-gray-100">
              <div className="flex items-center gap-3 min-w-0">
                <div className="w-10 h-10 rounded-xl bg-gray-100 text-gray-500 flex items-center justify-center shrink-0">
                  <Mail className="w-5 h-5" />
                </div>
                <div className="min-w-0">
                  <p className="text-xs text-gray-500">אימייל</p>
                  <p dir="ltr" className="text-base font-medium text-gray-900 truncate text-right">
                    {therapist?.email || '—'}
                  </p>
                </div>
              </div>

              {therapist?.licenseNumber && (
                <div className="flex items-center gap-3 min-w-0">
                  <div className="w-10 h-10 rounded-xl bg-gray-100 text-gray-500 flex items-center justify-center shrink-0">
                    <BadgeCheck className="w-5 h-5" />
                  </div>
                  <div className="min-w-0">
                    <p className="text-xs text-gray-500">מספר רישיון</p>
                    <p dir="ltr" className="text-base font-medium text-gray-900 truncate text-right">
                      {therapist.licenseNumber}
                    </p>
                  </div>
                </div>
              )}
            </div>
          </Card>

          {/* Minimal Editable Form */}
          <Card padding="lg" className="border-gray-200">
            <form onSubmit={handleSave} className="space-y-5">
              {error && (
                <div
                  role="alert"
                  className="bg-red-50 border border-red-200 rounded-xl p-3.5 flex items-center gap-2.5 text-sm text-red-700"
                >
                  <AlertCircle className="w-5 h-5 shrink-0" />
                  <span>{error}</span>
                </div>
              )}

              <Input
                label="שם מלא"
                value={fullName}
                onChange={(e) => {
                  setFullName(e.target.value);
                  if (error) setError(null);
                  if (saved) setSaved(false);
                }}
                className="py-3 text-base rounded-xl"
              />

              <div className="flex flex-wrap items-center justify-between gap-3 pt-2">
                <div>
                  {saved && (
                    <span className="inline-flex items-center gap-1.5 text-sm text-emerald-700 bg-emerald-50 px-3 py-1.5 rounded-full border border-emerald-200 font-medium">
                      <CheckCircle2 className="w-4 h-4" />
                      נשמר
                    </span>
                  )}
                </div>

                <div className="flex items-center gap-3">
                  {hasChanges && (
                    <Button
                      type="button"
                      variant="ghost"
                      size="lg"
                      disabled={loading}
                      onClick={handleCancelChanges}
                    >
                      בטל
                    </Button>
                  )}
                  <Button
                    type="submit"
                    variant="primary"
                    size="lg"
                    loading={loading}
                    disabled={!hasChanges || loading}
                    icon={<Save className="w-5 h-5" />}
                  >
                    שמור שינויים
                  </Button>
                </div>
              </div>
            </form>
          </Card>

          {/* Display & Comfort Preferences (Instant Apply) */}
          <Card padding="lg" className="space-y-6 border-gray-200">
            <h2 className="text-xl font-bold text-gray-900">התאמת תצוגה ונוחות</h2>

            {/* Text Size */}
            <div className="space-y-3">
              <div className="flex items-center gap-2 text-base font-semibold text-gray-800">
                <Type className="w-5 h-5 text-therapy-medium shrink-0" />
                <span>גודל טקסט</span>
              </div>
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
                {FONT_SIZE_OPTIONS.map((option) => {
                  const active = fontSize === option.value;
                  return (
                    <button
                      key={option.value}
                      type="button"
                      aria-pressed={active}
                      onClick={() => setFontSize(option.value)}
                      className={`py-3 px-4 rounded-xl text-sm sm:text-base transition-all ${
                        active
                          ? 'border-2 border-therapy-medium bg-therapy-soft text-therapy-strong font-semibold'
                          : 'border border-gray-200 bg-white text-gray-700 hover:bg-gray-50 font-medium'
                      }`}
                    >
                      {option.label}
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Theme Mode */}
            <div className="space-y-3 pt-4 border-t border-gray-100">
              <div className="flex items-center gap-2 text-base font-semibold text-gray-800">
                {theme === 'dark' ? (
                  <Moon className="w-5 h-5 text-therapy-medium shrink-0" />
                ) : (
                  <Sun className="w-5 h-5 text-therapy-medium shrink-0" />
                )}
                <span>ערכת נושא</span>
              </div>
              <div className="grid grid-cols-2 gap-3">
                {THEME_OPTIONS.map((option) => {
                  const active = theme === option.value;
                  const Icon = option.icon === 'sun' ? Sun : Moon;
                  return (
                    <button
                      key={option.value}
                      type="button"
                      aria-pressed={active}
                      onClick={() => setTheme(option.value)}
                      className={`py-3 px-4 rounded-xl text-sm sm:text-base inline-flex items-center justify-center gap-2 transition-all ${
                        active
                          ? 'border-2 border-therapy-medium bg-therapy-soft text-therapy-strong font-semibold'
                          : 'border border-gray-200 bg-white text-gray-700 hover:bg-gray-50 font-medium'
                      }`}
                    >
                      <Icon className="w-4 h-4 shrink-0" />
                      {option.label}
                    </button>
                  );
                })}
              </div>
            </div>
          </Card>

          {/* Personal Quick-Steering Shortcuts (Local, User-Defined Only) */}
          <Card padding="lg" className="space-y-5 border-gray-200">
            <div className="space-y-1">
              <div className="flex items-center gap-2">
                <Zap className="w-5 h-5 text-therapy-medium shrink-0" />
                <h2 className="text-xl font-bold text-gray-900">
                  הנחיות מהירות למפגש חי
                </h2>
              </div>
              <p className="text-sm text-gray-500">
                קיצורים אישיים להנחיות סמויות בזמן מפגש (עד {MAX_QUICK_STEERINGS} קיצורים)
              </p>
            </div>

            {quickSteerings.length > 0 && (
              <div className="space-y-2.5">
                {quickSteerings.map((preset) => (
                  <div
                    key={preset.id}
                    className="flex items-start justify-between gap-3 p-3.5 rounded-xl bg-gray-50 border border-gray-200"
                  >
                    <div className="min-w-0 space-y-0.5">
                      <p className="text-sm sm:text-base font-semibold text-gray-900">
                        {preset.label}
                      </p>
                      <p className="text-sm text-gray-600 break-words">
                        {preset.instruction}
                      </p>
                    </div>
                    <button
                      type="button"
                      onClick={() => removeQuickSteering(preset.id)}
                      aria-label={`מחק קיצור ${preset.label}`}
                      title="מחק קיצור"
                      className="p-2 rounded-lg text-red-600 bg-red-50 border border-red-200 hover:bg-red-100 transition-colors shrink-0"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </div>
                ))}
              </div>
            )}

            {quickSteerings.length < MAX_QUICK_STEERINGS && (
              <form
                onSubmit={handleAddPreset}
                className="space-y-3 pt-4 border-t border-gray-100"
              >
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                  <div className="sm:col-span-1">
                    <Input
                      label="שם קצר לכפתור"
                      value={newPresetLabel}
                      onChange={(e) => setNewPresetLabel(e.target.value)}
                      maxLength={30}
                      placeholder="שם הכפתור..."
                      className="py-2.5 text-base rounded-xl"
                    />
                  </div>
                  <div className="sm:col-span-2">
                    <Input
                      label="תוכן ההנחיה לדמות"
                      value={newPresetInstruction}
                      onChange={(e) => setNewPresetInstruction(e.target.value)}
                      maxLength={240}
                      placeholder="ההנחיה שתוכנס לתיבת השליחה..."
                      className="py-2.5 text-base rounded-xl"
                    />
                  </div>
                </div>
                <div className="flex justify-end">
                  <Button
                    type="submit"
                    variant="secondary"
                    size="md"
                    disabled={!newPresetLabel.trim() || !newPresetInstruction.trim()}
                    icon={<Plus className="w-4 h-4" />}
                  >
                    הוסף קיצור
                  </Button>
                </div>
              </form>
            )}
          </Card>
        </div>
      )}
    </div>
  );
}

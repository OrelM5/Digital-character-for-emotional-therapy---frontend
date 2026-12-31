import { useState, useEffect, useRef, type FormEvent } from 'react';
import axios from 'axios';
import {
  Save,
  CheckCircle2,
  Mail,
  BadgeCheck,
  Type,
  Sun,
  Moon,
  Zap,
  Plus,
  Trash2,
  Lock,
  Eye,
  EyeOff,
  SlidersHorizontal,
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
  loginTherapist,
  changeTherapistPassword,
} from '@/core/api/authApi';
import { Button } from '@/components/ui/Button';
import { Input } from '@/components/ui/Input';
import { Card } from '@/components/ui/Card';
import { Badge } from '@/components/ui/Badge';
import { Alert } from '@/components/ui/Alert';
import { PageHeader } from '@/components/ui/PageHeader';
import { LoadingState } from '@/components/ui/LoadingState';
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
  const setAuth = useAuthStore((state) => state.setAuth);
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

  const [passwordStep, setPasswordStep] = useState<'verify' | 'update'>('verify');
  const [verifyingPassword, setVerifyingPassword] = useState(false);
  const [currentPassword, setCurrentPassword] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [showCurrentPassword, setShowCurrentPassword] = useState(false);
  const [showNewPassword, setShowNewPassword] = useState(false);
  const [showConfirmPassword, setShowConfirmPassword] = useState(false);
  const [changingPassword, setChangingPassword] = useState(false);
  const [passwordSuccess, setPasswordSuccess] = useState(false);
  const [passwordError, setPasswordError] = useState<string | null>(null);
  const passwordSuccessTimerRef = useRef<number | null>(null);

  useEffect(() => {
    return () => {
      if (savedTimeoutRef.current !== null) {
        window.clearTimeout(savedTimeoutRef.current);
      }
      if (passwordSuccessTimerRef.current !== null) {
        window.clearTimeout(passwordSuccessTimerRef.current);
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

  function handleCancelPasswordChange() {
    setPasswordStep('verify');
    setCurrentPassword('');
    setNewPassword('');
    setConfirmPassword('');
    setShowCurrentPassword(false);
    setShowNewPassword(false);
    setShowConfirmPassword(false);
    setPasswordError(null);
    setPasswordSuccess(false);
  }

  async function handleVerifyCurrentPassword(e: FormEvent) {
    e.preventDefault();
    setPasswordSuccess(false);

    if (!currentPassword) {
      setPasswordError('יש להזין את הסיסמה הנוכחית.');
      return;
    }
    const email = therapist?.email;
    if (!email) {
      setPasswordError('לא ניתן לאמת את פרטי החשבון כרגע.');
      return;
    }

    setVerifyingPassword(true);
    setPasswordError(null);
    try {
      const authResponse = await loginTherapist({
        email,
        password: currentPassword,
      });
      setAuth(authResponse.accessToken, authResponse.therapist, authResponse.expiresIn);
      setShowCurrentPassword(false);
      setPasswordStep('update');
    } catch (err) {
      if (axios.isAxiosError(err) && err.response?.status === 401) {
        setPasswordError('הסיסמה הנוכחית שגויה.');
      } else {
        setPasswordError('לא ניתן לאמת את הסיסמה כרגע. אנא נסה שוב.');
      }
    } finally {
      setVerifyingPassword(false);
    }
  }

  async function handleChangePassword(e: FormEvent) {
    e.preventDefault();
    setPasswordSuccess(false);

    if (!newPassword || !confirmPassword) {
      setPasswordError('יש למלא את כל שדות הסיסמה.');
      return;
    }
    if (newPassword.length < 6) {
      setPasswordError('הסיסמה החדשה חייבת להכיל לפחות 6 תווים.');
      return;
    }
    if (newPassword !== confirmPassword) {
      setPasswordError('הסיסמאות החדשות אינן תואמות.');
      return;
    }
    if (newPassword === currentPassword) {
      setPasswordError('הסיסמה החדשה חייבת להיות שונה מהסיסמה הנוכחית.');
      return;
    }

    setChangingPassword(true);
    setPasswordError(null);
    try {
      await changeTherapistPassword({ currentPassword, newPassword });
      setCurrentPassword('');
      setNewPassword('');
      setConfirmPassword('');
      setShowCurrentPassword(false);
      setShowNewPassword(false);
      setShowConfirmPassword(false);
      setPasswordStep('verify');
      setPasswordSuccess(true);
      if (passwordSuccessTimerRef.current !== null) {
        window.clearTimeout(passwordSuccessTimerRef.current);
      }
      passwordSuccessTimerRef.current = window.setTimeout(() => {
        setPasswordSuccess(false);
        passwordSuccessTimerRef.current = null;
      }, 4000);
    } catch (err) {
      if (axios.isAxiosError<{ message?: string; error?: string }>(err)) {
        const status = err.response?.status;
        const serverMessage = err.response?.data?.message || err.response?.data?.error;
        if (status === 401 || status === 403) {
          setPasswordStep('verify');
          setPasswordError('הסיסמה הנוכחית שגויה.');
        } else if (status === 400) {
          setPasswordError(serverMessage || 'הסיסמה שהוזנה אינה עומדת בדרישות.');
        } else if (status === 404 || status === 405) {
          setPasswordError('שינוי סיסמה עדיין אינו זמין בשרת. אנא נסה שוב מאוחר יותר.');
        } else {
          setPasswordError('אירעה שגיאה בשינוי הסיסמה. אנא נסה שוב.');
        }
      } else {
        setPasswordError('אירעה שגיאה בשינוי הסיסמה. אנא נסה שוב.');
      }
    } finally {
      setChangingPassword(false);
    }
  }

  const avatarInitial = (therapist?.fullName || fullName || 'מ').slice(0, 1);

  return (
    <div dir="rtl" className="w-full max-w-3xl mx-auto space-y-6 pb-12">
      {/* Header */}
      <PageHeader
        title="הפרופיל שלי"
        description="ניהול פרטי החשבון, העדפות התצוגה והנחיות מהירות למפגש"
      />

      {initialLoading && !therapist ? (
        <LoadingState variant="form" label="טוען פרטי חשבון..." />
      ) : (
        <div className="space-y-6">
          {/* Account Summary + Editable Form */}
          <Card padding="lg" className="space-y-6">
            <div className="flex items-center gap-4">
              <div className="w-14 h-14 rounded-full bg-therapy-soft text-therapy-ink font-semibold text-xl flex items-center justify-center border border-therapy-border shrink-0">
                {avatarInitial}
              </div>
              <div className="min-w-0">
                <h2 className="text-lg font-semibold text-ink truncate">
                  {therapist?.fullName || '—'}
                </h2>
                <p className="text-sm text-ink-muted mt-0.5">פרטי חשבון מטפל</p>
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 pt-5 border-t border-line">
              <div className="flex items-center gap-3 min-w-0">
                <div className="w-9 h-9 rounded-lg bg-surface-muted text-ink-muted flex items-center justify-center shrink-0">
                  <Mail className="w-4 h-4" aria-hidden="true" />
                </div>
                <div className="min-w-0">
                  <p className="text-xs text-ink-muted">אימייל</p>
                  <p dir="ltr" className="text-sm font-medium text-ink truncate text-end">
                    {therapist?.email || '—'}
                  </p>
                </div>
              </div>

              {therapist?.licenseNumber && (
                <div className="flex items-center gap-3 min-w-0">
                  <div className="w-9 h-9 rounded-lg bg-surface-muted text-ink-muted flex items-center justify-center shrink-0">
                    <BadgeCheck className="w-4 h-4" aria-hidden="true" />
                  </div>
                  <div className="min-w-0">
                    <p className="text-xs text-ink-muted">מספר רישיון</p>
                    <p dir="ltr" className="text-sm font-medium text-ink truncate text-end tabular-nums">
                      {therapist.licenseNumber}
                    </p>
                  </div>
                </div>
              )}
            </div>

            <form onSubmit={handleSave} className="space-y-4 pt-5 border-t border-line">
              {error && <Alert variant="error">{error}</Alert>}

              <Input
                label="שם מלא"
                value={fullName}
                onChange={(e) => {
                  setFullName(e.target.value);
                  if (error) setError(null);
                  if (saved) setSaved(false);
                }}
                className="py-2.5 text-[15px] rounded-xl"
              />

              <div className="flex flex-wrap items-center justify-between gap-3 pt-1">
                <div>
                  {saved && (
                    <Badge variant="success" icon={<CheckCircle2 className="w-3.5 h-3.5" />}>
                      נשמר בהצלחה
                    </Badge>
                  )}
                </div>

                <div className="flex items-center gap-2.5">
                  {hasChanges && (
                    <Button
                      type="button"
                      variant="ghost"
                      size="md"
                      disabled={loading}
                      onClick={handleCancelChanges}
                    >
                      ביטול
                    </Button>
                  )}
                  <Button
                    type="submit"
                    variant="primary"
                    size="md"
                    loading={loading}
                    disabled={!hasChanges || loading}
                    icon={<Save className="w-4 h-4" />}
                  >
                    שמור שינויים
                  </Button>
                </div>
              </div>
            </form>
          </Card>

          {/* Change Password (2-Step Verification Flow) */}
          <Card padding="lg" className="space-y-5">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <Lock className="w-5 h-5 text-therapy-ink shrink-0" aria-hidden="true" />
                <h2 className="text-lg font-semibold text-ink">שינוי סיסמה</h2>
              </div>

              {passwordStep === 'update' && (
                <Badge variant="success" icon={<CheckCircle2 className="w-3.5 h-3.5" />}>
                  הסיסמה הנוכחית אומתה
                </Badge>
              )}
            </div>

            {passwordStep === 'verify' ? (
              <form onSubmit={handleVerifyCurrentPassword} className="space-y-4">
                <input
                  type="text"
                  name="username"
                  autoComplete="username"
                  value={therapist?.email ?? ''}
                  readOnly
                  hidden
                  aria-hidden="true"
                  tabIndex={-1}
                />
                {passwordError && <Alert variant="error">{passwordError}</Alert>}

                <Input
                  id="current-password"
                  label="סיסמה נוכחית"
                  type={showCurrentPassword ? 'text' : 'password'}
                  autoComplete="current-password"
                  dir="ltr"
                  value={currentPassword}
                  onChange={(e) => {
                    setCurrentPassword(e.target.value);
                    if (passwordError) setPasswordError(null);
                    if (passwordSuccess) setPasswordSuccess(false);
                  }}
                  placeholder="הזן סיסמה נוכחית"
                  className="py-2.5 text-[15px] rounded-xl"
                  endAdornment={
                    <button
                      type="button"
                      onClick={() => setShowCurrentPassword((prev) => !prev)}
                      aria-label={showCurrentPassword ? 'הסתר סיסמה נוכחית' : 'הצג סיסמה נוכחית'}
                      className="inline-flex items-center justify-center w-9 h-9 text-ink-muted hover:text-ink rounded-lg transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-therapy-medium"
                    >
                      {showCurrentPassword ? (
                        <EyeOff className="w-[18px] h-[18px]" aria-hidden="true" />
                      ) : (
                        <Eye className="w-[18px] h-[18px]" aria-hidden="true" />
                      )}
                    </button>
                  }
                />

                <div className="flex flex-wrap items-center justify-between gap-3 pt-1">
                  <div>
                    {passwordSuccess && (
                      <Badge variant="success" icon={<CheckCircle2 className="w-3.5 h-3.5" />}>
                        הסיסמה שונתה בהצלחה
                      </Badge>
                    )}
                  </div>

                  <Button
                    type="submit"
                    variant="primary"
                    size="md"
                    loading={verifyingPassword}
                    disabled={!currentPassword || verifyingPassword}
                  >
                    המשך
                  </Button>
                </div>
              </form>
            ) : (
              <form onSubmit={handleChangePassword} className="space-y-4">
                <input
                  type="text"
                  name="username"
                  autoComplete="username"
                  value={therapist?.email ?? ''}
                  readOnly
                  hidden
                  aria-hidden="true"
                  tabIndex={-1}
                />
                {passwordError && <Alert variant="error">{passwordError}</Alert>}

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <Input
                    id="new-password"
                    label="סיסמה חדשה"
                    type={showNewPassword ? 'text' : 'password'}
                    autoComplete="new-password"
                    dir="ltr"
                    value={newPassword}
                    onChange={(e) => {
                      setNewPassword(e.target.value);
                      if (passwordError) setPasswordError(null);
                      if (passwordSuccess) setPasswordSuccess(false);
                    }}
                    placeholder="הזן סיסמה חדשה"
                    hint="לפחות 6 תווים"
                    className="py-2.5 text-[15px] rounded-xl"
                    endAdornment={
                      <button
                        type="button"
                        onClick={() => setShowNewPassword((prev) => !prev)}
                        aria-label={showNewPassword ? 'הסתר סיסמה חדשה' : 'הצג סיסמה חדשה'}
                        className="inline-flex items-center justify-center w-9 h-9 text-ink-muted hover:text-ink rounded-lg transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-therapy-medium"
                      >
                        {showNewPassword ? (
                          <EyeOff className="w-[18px] h-[18px]" aria-hidden="true" />
                        ) : (
                          <Eye className="w-[18px] h-[18px]" aria-hidden="true" />
                        )}
                      </button>
                    }
                  />

                  <Input
                    id="confirm-new-password"
                    label="אימות סיסמה חדשה"
                    type={showConfirmPassword ? 'text' : 'password'}
                    autoComplete="new-password"
                    dir="ltr"
                    value={confirmPassword}
                    onChange={(e) => {
                      setConfirmPassword(e.target.value);
                      if (passwordError) setPasswordError(null);
                      if (passwordSuccess) setPasswordSuccess(false);
                    }}
                    placeholder="הזן שוב את הסיסמה"
                    className="py-2.5 text-[15px] rounded-xl"
                    endAdornment={
                      <button
                        type="button"
                        onClick={() => setShowConfirmPassword((prev) => !prev)}
                        aria-label={
                          showConfirmPassword ? 'הסתר אימות סיסמה חדשה' : 'הצג אימות סיסמה חדשה'
                        }
                        className="inline-flex items-center justify-center w-9 h-9 text-ink-muted hover:text-ink rounded-lg transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-therapy-medium"
                      >
                        {showConfirmPassword ? (
                          <EyeOff className="w-[18px] h-[18px]" aria-hidden="true" />
                        ) : (
                          <Eye className="w-[18px] h-[18px]" aria-hidden="true" />
                        )}
                      </button>
                    }
                  />
                </div>

                <div className="flex flex-wrap items-center justify-end gap-2.5 pt-1">
                  <Button
                    type="button"
                    variant="ghost"
                    size="md"
                    disabled={changingPassword}
                    onClick={handleCancelPasswordChange}
                  >
                    ביטול
                  </Button>
                  <Button
                    type="submit"
                    variant="primary"
                    size="md"
                    loading={changingPassword}
                    disabled={!newPassword || !confirmPassword || changingPassword}
                    icon={<Lock className="w-4 h-4" />}
                  >
                    עדכן סיסמה
                  </Button>
                </div>
              </form>
            )}
          </Card>

          {/* Display & Comfort Preferences (Instant Apply) */}
          <Card padding="lg" className="space-y-6">
            <div className="flex items-center gap-2">
              <SlidersHorizontal
                className="w-5 h-5 text-therapy-ink shrink-0"
                aria-hidden="true"
              />
              <h2 className="text-lg font-semibold text-ink">התאמת תצוגה ונוחות</h2>
            </div>

            {/* Text Size */}
            <div className="space-y-2.5">
              <div className="flex items-center gap-2 text-sm font-medium text-ink-secondary">
                <Type className="w-4 h-4 text-therapy-ink shrink-0" aria-hidden="true" />
                <span>גודל טקסט</span>
              </div>
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
                {FONT_SIZE_OPTIONS.map((option) => {
                  const active = fontSize === option.value;
                  return (
                    <button
                      key={option.value}
                      type="button"
                      aria-pressed={active}
                      onClick={() => setFontSize(option.value)}
                      className={`min-h-[42px] py-2.5 px-3 rounded-xl text-sm border transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-therapy-medium ${
                        active
                          ? 'border-therapy-medium ring-1 ring-therapy-medium bg-therapy-soft text-therapy-ink font-semibold'
                          : 'border-line bg-surface text-ink-secondary hover:bg-surface-muted hover:text-ink font-medium'
                      }`}
                    >
                      {option.label}
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Theme Mode */}
            <div className="space-y-2.5 pt-5 border-t border-line">
              <div className="flex items-center gap-2 text-sm font-medium text-ink-secondary">
                {theme === 'dark' ? (
                  <Moon className="w-4 h-4 text-therapy-ink shrink-0" aria-hidden="true" />
                ) : (
                  <Sun className="w-4 h-4 text-therapy-ink shrink-0" aria-hidden="true" />
                )}
                <span>ערכת נושא</span>
              </div>
              <div className="grid grid-cols-2 gap-2.5">
                {THEME_OPTIONS.map((option) => {
                  const active = theme === option.value;
                  const Icon = option.icon === 'sun' ? Sun : Moon;
                  return (
                    <button
                      key={option.value}
                      type="button"
                      aria-pressed={active}
                      onClick={() => setTheme(option.value)}
                      className={`min-h-[42px] py-2.5 px-4 rounded-xl text-sm inline-flex items-center justify-center gap-2 border transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-therapy-medium ${
                        active
                          ? 'border-therapy-medium ring-1 ring-therapy-medium bg-therapy-soft text-therapy-ink font-semibold'
                          : 'border-line bg-surface text-ink-secondary hover:bg-surface-muted hover:text-ink font-medium'
                      }`}
                    >
                      <Icon className="w-4 h-4 shrink-0" aria-hidden="true" />
                      {option.label}
                    </button>
                  );
                })}
              </div>
            </div>
          </Card>

          {/* Personal Quick-Steering Shortcuts (Local, User-Defined Only) */}
          <Card padding="lg" className="space-y-5">
            <div className="flex flex-wrap items-start justify-between gap-2">
              <div className="space-y-1">
                <div className="flex items-center gap-2">
                  <Zap className="w-4 h-4 text-therapy-ink shrink-0" aria-hidden="true" />
                  <h2 className="text-lg font-semibold text-ink">
                    הנחיות מהירות למפגש חי
                  </h2>
                </div>
                <p className="text-sm text-ink-muted">
                  קיצורים אישיים להנחיות סמויות בזמן מפגש (עד {MAX_QUICK_STEERINGS} קיצורים)
                </p>
              </div>
              <Badge variant="neutral" className="tabular-nums">
                {quickSteerings.length}/{MAX_QUICK_STEERINGS}
              </Badge>
            </div>

            {quickSteerings.length > 0 && (
              <div className="space-y-2.5">
                {quickSteerings.map((preset) => (
                  <div
                    key={preset.id}
                    className="flex items-start justify-between gap-3 p-3.5 rounded-xl bg-surface-muted/60 border border-line"
                  >
                    <div className="min-w-0 space-y-0.5">
                      <p className="text-sm font-semibold text-ink">
                        {preset.label}
                      </p>
                      <p className="text-sm text-ink-secondary break-words leading-relaxed">
                        {preset.instruction}
                      </p>
                    </div>
                    <button
                      type="button"
                      onClick={() => removeQuickSteering(preset.id)}
                      aria-label={`מחק קיצור ${preset.label}`}
                      title="מחק קיצור"
                      className="inline-flex items-center justify-center w-9 h-9 rounded-lg text-ink-muted hover:text-status-danger-ink hover:bg-status-danger-bg transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-therapy-medium shrink-0"
                    >
                      <Trash2 className="w-4 h-4" aria-hidden="true" />
                    </button>
                  </div>
                ))}
              </div>
            )}

            {quickSteerings.length < MAX_QUICK_STEERINGS && (
              <form
                onSubmit={handleAddPreset}
                className="space-y-3 pt-4 border-t border-line"
              >
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                  <div className="sm:col-span-1">
                    <Input
                      label="שם קצר לכפתור"
                      value={newPresetLabel}
                      onChange={(e) => setNewPresetLabel(e.target.value)}
                      maxLength={30}
                      placeholder="שם הכפתור..."
                      className="py-2.5 text-sm rounded-xl"
                    />
                  </div>
                  <div className="sm:col-span-2">
                    <Input
                      label="תוכן ההנחיה לדמות"
                      value={newPresetInstruction}
                      onChange={(e) => setNewPresetInstruction(e.target.value)}
                      maxLength={240}
                      placeholder="ההנחיה שתוכנס לתיבת השליחה..."
                      className="py-2.5 text-sm rounded-xl"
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

import { useState, type FormEvent } from 'react';
import { useLocation, useNavigate } from 'react-router-dom';
import axios from 'axios';
import {
  LogIn,
  UserPlus,
  Heart,
  Eye,
  EyeOff,
} from 'lucide-react';
import { useAuthStore } from '@/core/store/useAuthStore';
import { loginTherapist, registerTherapist } from '@/core/api/authApi';
import { Button } from '@/components/ui/Button';
import { Input } from '@/components/ui/Input';
import { Card } from '@/components/ui/Card';
import { Alert } from '@/components/ui/Alert';

type AuthMode = 'login' | 'register';

interface RedirectLocationState {
  from?: {
    pathname: string;
    search?: string;
  };
}

const EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

function resolvePostLoginTarget(state: unknown): string {
  if (typeof state !== 'object' || state === null || !('from' in state)) {
    return '/patients';
  }
  const { from } = state as RedirectLocationState;
  if (!from?.pathname || from.pathname === '/login') {
    return '/patients';
  }
  return `${from.pathname}${from.search ?? ''}`;
}

function validateAuthInputs(
  mode: AuthMode,
  email: string,
  password: string,
  fullName: string,
): string | null {
  if (mode === 'register' && !fullName.trim()) {
    return 'יש להזין שם מלא.';
  }

  const trimmedEmail = email.trim();
  if (!trimmedEmail) {
    return 'יש להזין כתובת אימייל.';
  }
  if (!EMAIL_REGEX.test(trimmedEmail)) {
    return 'כתובת האימייל שהוזנה אינה תקינה.';
  }

  if (password.trim().length === 0) {
    return 'יש להזין סיסמה.';
  }
  if (mode === 'register' && password.length < 6) {
    return 'הסיסמה חייבת להכיל לפחות 6 תווים.';
  }

  return null;
}

function extractAuthErrorMessage(err: unknown, mode: AuthMode): string {
  if (axios.isAxiosError<{ message?: string; error?: string }>(err)) {
    const status = err.response?.status;
    const serverMessage = err.response?.data?.message || err.response?.data?.error;
    if (status === 401) {
      return 'אימייל או סיסמה שגויים. אנא בדוק את הפרטים ונסה שוב.';
    }
    if (status === 409) {
      return 'כתובת האימייל כבר רשומה במערכת. נסה להתחבר.';
    }
    if (status === 400) {
      return serverMessage || 'הנתונים שהוזנו אינם תקינים. אנא בדוק ונסה שוב.';
    }
    if (serverMessage) {
      return serverMessage;
    }
    return 'לא ניתן להתחבר למערכת כרגע. בדוק את חיבור האינטרנט ונסה שוב.';
  }
  return mode === 'login'
    ? 'אירעה שגיאה בתהליך ההתחברות. אנא נסה שוב.'
    : 'אירעה שגיאה בתהליך ההרשמה. אנא נסה שוב.';
}

export function LoginPage() {
  const navigate = useNavigate();
  const location = useLocation();
  const setAuth = useAuthStore((state) => state.setAuth);

  const [mode, setMode] = useState<AuthMode>('login');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [fullName, setFullName] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  function switchMode(nextMode: AuthMode) {
    setMode(nextMode);
    setError(null);
  }

  async function handleSubmit(e: FormEvent) {
    e.preventDefault();
    const validationError = validateAuthInputs(mode, email, password, fullName);
    if (validationError) {
      setError(validationError);
      return;
    }

    setError(null);
    setSubmitting(true);

    try {
      const authResponse =
        mode === 'login'
          ? await loginTherapist({
              email: email.trim(),
              password,
            })
          : await registerTherapist({
              email: email.trim(),
              password,
              fullName: fullName.trim(),
            });

      setAuth(authResponse.accessToken, authResponse.therapist, authResponse.expiresIn);
      const targetPath = resolvePostLoginTarget(location.state);
      navigate(targetPath, { replace: true });
    } catch (err) {
      setError(extractAuthErrorMessage(err, mode));
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <div
      dir="rtl"
      className="min-h-screen bg-canvas flex items-center justify-center p-4 sm:p-6"
    >
      <Card padding="lg" className="w-full max-w-md shadow-elevated space-y-6">
        {/* Header — horizontal side-by-side lockup */}
        <div className="space-y-2 text-start">
          <div className="flex items-center gap-3">
            <div className="bg-therapy-medium rounded-lg w-9 h-9 flex items-center justify-center shrink-0">
              <Heart className="w-4 h-4 text-white" aria-hidden="true" />
            </div>
            <h1 className="text-2xl font-semibold text-ink leading-tight">
              מרכז טיפולים
            </h1>
          </div>
          <p className="text-sm text-ink-muted leading-relaxed">
            סביבת עבודה שקטה לניהול מטופלים, מעקב וליווי מפגשים
          </p>
        </div>

        {/* Mode Tabs: Login / Register */}
        <div
          role="tablist"
          aria-label="התחברות או הרשמה"
          className="grid grid-cols-2 gap-1 p-1 bg-surface-muted rounded-xl border border-line/60"
        >
          <button
            type="button"
            role="tab"
            aria-selected={mode === 'login'}
            onClick={() => switchMode('login')}
            className={`py-2 text-sm font-semibold rounded-lg transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-therapy-medium ${
              mode === 'login'
                ? 'bg-surface text-ink shadow-card border border-line/80'
                : 'text-ink-secondary hover:text-ink border border-transparent'
            }`}
          >
            התחברות
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={mode === 'register'}
            onClick={() => switchMode('register')}
            className={`py-2 text-sm font-semibold rounded-lg transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-therapy-medium ${
              mode === 'register'
                ? 'bg-surface text-ink shadow-card border border-line/80'
                : 'text-ink-secondary hover:text-ink border border-transparent'
            }`}
          >
            הרשמה
          </button>
        </div>

        {/* Error Alert */}
        {error && <Alert variant="error">{error}</Alert>}

        {/* Login / Register Form */}
        <form onSubmit={handleSubmit} noValidate className="space-y-4">
          {mode === 'register' && (
            <Input
              label="שם מלא"
              type="text"
              value={fullName}
              onChange={(e) => setFullName(e.target.value)}
              required
              autoComplete="name"
              placeholder="לדוגמה: שרה לוי"
              className="py-2.5 text-[15px] rounded-xl"
            />
          )}

          <Input
            label="אימייל"
            type="email"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            required
            autoComplete="email"
            dir="ltr"
            placeholder="therapist@example.com"
            className="py-2.5 text-[15px] rounded-xl"
          />

          <Input
            id="login-password"
            label="סיסמה"
            type={showPassword ? 'text' : 'password'}
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            required
            autoComplete={mode === 'login' ? 'current-password' : 'new-password'}
            dir="ltr"
            placeholder="הזן סיסמה"
            hint={mode === 'register' ? 'לפחות 6 תווים' : undefined}
            className="py-2.5 text-[15px] rounded-xl"
            endAdornment={
              <button
                type="button"
                onClick={() => setShowPassword((prev) => !prev)}
                aria-label={showPassword ? 'הסתר סיסמה' : 'הצג סיסמה'}
                className="inline-flex items-center justify-center w-9 h-9 text-ink-muted hover:text-ink rounded-lg transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-therapy-medium"
              >
                {showPassword ? (
                  <EyeOff className="w-[18px] h-[18px]" aria-hidden="true" />
                ) : (
                  <Eye className="w-[18px] h-[18px]" aria-hidden="true" />
                )}
              </button>
            }
          />

          <div className="pt-2">
            <Button
              type="submit"
              size="lg"
              fullWidth
              loading={submitting}
              disabled={submitting}
              icon={mode === 'login' ? <LogIn className="w-[18px] h-[18px]" /> : <UserPlus className="w-[18px] h-[18px]" />}
            >
              {mode === 'login' ? 'כניסה למערכת' : 'יצירת חשבון וכניסה'}
            </Button>
          </div>
        </form>
      </Card>
    </div>
  );
}

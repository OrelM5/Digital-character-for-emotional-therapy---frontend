import { useState, type FormEvent } from 'react';
import { useLocation, useNavigate } from 'react-router-dom';
import axios from 'axios';
import {
  LogIn,
  UserPlus,
  Heart,
  AlertCircle,
  Eye,
  EyeOff,
} from 'lucide-react';
import { useAuthStore } from '@/core/store/useAuthStore';
import { loginTherapist, registerTherapist } from '@/core/api/authApi';
import { Button } from '@/components/ui/Button';
import { Input } from '@/components/ui/Input';
import { Card } from '@/components/ui/Card';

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
      className="min-h-screen bg-gradient-to-br from-therapy-soft via-brand-50 to-white flex items-center justify-center p-4"
    >
      <Card padding="lg" className="w-full max-w-md shadow-xl border-gray-100">
        {/* Header */}
        <div className="flex flex-col items-center mb-7">
          <div className="bg-therapy-medium rounded-2xl p-3.5 mb-3.5 shadow-md">
            <Heart className="w-8 h-8 text-white" />
          </div>
          <h1 className="text-3xl font-bold text-gray-900">מרכז טיפולים</h1>
          <p className="text-gray-500 mt-1.5 text-base text-center">
            ניהול מטופלים ומעקב אחר מפגשים
          </p>
        </div>

        {/* Mode Tabs: Login / Register */}
        <div
          role="tablist"
          aria-label="התחברות או הרשמה"
          className="grid grid-cols-2 gap-1.5 p-1 bg-gray-100 rounded-xl mb-6"
        >
          <button
            type="button"
            role="tab"
            aria-selected={mode === 'login'}
            onClick={() => switchMode('login')}
            className={`py-2.5 text-base font-semibold rounded-lg transition-colors ${
              mode === 'login'
                ? 'bg-white text-gray-900 shadow-sm'
                : 'text-gray-600 hover:text-gray-900'
            }`}
          >
            התחברות
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={mode === 'register'}
            onClick={() => switchMode('register')}
            className={`py-2.5 text-base font-semibold rounded-lg transition-colors ${
              mode === 'register'
                ? 'bg-white text-gray-900 shadow-sm'
                : 'text-gray-600 hover:text-gray-900'
            }`}
          >
            הרשמה
          </button>
        </div>

        {/* Error Alert */}
        {error && (
          <div
            role="alert"
            className="mb-5 bg-red-50 border border-red-200 rounded-xl p-3.5 flex items-start gap-2.5 text-sm text-red-700"
          >
            <AlertCircle className="w-5 h-5 shrink-0 mt-0.5" />
            <span>{error}</span>
          </div>
        )}

        {/* Login / Register Form */}
        <form onSubmit={handleSubmit} noValidate className="space-y-5">
          {mode === 'register' && (
            <Input
              label="שם מלא"
              type="text"
              value={fullName}
              onChange={(e) => setFullName(e.target.value)}
              required
              placeholder="לדוגמה: שרה לוי"
              className="py-3 text-base rounded-xl"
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
            className="py-3 text-base rounded-xl"
          />

          <div>
            <label
              htmlFor="login-password"
              className="block text-sm font-medium text-gray-700 mb-1"
            >
              סיסמה
            </label>
            <div className="relative">
              <Input
                id="login-password"
                type={showPassword ? 'text' : 'password'}
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                required
                autoComplete={mode === 'login' ? 'current-password' : 'new-password'}
                dir="ltr"
                placeholder="••••••••"
                className="py-3 pr-11 text-base rounded-xl"
              />
              <button
                type="button"
                onClick={() => setShowPassword((prev) => !prev)}
                aria-label={showPassword ? 'הסתר סיסמה' : 'הצג סיסמה'}
                className="absolute right-2.5 top-1/2 -translate-y-1/2 p-1.5 text-gray-400 hover:text-gray-700 focus:outline-none focus:text-therapy-medium rounded-lg"
              >
                {showPassword ? (
                  <EyeOff className="w-5 h-5" />
                ) : (
                  <Eye className="w-5 h-5" />
                )}
              </button>
            </div>
            {mode === 'register' && (
              <p className="mt-1.5 text-xs text-gray-500">לפחות 6 תווים</p>
            )}
          </div>

          <Button
            type="submit"
            size="lg"
            fullWidth
            loading={submitting}
            disabled={submitting}
            icon={mode === 'login' ? <LogIn className="w-5 h-5" /> : <UserPlus className="w-5 h-5" />}
          >
            {mode === 'login' ? 'כניסה למערכת' : 'יצירת חשבון וכניסה'}
          </Button>
        </form>
      </Card>
    </div>
  );
}

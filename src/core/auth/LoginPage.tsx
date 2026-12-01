import { useState, type FormEvent } from 'react';
import { useNavigate } from 'react-router-dom';
import axios from 'axios';
import {
  LogIn,
  UserPlus,
  Heart,
  AlertCircle,
} from 'lucide-react';
import { useAuthStore } from '@/core/store/useAuthStore';
import { loginTherapist, registerTherapist } from '@/core/api/authApi';
import { Button } from '@/components/ui/Button';
import { Input } from '@/components/ui/Input';
import { Card } from '@/components/ui/Card';

type AuthMode = 'login' | 'register';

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
  const setAuth = useAuthStore((state) => state.setAuth);

  const [mode, setMode] = useState<AuthMode>('login');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [fullName, setFullName] = useState('');
  const [specialty, setSpecialty] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  function switchMode(nextMode: AuthMode) {
    setMode(nextMode);
    setError(null);
  }

  async function handleSubmit(e: FormEvent) {
    e.preventDefault();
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
              specialty: specialty.trim() || undefined,
            });

      setAuth(authResponse.accessToken, authResponse.therapist);
      navigate('/patients', { replace: true });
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
        <div className="flex flex-col items-center mb-6">
          <div className="bg-therapy-medium rounded-2xl p-3 mb-3 shadow-md">
            <Heart className="w-8 h-8 text-white" />
          </div>
          <h1 className="text-2xl font-bold text-gray-900">מרכז ניהול הטיפולים</h1>
          <p className="text-gray-500 mt-1 text-sm text-center">
            ניהול מטופלים, תכנון ומעקב אחר מפגשים טיפוליים
          </p>
        </div>

        {/* Mode Tabs: Login / Register */}
        <div className="grid grid-cols-2 gap-1 p-1 bg-gray-100 rounded-xl mb-5">
          <button
            type="button"
            onClick={() => switchMode('login')}
            className={`py-2 text-xs font-semibold rounded-lg transition-colors ${
              mode === 'login'
                ? 'bg-white text-gray-900 shadow-xs'
                : 'text-gray-600 hover:text-gray-900'
            }`}
          >
            התחברות
          </button>
          <button
            type="button"
            onClick={() => switchMode('register')}
            className={`py-2 text-xs font-semibold rounded-lg transition-colors ${
              mode === 'register'
                ? 'bg-white text-gray-900 shadow-xs'
                : 'text-gray-600 hover:text-gray-900'
            }`}
          >
            הרשמה
          </button>
        </div>

        {/* Error Alert */}
        {error && (
          <div className="mb-4 bg-red-50 border border-red-200 rounded-xl p-3 flex items-start gap-2 text-xs text-red-700">
            <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
            <span>{error}</span>
          </div>
        )}

        {/* Login / Register Form */}
        <form onSubmit={handleSubmit} className="space-y-4">
          {mode === 'register' && (
            <>
              <Input
                label="שם מלא *"
                type="text"
                value={fullName}
                onChange={(e) => setFullName(e.target.value)}
                required
                placeholder="לדוגמה: ד״ר שרה לוי"
              />
              <Input
                label="תחום התמחות (אופציונלי)"
                type="text"
                value={specialty}
                onChange={(e) => setSpecialty(e.target.value)}
                placeholder="לדוגמה: CBT, חרדה חברתית, ADHD"
              />
            </>
          )}

          <Input
            label="אימייל מטפל/ת *"
            type="email"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            required
            autoComplete="email"
            dir="ltr"
            placeholder="therapist@example.com"
          />
          <Input
            label="סיסמה *"
            type="password"
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            required
            autoComplete={mode === 'login' ? 'current-password' : 'new-password'}
            dir="ltr"
            placeholder="••••••••"
          />

          <Button
            type="submit"
            fullWidth
            loading={submitting}
            disabled={submitting}
            icon={mode === 'login' ? <LogIn className="w-4 h-4" /> : <UserPlus className="w-4 h-4" />}
          >
            {mode === 'login' ? 'כניסה למערכת' : 'הרשמה וכניסה למערכת'}
          </Button>
        </form>
      </Card>
    </div>
  );
}

import { useEffect, useRef, useState } from 'react';
import { Navigate, useLocation } from 'react-router-dom';
import { Clock } from 'lucide-react';
import { useAuthStore } from '@/core/store/useAuthStore';
import { getCurrentTherapist } from '@/core/api/authApi';
import { MainLayout } from '@/components/layout/MainLayout';

const AUTH_STORAGE_KEY = 'therapist-auth';
const PRE_EXPIRY_WARNING_MS = 5 * 60 * 1000;
const EXPIRY_POLL_INTERVAL_MS = 15_000;
const MAX_TIMEOUT_MS = 2_147_483_647;

interface PersistedAuthStorage {
  state?: {
    token?: unknown;
    isAuthenticated?: unknown;
  };
}

function isPersistedAuthCleared(rawValue: string | null): boolean {
  if (!rawValue) {
    return true;
  }

  try {
    const parsed: unknown = JSON.parse(rawValue);
    if (typeof parsed !== 'object' || parsed === null) {
      return false;
    }
    const payload = parsed as PersistedAuthStorage;
    if (!payload.state || typeof payload.state !== 'object') {
      return false;
    }
    return !payload.state.token || payload.state.isAuthenticated === false;
  } catch {
    return false;
  }
}

/**
 * Private Route Guard & Session Lifecycle Manager.
 * Enforces authentication, verifies persisted sessions, tracks token expiry,
 * and synchronizes logout across browser tabs.
 */
export function ProtectedRoute() {
  const isAuthenticated = useAuthStore((state) => state.isAuthenticated);
  const token = useAuthStore((state) => state.token);
  const therapist = useAuthStore((state) => state.therapist);
  const expiresAt = useAuthStore((state) => state.expiresAt);
  const logout = useAuthStore((state) => state.logout);
  const setTherapist = useAuthStore((state) => state.setTherapist);

  const location = useLocation();
  const validatedTokenRef = useRef<string | null>(null);
  const [isExpiringSoon, setIsExpiringSoon] = useState<boolean>(() => {
    if (expiresAt === null) return false;
    const remaining = expiresAt - Date.now();
    return remaining > 0 && remaining < PRE_EXPIRY_WARNING_MS;
  });

  const isExpired = expiresAt !== null && Date.now() >= expiresAt;

  // Auto-logout immediately if hydrated token is already expired
  useEffect(() => {
    if (isAuthenticated && isExpired) {
      logout();
    }
  }, [isAuthenticated, isExpired, logout]);

  // Silent startup verification against GET /therapists/me (once per active token)
  useEffect(() => {
    if (!isAuthenticated || !token || isExpired) {
      validatedTokenRef.current = null;
      return;
    }

    if (validatedTokenRef.current === token) {
      return;
    }

    let mounted = true;
    validatedTokenRef.current = token;

    getCurrentTherapist()
      .then((freshTherapist) => {
        if (!mounted) return;
        const current = useAuthStore.getState();
        if (!current.isAuthenticated || current.token !== token) {
          return;
        }
        setTherapist(
          current.therapist
            ? {
                ...current.therapist,
                ...freshTherapist,
                therapeuticPreferences:
                  freshTherapist.therapeuticPreferences ??
                  current.therapist.therapeuticPreferences,
              }
            : freshTherapist,
        );
      })
      .catch(() => {
        // 401 errors are handled globally by axiosClient's response interceptor
      });

    return () => {
      mounted = false;
    };
  }, [isAuthenticated, token, isExpired, setTherapist]);

  // Pre-expiry warning (< 5 minutes) and automatic logout at expiresAt
  useEffect(() => {
    if (!isAuthenticated || expiresAt === null) {
      setIsExpiringSoon(false);
      return;
    }

    const evaluateExpiry = () => {
      const remaining = expiresAt - Date.now();
      if (remaining <= 0) {
        setIsExpiringSoon(false);
        logout();
        return;
      }
      setIsExpiringSoon(remaining < PRE_EXPIRY_WARNING_MS);
    };

    evaluateExpiry();

    const intervalId = window.setInterval(evaluateExpiry, EXPIRY_POLL_INTERVAL_MS);
    const msUntilExpiry = expiresAt - Date.now();
    const expiryTimeoutId =
      msUntilExpiry > 0 && msUntilExpiry <= MAX_TIMEOUT_MS
        ? window.setTimeout(evaluateExpiry, msUntilExpiry)
        : null;

    const msUntilWarning = msUntilExpiry - PRE_EXPIRY_WARNING_MS;
    const warningTimeoutId =
      msUntilWarning > 0 && msUntilWarning <= MAX_TIMEOUT_MS
        ? window.setTimeout(evaluateExpiry, msUntilWarning)
        : null;

    return () => {
      window.clearInterval(intervalId);
      if (expiryTimeoutId !== null) window.clearTimeout(expiryTimeoutId);
      if (warningTimeoutId !== null) window.clearTimeout(warningTimeoutId);
    };
  }, [isAuthenticated, expiresAt, logout]);

  // Cross-tab logout synchronization via localStorage storage events
  useEffect(() => {
    function handleStorageChange(event: StorageEvent) {
      if (event.key !== null && event.key !== AUTH_STORAGE_KEY) {
        return;
      }
      if (isPersistedAuthCleared(event.newValue)) {
        useAuthStore.getState().logout();
      }
    }

    window.addEventListener('storage', handleStorageChange);
    return () => {
      window.removeEventListener('storage', handleStorageChange);
    };
  }, []);

  if (!isAuthenticated || isExpired) {
    return <Navigate to="/login" state={{ from: location }} replace />;
  }

  return (
    <>
      {isExpiringSoon && (
        <div
          dir="rtl"
          role="status"
          className="bg-status-warning-bg border-b border-status-warning-border px-4 py-2 text-xs text-status-warning-ink flex items-center justify-between gap-3"
        >
          <div className="flex items-center gap-2">
            <Clock className="w-4 h-4 shrink-0" aria-hidden="true" />
            <span>
              תוקף ההתחברות שלך יפוג בעוד מספר דקות. שמור שינויים והתחבר מחדש.
            </span>
          </div>
          <button
            type="button"
            onClick={logout}
            className="font-semibold underline hover:opacity-80 shrink-0"
          >
            התחבר מחדש
          </button>
        </div>
      )}
      <MainLayout therapistName={therapist?.fullName} onLogout={logout} />
    </>
  );
}

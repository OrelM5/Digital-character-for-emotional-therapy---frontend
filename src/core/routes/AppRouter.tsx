import { useEffect } from 'react';
import { BrowserRouter, Routes, Route, Navigate } from 'react-router-dom';
import { WifiOff } from 'lucide-react';
import { ProtectedRoute } from '@/core/routes/ProtectedRoute';
import { NotFoundPage } from '@/core/routes/NotFoundPage';
import { useNetworkStore } from '@/core/store/useNetworkStore';

// Auth
import { LoginPage } from '@/core/auth/LoginPage';
import { TherapistProfilePage } from '@/core/auth/TherapistProfilePage';

// Features (Shalev)
import { PatientsListPage } from '@/features/patients/PatientsListPage';
import { PatientCardPage } from '@/features/patients/PatientCardPage';
import { NewSessionSetupPage } from '@/features/sessions/NewSessionSetupPage';
import { SessionArchivePage } from '@/features/history/SessionArchivePage';

// Live Session (Yishai)
import { LiveControlRoomPage } from '@/live-session/LiveControlRoomPage';

// ── Router ─────────────────────────────────────────────────────────────────
export function AppRouter() {
  const isOnline = useNetworkStore((state) => state.isOnline);
  const setOnline = useNetworkStore((state) => state.setOnline);

  useEffect(() => {
    function handleOnline() {
      setOnline(true);
    }
    function handleOffline() {
      setOnline(false);
    }

    setOnline(typeof navigator !== 'undefined' ? navigator.onLine : true);
    window.addEventListener('online', handleOnline);
    window.addEventListener('offline', handleOffline);

    return () => {
      window.removeEventListener('online', handleOnline);
      window.removeEventListener('offline', handleOffline);
    };
  }, [setOnline]);

  return (
    <BrowserRouter>
      {!isOnline && (
        <div
          dir="rtl"
          role="alert"
          className="bg-status-danger text-white px-4 py-2 text-xs font-medium flex items-center justify-center gap-2"
        >
          <WifiOff className="w-4 h-4 shrink-0" />
          <span>
            אין חיבור לאינטרנט — חלק מהפעולות לא יהיו זמינות עד לחידוש החיבור
          </span>
        </div>
      )}

      <Routes>
        {/* Public */}
        <Route path="/login" element={<LoginPage />} />

        {/* Protected – wrapped in MainLayout */}
        <Route element={<ProtectedRoute />}>
          <Route index element={<Navigate to="/patients" replace />} />
          <Route path="/patients" element={<PatientsListPage />} />
          <Route path="/patients/:patientId" element={<PatientCardPage />} />
          <Route path="/sessions/new" element={<NewSessionSetupPage />} />
          <Route path="/sessions/:sessionId/live" element={<LiveControlRoomPage />} />
          <Route path="/history" element={<SessionArchivePage />} />
          <Route path="/profile" element={<TherapistProfilePage />} />
        </Route>

        {/* 404 Fallback */}
        <Route path="*" element={<NotFoundPage />} />
      </Routes>
    </BrowserRouter>
  );
}

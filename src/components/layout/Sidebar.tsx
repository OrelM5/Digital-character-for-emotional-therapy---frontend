import { useEffect, useState } from 'react';
import { NavLink } from 'react-router-dom';
import {
  Users,
  PlusCircle,
  History,
  User,
  LogOut,
  Heart,
  X,
} from 'lucide-react';
import { Button } from '@/components/ui/Button';

const NAV_ITEMS = [
  { to: '/patients', label: 'מטופלים', icon: Users },
  { to: '/sessions/new', label: 'מפגש חדש', icon: PlusCircle },
  { to: '/history', label: 'היסטוריית מפגשים', icon: History },
  { to: '/profile', label: 'הפרופיל שלי', icon: User },
];

export interface SidebarProps {
  therapistName?: string;
  onLogout?: () => void;
  mobileOpen?: boolean;
  onCloseMobile?: () => void;
}

function SidebarContent({
  therapistName,
  onRequestLogout,
  onCloseMobile,
  showCloseButton = false,
}: {
  therapistName?: string;
  onRequestLogout?: () => void;
  onCloseMobile?: () => void;
  showCloseButton?: boolean;
}) {
  const initial = therapistName ? therapistName.trim().slice(0, 1) : '';

  return (
    <>
      {/* Logo */}
      <div className="p-5 border-b border-gray-200 shrink-0 flex items-center justify-between gap-2">
        <div className="flex items-center gap-3 min-w-0">
          <div className="bg-therapy-medium rounded-xl p-2.5 shrink-0">
            <Heart className="w-5 h-5 text-white" />
          </div>
          <p className="font-bold text-gray-900 text-lg leading-tight truncate">
            מרכז טיפולים
          </p>
        </div>

        {showCloseButton && onCloseMobile && (
          <button
            type="button"
            onClick={onCloseMobile}
            aria-label="סגור תפריט"
            className="md:hidden p-2 rounded-xl text-gray-500 hover:text-gray-900 hover:bg-gray-100 transition-colors shrink-0"
          >
            <X className="w-5 h-5" />
          </button>
        )}
      </div>

      {/* Navigation */}
      <nav aria-label="תפריט ראשי" className="flex-1 overflow-y-auto p-4 space-y-1.5">
        {NAV_ITEMS.map(({ to, label, icon: Icon }) => (
          <NavLink
            key={to}
            to={to}
            onClick={() => onCloseMobile?.()}
            className={({ isActive }) =>
              [
                'flex items-center gap-3 px-4 py-3 rounded-xl text-base transition-colors',
                isActive
                  ? 'bg-therapy-soft text-therapy-strong font-semibold'
                  : 'text-gray-600 hover:bg-gray-50 hover:text-gray-900 font-medium',
              ].join(' ')
            }
          >
            <Icon className="w-5 h-5 shrink-0" />
            <span>{label}</span>
          </NavLink>
        ))}
      </nav>

      {/* User footer */}
      <div className="mt-auto shrink-0 p-4 border-t border-gray-200 space-y-3">
        {therapistName && (
          <div className="flex items-center gap-3 px-2">
            <div className="w-9 h-9 rounded-full bg-gradient-to-br from-therapy-soft to-purple-100 text-therapy-strong font-bold text-sm flex items-center justify-center border border-purple-200 shrink-0">
              {initial}
            </div>
            <div className="min-w-0">
              <p className="text-xs text-gray-500">מחובר כ</p>
              <p className="text-sm font-semibold text-gray-900 truncate">
                {therapistName}
              </p>
            </div>
          </div>
        )}
        {onRequestLogout && (
          <button
            type="button"
            onClick={onRequestLogout}
            className="flex items-center gap-3 px-4 py-2.5 w-full rounded-xl text-base font-medium text-red-600 hover:bg-red-50 transition-colors"
          >
            <LogOut className="w-5 h-5 shrink-0" />
            <span>התנתק</span>
          </button>
        )}
      </div>
    </>
  );
}

export function Sidebar({
  therapistName,
  onLogout,
  mobileOpen = false,
  onCloseMobile,
}: SidebarProps) {
  const [confirmLogoutOpen, setConfirmLogoutOpen] = useState(false);

  useEffect(() => {
    const handleKeyDown = (e: globalThis.KeyboardEvent) => {
      if (e.key !== 'Escape') return;
      if (confirmLogoutOpen) {
        setConfirmLogoutOpen(false);
      } else if (mobileOpen) {
        onCloseMobile?.();
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [confirmLogoutOpen, mobileOpen, onCloseMobile]);

  const handleRequestLogout = () => {
    onCloseMobile?.();
    setConfirmLogoutOpen(true);
  };

  const handleConfirmLogout = () => {
    setConfirmLogoutOpen(false);
    onLogout?.();
  };

  return (
    <>
      {/* Desktop sticky sidebar */}
      <aside className="hidden md:flex w-64 h-screen sticky top-0 shrink-0 bg-white border-l border-gray-200 flex-col shadow-sm">
        <SidebarContent
          therapistName={therapistName}
          onRequestLogout={onLogout ? handleRequestLogout : undefined}
          onCloseMobile={onCloseMobile}
        />
      </aside>

      {/* Mobile slide-over drawer */}
      {mobileOpen && (
        <div
          className="md:hidden fixed inset-0 z-40 flex"
          dir="rtl"
          role="dialog"
          aria-modal="true"
          aria-label="תפריט ניווט"
        >
          <div
            className="fixed inset-0 bg-black/40"
            onClick={() => onCloseMobile?.()}
          />
          <aside className="relative z-50 w-72 max-w-[82vw] h-full bg-white border-l border-gray-200 flex flex-col shadow-xl">
            <SidebarContent
              therapistName={therapistName}
              onRequestLogout={onLogout ? handleRequestLogout : undefined}
              onCloseMobile={onCloseMobile}
              showCloseButton
            />
          </aside>
        </div>
      )}

      {/* Logout Confirmation Modal (rendered outside sidebar so it never clips) */}
      {confirmLogoutOpen && (
        <div
          dir="rtl"
          role="alertdialog"
          aria-modal="true"
          aria-labelledby="logout-dialog-title"
          className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/50 backdrop-blur-xs"
          onClick={() => setConfirmLogoutOpen(false)}
        >
          <div
            className="w-full max-w-sm bg-white rounded-2xl shadow-2xl border border-gray-200 p-6 space-y-5 text-right"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-start justify-between gap-3">
              <div className="flex items-center gap-3">
                <div className="w-11 h-11 rounded-xl bg-red-50 text-red-600 flex items-center justify-center shrink-0">
                  <LogOut className="w-5 h-5" />
                </div>
                <h2 id="logout-dialog-title" className="text-xl font-bold text-gray-900">
                  התנתקות מהמערכת
                </h2>
              </div>
              <button
                type="button"
                onClick={() => setConfirmLogoutOpen(false)}
                aria-label="סגור"
                className="inline-flex items-center justify-center w-9 h-9 rounded-xl border border-gray-200 bg-white text-gray-600 hover:text-gray-900 hover:bg-gray-100 transition-colors shrink-0"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <p className="text-base text-gray-600 leading-relaxed">
              האם להתנתק מהמערכת?
            </p>

            <div className="flex items-center justify-end gap-3 pt-1">
              <Button
                type="button"
                variant="secondary"
                size="md"
                onClick={() => setConfirmLogoutOpen(false)}
              >
                ביטול
              </Button>
              <Button
                type="button"
                variant="danger"
                size="md"
                icon={<LogOut className="w-4 h-4" />}
                onClick={handleConfirmLogout}
              >
                התנתק
              </Button>
            </div>
          </div>
        </div>
      )}
    </>
  );
}

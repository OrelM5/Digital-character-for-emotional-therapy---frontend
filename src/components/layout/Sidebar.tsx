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
import { Modal } from '@/components/ui/Modal';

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
      <div className="px-5 py-4 border-b border-line shrink-0 flex items-center justify-between gap-2">
        <div className="flex items-center gap-3 min-w-0">
          <div className="bg-therapy-medium rounded-lg w-9 h-9 flex items-center justify-center shrink-0">
            <Heart className="w-4 h-4 text-white" aria-hidden="true" />
          </div>
          <p className="font-semibold text-ink text-base leading-tight truncate">
            מרכז טיפולים
          </p>
        </div>

        {showCloseButton && onCloseMobile && (
          <button
            type="button"
            onClick={onCloseMobile}
            aria-label="סגור תפריט"
            className="md:hidden inline-flex items-center justify-center w-10 h-10 rounded-lg text-ink-secondary hover:text-ink hover:bg-surface-muted transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-therapy-medium shrink-0"
          >
            <X className="w-5 h-5" />
          </button>
        )}
      </div>

      {/* Navigation */}
      <nav aria-label="תפריט ראשי" className="flex-1 overflow-y-auto p-3.5 space-y-1">
        {NAV_ITEMS.map(({ to, label, icon: Icon }) => (
          <NavLink
            key={to}
            to={to}
            onClick={() => onCloseMobile?.()}
            className={({ isActive }) =>
              [
                'flex items-center gap-3 px-3.5 py-2.5 rounded-lg text-sm transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-therapy-medium',
                isActive
                  ? 'bg-surface text-therapy-ink font-semibold border border-line shadow-card'
                  : 'text-ink-secondary hover:bg-surface/65 hover:text-ink font-medium border border-transparent',
              ].join(' ')
            }
          >
            <Icon className="w-[18px] h-[18px] shrink-0" aria-hidden="true" />
            <span>{label}</span>
          </NavLink>
        ))}
      </nav>

      {/* User footer */}
      <div className="mt-auto shrink-0 p-3.5 border-t border-line space-y-2.5">
        {therapistName && (
          <div className="flex items-center gap-3 px-2 py-1">
            <div className="w-9 h-9 rounded-full bg-therapy-soft text-therapy-ink font-semibold text-sm flex items-center justify-center border border-therapy-border shrink-0">
              {initial}
            </div>
            <div className="min-w-0">
              <p className="text-xs text-ink-muted">מחובר/ת כ</p>
              <p className="text-sm font-semibold text-ink truncate">
                {therapistName}
              </p>
            </div>
          </div>
        )}
        {onRequestLogout && (
          <button
            type="button"
            onClick={onRequestLogout}
            className="flex items-center gap-3 px-3.5 py-2.5 w-full rounded-lg text-sm font-medium text-ink-secondary hover:text-status-danger-ink hover:bg-status-danger-bg transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-therapy-medium"
          >
            <LogOut className="w-[18px] h-[18px] shrink-0" aria-hidden="true" />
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
    if (!mobileOpen || confirmLogoutOpen) return;
    const handleKeyDown = (e: globalThis.KeyboardEvent) => {
      if (e.key === 'Escape') {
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
      <aside className="hidden md:flex w-64 h-screen sticky top-0 shrink-0 bg-surface-rail border-e border-line flex-col">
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
            className="fixed inset-0 bg-ink/45"
            onClick={() => onCloseMobile?.()}
          />
          <aside className="relative z-50 w-72 max-w-[82vw] h-full bg-surface-rail border-e border-line flex flex-col shadow-elevated">
            <SidebarContent
              therapistName={therapistName}
              onRequestLogout={onLogout ? handleRequestLogout : undefined}
              onCloseMobile={onCloseMobile}
              showCloseButton
            />
          </aside>
        </div>
      )}

      {/* Logout Confirmation Modal */}
      <Modal
        isOpen={confirmLogoutOpen}
        onClose={() => setConfirmLogoutOpen(false)}
        role="alertdialog"
        size="sm"
        title="התנתקות מהמערכת"
        icon={<LogOut className="w-5 h-5" />}
        closeLabel="סגור"
        footer={
          <>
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
          </>
        }
      >
        <p className="text-sm text-ink-secondary leading-relaxed">
          האם להתנתק מהמערכת? ניתן להתחבר שוב בכל עת.
        </p>
      </Modal>
    </>
  );
}

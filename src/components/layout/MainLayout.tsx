import { useState } from 'react';
import { Outlet } from 'react-router-dom';
import { Menu, Heart } from 'lucide-react';
import { Sidebar } from './Sidebar';

export interface MainLayoutProps {
  therapistName?: string;
  onLogout?: () => void;
}

export function MainLayout({ therapistName, onLogout }: MainLayoutProps) {
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

  return (
    <div
      className="flex flex-col md:flex-row min-h-screen md:h-screen md:overflow-hidden bg-canvas text-ink"
      dir="rtl"
    >
      {/* Mobile top bar */}
      <header className="md:hidden sticky top-0 z-30 bg-surface-rail border-b border-line px-4 py-2.5 flex items-center justify-between gap-3 shrink-0">
        <button
          type="button"
          onClick={() => setMobileMenuOpen(true)}
          aria-label="פתח תפריט"
          className="inline-flex items-center justify-center w-11 h-11 rounded-xl text-ink hover:bg-surface-muted transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-therapy-medium"
        >
          <Menu className="w-5 h-5" />
        </button>

        <div className="flex items-center gap-2.5">
          <div className="bg-therapy-medium rounded-lg w-8 h-8 flex items-center justify-center shrink-0">
            <Heart className="w-4 h-4 text-white" aria-hidden="true" />
          </div>
          <span className="font-semibold text-ink text-base">מרכז טיפולים</span>
        </div>

        <div className="w-11" aria-hidden="true" />
      </header>

      <Sidebar
        therapistName={therapistName}
        onLogout={onLogout}
        mobileOpen={mobileMenuOpen}
        onCloseMobile={() => setMobileMenuOpen(false)}
      />

      <main className="flex-1 min-w-0 overflow-y-auto">
        <div className="max-w-6xl mx-auto p-4 sm:p-6 lg:p-8">
          <Outlet />
        </div>
      </main>
    </div>
  );
}

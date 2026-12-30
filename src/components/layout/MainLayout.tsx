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
      className="flex flex-col md:flex-row min-h-screen md:h-screen md:overflow-hidden bg-gray-50"
      dir="rtl"
    >
      {/* Mobile top bar */}
      <header className="md:hidden sticky top-0 z-30 bg-white border-b border-gray-200 px-4 py-3 flex items-center justify-between gap-3 shrink-0">
        <button
          type="button"
          onClick={() => setMobileMenuOpen(true)}
          aria-label="פתח תפריט"
          className="p-2 rounded-xl text-gray-700 hover:bg-gray-100 transition-colors"
        >
          <Menu className="w-6 h-6" />
        </button>

        <div className="flex items-center gap-2.5">
          <div className="bg-therapy-medium rounded-lg p-1.5">
            <Heart className="w-4 h-4 text-white" />
          </div>
          <span className="font-bold text-gray-900 text-base">מרכז טיפולים</span>
        </div>

        <div className="w-10" aria-hidden="true" />
      </header>

      <Sidebar
        therapistName={therapistName}
        onLogout={onLogout}
        mobileOpen={mobileMenuOpen}
        onCloseMobile={() => setMobileMenuOpen(false)}
      />

      <main className="flex-1 min-w-0 overflow-y-auto">
        <div className="max-w-6xl mx-auto p-4 sm:p-6">
          <Outlet />
        </div>
      </main>
    </div>
  );
}

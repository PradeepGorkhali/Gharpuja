import React from 'react';
import {
  Bell,
  CalendarCheck,
  Download,
  Languages,
  ListFilter,
  LogOut,
  MapPin,
  ShieldCheck,
  UserPlus,
} from 'lucide-react';
import { useI18n } from '../lib/i18n.jsx';

export function Navbar({
  currentView,
  onSelectView,
  user,
  isAdmin,
  authLoading,
  onSignIn,
  onSignOut,
  pendingRequestCount,
  unreadNotificationCount,
  onOpenNotifications,
  showInstallButton,
  onInstallApp,
  installInstructionsOpen,
  onDismissInstallInstructions,
}) {
  const { lang, toggleLang, t } = useI18n();

  const navItems = [
    { id: 'map', label: t.navNearbyMap },
    { id: 'directory', label: t.navVedicPandits },
    { id: 'bookings', label: t.navPujaBookings },
    { id: 'pandit-portal', label: t.navPanditSeva },
    ...(isAdmin ? [{ id: 'admin', label: t.navAdmin }] : []),
  ];

  return (
    <>
      {showInstallButton && (
        <div className="fixed bottom-16 md:bottom-4 right-3 z-[60]">
          {installInstructionsOpen && (
            <div
              id="install-app-instructions"
              role="status"
              aria-live="polite"
              className="absolute bottom-full right-0 mb-2 w-72 max-w-[calc(100vw-1.5rem)] rounded-2xl border border-amber-300 bg-[#FFFDF7] p-4 text-xs text-stone-800 shadow-xl"
            >
              <div className="flex items-start gap-3">
                <p className="flex-1">{t.installAppInstructions}</p>
                <button
                  type="button"
                  onClick={onDismissInstallInstructions}
                  aria-label={t.close}
                  className="text-red-800 font-semibold"
                >
                  {t.close}
                </button>
              </div>
            </div>
          )}
          <button
            type="button"
            onClick={onInstallApp}
            aria-label={t.installApp}
            aria-expanded={installInstructionsOpen}
            aria-controls="install-app-instructions"
            className="inline-flex items-center gap-2 min-h-[42px] px-4 rounded-full border border-red-900 bg-red-800 text-amber-50 text-sm font-semibold shadow-lg hover:bg-red-900 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-red-800"
          >
            <Download className="w-4 h-4" aria-hidden="true" />
            <span>{t.installApp}</span>
          </button>
        </div>
      )}

      <header className="sticky top-0 z-40 bg-[#FFF8EB]/95 backdrop-blur-md border-b border-amber-300/80 border-t-4 border-t-red-800">
        <div className="max-w-7xl mx-auto px-3 sm:px-6 h-14 flex items-center justify-between gap-2 sm:gap-8">
          <button
            type="button"
            onClick={() => onSelectView('map')}
            className="font-display text-lg sm:text-2xl font-bold tracking-tight text-red-900 whitespace-nowrap shrink-0 focus-visible:outline-2 focus-visible:outline-red-800 rounded"
          >
            ॐ GharmaPuja
          </button>

          <nav className="hidden md:flex items-center gap-6 text-sm font-medium">
            {navItems.map((item) => {
              const isActive = currentView === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => onSelectView(item.id)}
                  className={`whitespace-nowrap shrink-0 py-1.5 border-b-2 transition-colors ${
                    isActive
                      ? 'border-red-800 text-red-900 font-semibold'
                      : 'border-transparent text-stone-700 hover:text-red-800 hover:border-amber-400'
                  }`}
                >
                  {item.label}
                  {item.id === 'pandit-portal' && pendingRequestCount > 0 && (
                    <span className="ml-1.5 text-xs font-mono font-semibold text-red-800 tabular-nums">
                      ({pendingRequestCount})
                    </span>
                  )}
                </button>
              );
            })}
          </nav>

          <div className="flex items-center gap-1.5 sm:gap-2.5 shrink-0">
            <button
              type="button"
              onClick={toggleLang}
              aria-label={t.langSwapAria}
              title={t.langSwapAria}
              className="inline-flex items-center gap-1 px-2 sm:px-2.5 py-1.5 rounded-xl bg-amber-100/90 hover:bg-amber-200 border border-amber-300 text-xs font-semibold text-red-950 transition-colors whitespace-nowrap shrink-0 min-h-[38px]"
            >
              <Languages className="w-3.5 h-3.5 text-red-800 shrink-0" aria-hidden="true" />
              <span>{lang === 'en' ? 'नेपाली' : 'EN'}</span>
            </button>

            {authLoading ? (
              <span className="text-xs text-stone-600 whitespace-nowrap shrink-0">
                {t.loading}
              </span>
            ) : user ? (
              <div className="flex items-center gap-1.5 sm:gap-2">
                <button
                  type="button"
                  onClick={onOpenNotifications}
                  aria-label={`${t.openNotifications} (${unreadNotificationCount})`}
                  className="relative min-w-[38px] min-h-[38px] px-2 flex items-center justify-center gap-1 rounded-xl bg-white border border-amber-300 text-red-900 hover:bg-amber-50 transition-colors shrink-0"
                >
                  <Bell className="w-4 h-4" aria-hidden="true" />
                  {unreadNotificationCount > 0 && (
                    <span className="text-[11px] font-mono font-bold text-red-800 tabular-nums">
                      {unreadNotificationCount}
                    </span>
                  )}
                </button>

                <button
                  type="button"
                  onClick={() => onSelectView('bookings')}
                  className="hidden sm:flex items-center gap-2 min-h-[38px] px-1.5 rounded-xl hover:bg-amber-100/70 transition-colors"
                  title={t.myAccountData}
                >
                  {user.photoURL ? (
                    <img
                      src={user.photoURL}
                      alt={user.displayName || 'User'}
                      referrerPolicy="no-referrer"
                      className="w-7 h-7 rounded-full object-cover border-2 border-amber-400 shrink-0"
                    />
                  ) : (
                    <div className="w-7 h-7 rounded-full bg-amber-200 text-red-900 border border-amber-400 flex items-center justify-center text-xs font-bold shrink-0">
                      {(user.displayName || user.email || 'U').slice(0, 1).toUpperCase()}
                    </div>
                  )}
                  <span className="text-xs font-medium text-stone-800 max-w-[100px] truncate">
                    {user.displayName || user.email}
                  </span>
                </button>

                <button
                  type="button"
                  onClick={onSignOut}
                  className="inline-flex items-center gap-1.5 px-2.5 sm:px-3 py-1.5 text-xs font-medium text-red-900 bg-white border border-amber-300 rounded-xl hover:bg-amber-50 transition-colors whitespace-nowrap shrink-0 min-h-[38px]"
                  title={t.signOut}
                >
                  <LogOut className="w-3.5 h-3.5" aria-hidden="true" />
                  <span className="hidden sm:inline">{t.signOut}</span>
                </button>
              </div>
            ) : (
              <button
                type="button"
                onClick={onSignIn}
                className="px-3 sm:px-4 py-1.5 text-xs sm:text-sm font-semibold text-amber-50 bg-red-800 rounded-xl hover:bg-red-900 transition-colors whitespace-nowrap shrink-0 min-h-[38px] shadow-sm border border-red-900"
              >
                {t.signInWithGmail}
              </button>
            )}
          </div>
        </div>
      </header>

      <nav
        aria-label="Mobile Navigation"
        className="md:hidden fixed bottom-0 left-0 right-0 z-40 bg-[#FFF8EB]/95 backdrop-blur-md border-t border-amber-300"
      >
        <div className={`grid items-center h-14 ${isAdmin ? 'grid-cols-5' : 'grid-cols-4'}`}>
          <button
            type="button"
            onClick={() => onSelectView('map')}
            className={`flex flex-col items-center justify-center min-h-[44px] py-1 transition-colors ${
              currentView === 'map' ? 'text-red-800 font-semibold' : 'text-stone-600'
            }`}
          >
            <MapPin className="w-5 h-5" aria-hidden="true" />
            <span className="text-[10px] mt-0.5 whitespace-nowrap">{t.navMobileNearby}</span>
          </button>

          <button
            type="button"
            onClick={() => onSelectView('directory')}
            className={`flex flex-col items-center justify-center min-h-[44px] py-1 transition-colors ${
              currentView === 'directory' ? 'text-red-800 font-semibold' : 'text-stone-600'
            }`}
          >
            <ListFilter className="w-5 h-5" aria-hidden="true" />
            <span className="text-[10px] mt-0.5 whitespace-nowrap">{t.navMobilePandits}</span>
          </button>

          <button
            type="button"
            onClick={() => onSelectView('bookings')}
            className={`flex flex-col items-center justify-center min-h-[44px] py-1 transition-colors ${
              currentView === 'bookings' ? 'text-red-800 font-semibold' : 'text-stone-600'
            }`}
          >
            <CalendarCheck className="w-5 h-5" aria-hidden="true" />
            <span className="text-[10px] mt-0.5 whitespace-nowrap">{t.navMobileBookings}</span>
          </button>

          <button
            type="button"
            onClick={() => onSelectView('pandit-portal')}
            className={`relative flex flex-col items-center justify-center min-h-[44px] py-1 transition-colors ${
              currentView === 'pandit-portal' ? 'text-red-800 font-semibold' : 'text-stone-600'
            }`}
          >
            <UserPlus className="w-5 h-5" aria-hidden="true" />
            <span className="text-[10px] mt-0.5 whitespace-nowrap">
              {t.navMobileSeva}
              {pendingRequestCount > 0 ? ` (${pendingRequestCount})` : ''}
            </span>
          </button>

          {isAdmin && (
            <button
              type="button"
              onClick={() => onSelectView('admin')}
              className={`flex flex-col items-center justify-center min-h-[44px] py-1 transition-colors ${
                currentView === 'admin' ? 'text-red-800 font-semibold' : 'text-stone-600'
              }`}
            >
              <ShieldCheck className="w-5 h-5" aria-hidden="true" />
              <span className="text-[10px] mt-0.5 whitespace-nowrap">{t.navMobileAdmin}</span>
            </button>
          )}
        </div>
      </nav>
    </>
  );
}

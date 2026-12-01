import React, { useEffect, useState } from 'react';
import {
  Bell,
  BookMarked,
  BookOpen,
  CalendarCheck,
  Download,
  Languages,
  ListFilter,
  LogOut,
  MapPin,
  ShieldCheck,
  Sparkles,
  UserPlus,
  X,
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
  bhajanControlTargetRef,
}) {
  const { lang, toggleLang, t } = useI18n();
  const [installPrompt, setInstallPrompt] = useState(null);
  const [appInstalled, setAppInstalled] = useState(
    () =>
      window.matchMedia?.('(display-mode: standalone)').matches === true ||
      window.navigator.standalone === true
  );
  const [showInstallHelp, setShowInstallHelp] = useState(false);

  const navItems = [
    { id: 'map', label: t.navNearbyMap },
    { id: 'directory', label: t.navVedicPandits },
    { id: 'horoscope', label: t.navHoroscope },
    { id: 'blog', label: t.navBlog },
    { id: 'karmakanda', label: t.navKarmakanda },
    { id: 'pandit-portal', label: t.navPanditSeva },
    ...(isAdmin ? [{ id: 'admin', label: t.navAdmin }] : []),
  ];

  useEffect(() => {
    const handleBeforeInstallPrompt = (event) => {
      event.preventDefault();
      setInstallPrompt(event);
    };
    const handleAppInstalled = () => {
      setAppInstalled(true);
      setInstallPrompt(null);
      setShowInstallHelp(false);
    };

    window.addEventListener('beforeinstallprompt', handleBeforeInstallPrompt);
    window.addEventListener('appinstalled', handleAppInstalled);
    return () => {
      window.removeEventListener('beforeinstallprompt', handleBeforeInstallPrompt);
      window.removeEventListener('appinstalled', handleAppInstalled);
    };
  }, []);

  const handleInstall = async () => {
    if (!installPrompt) {
      setShowInstallHelp(true);
      return;
    }

    const prompt = installPrompt;
    setInstallPrompt(null);
    try {
      await prompt.prompt();
      const choice = await prompt.userChoice;
      if (choice?.outcome === 'accepted') setAppInstalled(true);
    } catch (error) {
      console.error('Could not open the app install prompt:', error);
      setShowInstallHelp(true);
    }
  };

  return (
    <>
      <header className="sticky top-0 z-40 bg-[#fff8f1]/95 backdrop-blur-md border-b border-amber-200/80 shadow-sm">
        <div className="max-w-7xl mx-auto px-3 sm:px-6 h-16 flex items-center justify-between gap-2 sm:gap-8">
          <button
            type="button"
            onClick={() => onSelectView('map')}
            className="font-display text-lg sm:text-2xl font-bold tracking-tight text-red-900 whitespace-nowrap shrink-0 focus-visible:outline-2 focus-visible:outline-red-800 rounded"
          >
            ॐ Purohitbaaje
          </button>

          <nav className="hidden lg:flex items-center gap-1 xl:gap-6 text-xs xl:text-sm font-medium">
            {navItems.map((item) => {
              const isActive = currentView === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => onSelectView(item.id)}
                  className={`whitespace-nowrap shrink-0 py-1.5 border-b-2 transition-colors ${
                    isActive
                      ? 'border-amber-500 text-red-950 font-semibold'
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
            <div
              ref={bhajanControlTargetRef}
              className={currentView === 'map' ? 'hidden' : 'inline-flex'}
            />
            {!appInstalled && (
              <button
                type="button"
                onClick={() => void handleInstall()}
                aria-label={t.installApp}
                title={t.installApp}
                className="inline-flex items-center gap-1.5 px-2 sm:px-2.5 py-1.5 rounded-xl bg-amber-100/90 hover:bg-amber-200 border border-amber-300 text-xs font-semibold text-red-950 transition-colors whitespace-nowrap shrink-0 min-h-[38px]"
              >
                <Download className="w-4 h-4 text-red-800 shrink-0" aria-hidden="true" />
                <span className="hidden xl:inline">{t.installApp}</span>
              </button>
            )}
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
                  className="hidden sm:inline-flex items-center justify-center gap-1.5 min-h-[38px] px-3 rounded-xl bg-white border border-amber-300 text-xs font-medium text-red-900 hover:bg-amber-50 transition-colors whitespace-nowrap"
                >
                  <CalendarCheck className="w-4 h-4" aria-hidden="true" />
                  <span>{t.navPujaBookings}</span>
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

      {showInstallHelp && (
        <div
          className="fixed inset-0 z-[70] bg-red-950/55 backdrop-blur-[2px] flex items-center justify-center p-4"
          onClick={() => setShowInstallHelp(false)}
        >
          <section
            role="dialog"
            aria-modal="true"
            aria-labelledby="install-help-title"
            onClick={(event) => event.stopPropagation()}
            className="w-full max-w-md bg-white border-2 border-amber-300 rounded-2xl shadow-2xl p-5 sm:p-6"
          >
            <div className="flex items-start justify-between gap-4">
              <div>
                <h2 id="install-help-title" className="font-display text-xl font-semibold text-red-950">
                  {t.installInstructionsTitle}
                </h2>
                <p className="text-sm text-stone-700 mt-2">{t.installInstructionsBrowser}</p>
                <p className="text-sm text-stone-700 mt-2">{t.installInstructionsApple}</p>
              </div>
              <button
                type="button"
                onClick={() => setShowInstallHelp(false)}
                aria-label={t.close}
                className="min-w-[38px] min-h-[38px] inline-flex items-center justify-center rounded-xl text-red-900 hover:bg-amber-100"
              >
                <X className="w-5 h-5" aria-hidden="true" />
              </button>
            </div>
          </section>
        </div>
      )}

      <nav
        aria-label="Mobile Navigation"
        className="lg:hidden fixed bottom-0 left-0 right-0 z-40 bg-[#fff8f1]/95 backdrop-blur-md border-t border-amber-200 shadow-sm"
      >
        <div className={`grid items-center h-14 ${isAdmin ? 'grid-cols-8' : 'grid-cols-7'}`}>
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
            onClick={() => onSelectView('horoscope')}
            className={`flex flex-col items-center justify-center min-h-[44px] py-1 transition-colors ${
              currentView === 'horoscope' ? 'text-red-800 font-semibold' : 'text-stone-600'
            }`}
          >
            <Sparkles className="w-5 h-5" aria-hidden="true" />
            <span className="text-[10px] mt-0.5 whitespace-nowrap">{t.navMobileHoroscope}</span>
          </button>

          <button
            type="button"
            onClick={() => onSelectView('blog')}
            className={`flex flex-col items-center justify-center min-h-[44px] py-1 transition-colors ${
              currentView === 'blog' ? 'text-red-800 font-semibold' : 'text-stone-600'
            }`}
          >
            <BookOpen className="w-5 h-5" aria-hidden="true" />
            <span className="text-[10px] mt-0.5 whitespace-nowrap">{t.navMobileBlog}</span>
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
            onClick={() => onSelectView('karmakanda')}
            className={`flex flex-col items-center justify-center min-h-[44px] py-1 transition-colors ${
              currentView === 'karmakanda' ? 'text-red-800 font-semibold' : 'text-stone-600'
            }`}
          >
            <BookMarked className="w-5 h-5" aria-hidden="true" />
            <span className="text-[10px] mt-0.5 whitespace-nowrap">{t.navMobileKarmakanda}</span>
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

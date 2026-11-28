import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { onAuthStateChanged } from 'firebase/auth';
import { Bell, MapPin, Phone, UserPlus, X } from 'lucide-react';
import { AdminPanelView } from './components/AdminPanelView.jsx';
import { BookingModal } from './components/BookingModal.jsx';
import { ErrorBoundary } from './components/ErrorBoundary.jsx';
import { MyBookingsView } from './components/MyBookingsView.jsx';
import { Navbar } from './components/Navbar.jsx';
import { NotificationsDrawer } from './components/NotificationsDrawer.jsx';
import { PanditListView } from './components/PanditListView.jsx';
import { PanditMap } from './components/PanditMap.jsx';
import { PanditPortalView } from './components/PanditPortalView.jsx';
import { PanditSummarySheet } from './components/PanditSummarySheet.jsx';
import { PanditAvatar } from './components/PanditAvatar.jsx';
import { ADMIN_EMAIL } from './constants.js';
import { apiRequest, DATA_REFRESH_EVENT, triggerDataRefresh } from './lib/api.js';
import { auth, signInWithGoogle, signOutUser } from './lib/firebase.js';
import { playNotificationSound, prepareNotificationSound } from './lib/notificationSound.js';
import {
  getPushEnabledPreference,
  isPushNotificationsSupported,
  pushNotificationsConfigured,
  registerPushNotifications,
  unregisterPushNotifications,
} from './lib/pushNotifications.js';
import {
  calculateDistanceKm,
  DEFAULT_MAP_CENTER,
  formatDistance,
  getBestAvailablePosition,
} from './lib/geo.js';
import { LanguageProvider, translateService, useI18n } from './lib/i18n.jsx';

const NOTIFICATION_SOUND_STORAGE_KEY = 'gharmapuja_notification_sound';

function GharmaPujaApp() {
  const { lang, t } = useI18n();
  const [currentView, setCurrentView] = useState('map');
  const [user, setUser] = useState(null);
  const [authLoading, setAuthLoading] = useState(true);
  const [userProfile, setUserProfile] = useState(null);
  const [authError, setAuthError] = useState(null);
  const [dbWarning, setDbWarning] = useState(null);
  const [pushEnabled, setPushEnabled] = useState(getPushEnabledPreference);
  const [pushSupported, setPushSupported] = useState(null);
  const [pushBusy, setPushBusy] = useState(false);
  const [pushError, setPushError] = useState('');
  const pushSyncedUserRef = useRef('');
  const [isAndroidDevice, setIsAndroidDevice] = useState(false);
  const [isAppInstalled, setIsAppInstalled] = useState(false);
  const [installPrompt, setInstallPrompt] = useState(null);
  const [installInstructionsOpen, setInstallInstructionsOpen] = useState(false);

  const [userLocation, setUserLocation] = useState(DEFAULT_MAP_CENTER);
  const [hasUserGps, setHasUserGps] = useState(false);
  const [locatingGps, setLocatingGps] = useState(false);
  const [gpsError, setGpsError] = useState(null);
  const [locateTrigger, setLocateTrigger] = useState(0);
  const [focusLocation, setFocusLocation] = useState(null);

  const [availablePandits, setAvailablePandits] = useState([]);
  const [myPanditProfile, setMyPanditProfile] = useState(null);
  const [selectedPandit, setSelectedPandit] = useState(null);
  const [bookingTargetPandit, setBookingTargetPandit] = useState(null);

  const [userBookings, setUserBookings] = useState([]);
  const [bookingsLoading, setBookingsLoading] = useState(false);
  const [panditRequests, setPanditRequests] = useState([]);

  const [notifications, setNotifications] = useState([]);
  const [notificationsOpen, setNotificationsOpen] = useState(false);
  const [toastNotification, setToastNotification] = useState(null);
  const [notificationSoundEnabled, setNotificationSoundEnabled] = useState(() => {
    try {
      return window.localStorage.getItem(NOTIFICATION_SOUND_STORAGE_KEY) !== 'false';
    } catch (error) {
      console.warn('Could not read notification sound preference:', error);
      return true;
    }
  });
  const seenNotificationIdsRef = useRef(new Set());
  const initialNotificationsLoadedRef = useRef(false);

  const isAdmin = Boolean(
    user && user.email && user.email.toLowerCase() === ADMIN_EMAIL.toLowerCase()
  );

  useEffect(() => {
    const standalone =
      window.matchMedia('(display-mode: standalone)').matches ||
      window.navigator.standalone === true;
    setIsAndroidDevice(/Android/i.test(window.navigator.userAgent));
    setIsAppInstalled(standalone);

    const handleBeforeInstallPrompt = (event) => {
      event.preventDefault();
      setInstallPrompt(event);
    };
    const handleAppInstalled = () => {
      setIsAppInstalled(true);
      setInstallPrompt(null);
      setInstallInstructionsOpen(false);
    };

    window.addEventListener('beforeinstallprompt', handleBeforeInstallPrompt);
    window.addEventListener('appinstalled', handleAppInstalled);
    return () => {
      window.removeEventListener('beforeinstallprompt', handleBeforeInstallPrompt);
      window.removeEventListener('appinstalled', handleAppInstalled);
    };
  }, []);

  const handleInstallApp = useCallback(async () => {
    if (!installPrompt) {
      setInstallInstructionsOpen(true);
      return;
    }

    try {
      await installPrompt.prompt();
      const choice = await installPrompt.userChoice;
      if (choice.outcome === 'accepted') setIsAppInstalled(true);
      setInstallPrompt(null);
    } catch (error) {
      console.error('Could not open the app install prompt:', error);
      setInstallPrompt(null);
      setInstallInstructionsOpen(true);
    }
  }, [installPrompt]);

  useEffect(() => {
    let active = true;
    isPushNotificationsSupported()
      .then((supported) => {
        if (active) setPushSupported(supported);
      })
      .catch((error) => {
        console.warn('Could not check push notification support:', error);
        if (active) setPushSupported(false);
      });
    return () => {
      active = false;
    };
  }, []);

  useEffect(() => {
    if (!user?.uid || !pushEnabled || !pushSupported) return;
    if (window.Notification.permission !== 'granted') {
      setPushEnabled(false);
      return;
    }
    if (pushSyncedUserRef.current === user.uid) return;

    let active = true;
    pushSyncedUserRef.current = user.uid;
    registerPushNotifications()
      .catch((error) => {
        console.error('Could not refresh push notification registration:', error);
        if (active) setPushError(t.pushNotificationsFailed);
      });
    return () => {
      active = false;
    };
  }, [user?.uid, pushEnabled, pushSupported, t]);

  useEffect(() => {
    if (!user || new URLSearchParams(window.location.search).get('notifications') !== '1') {
      return;
    }

    setNotificationsOpen(true);
    const url = new URL(window.location.href);
    url.searchParams.delete('notifications');
    window.history.replaceState(window.history.state, '', `${url.pathname}${url.search}${url.hash}`);
  }, [user]);

  const requestUserGps = useCallback(async (userInitiated = false) => {
    if (userInitiated) {
      setLocatingGps(true);
      setGpsError(null);
    }
    const result = await getBestAvailablePosition();
    if (userInitiated) {
      setLocatingGps(false);
    }

    if (result.ok) {
      setUserLocation(result.coords);
      setHasUserGps(true);
      setGpsError(null);
      setFocusLocation({ ...result.coords });
      setLocateTrigger((c) => c + 1);
    } else if (userInitiated) {
      setGpsError(result.message);
    }
  }, []);

  const handleSetManualLocation = useCallback((coords) => {
    setUserLocation(coords);
    setHasUserGps(true);
    setGpsError(null);
    setFocusLocation({ ...coords });
    setLocateTrigger((c) => c + 1);
  }, []);

  useEffect(() => {
    void requestUserGps(false);
  }, [requestUserGps]);

  const checkDbHealth = useCallback(async (forceRetry = false) => {
    try {
      const health = await apiRequest(forceRetry ? '/api/health?retry=1' : '/api/health');
      if (health?.database === 'connected') {
        setDbWarning(null);
        return true;
      }
      if (health?.error) {
        setDbWarning(health.error);
      }
      return false;
    } catch {
      return false;
    }
  }, []);

  const fetchPublicPandits = useCallback(async () => {
    try {
      const res = await apiRequest('/api/pandits');
      setAvailablePandits(res.pandits || []);
      setDbWarning(null);
    } catch (err) {
      if (err?.status === 503) {
        setDbWarning(err.message);
      }
    }
  }, []);

  const fetchAuthenticatedData = useCallback(async (activeUser) => {
    if (!activeUser) {
      setMyPanditProfile(null);
      setUserBookings([]);
      setPanditRequests([]);
      setNotifications([]);
      return;
    }

    try {
      const [panditRes, myBookingsRes, incomingRes, notifRes] = await Promise.all([
        apiRequest('/api/pandits/me', { authRequired: true }),
        apiRequest('/api/bookings/mine', { authRequired: true }),
        apiRequest('/api/bookings/incoming', { authRequired: true }),
        apiRequest('/api/notifications', { authRequired: true }),
      ]);

      setMyPanditProfile(panditRes.pandit || null);
      setUserBookings(myBookingsRes.bookings || []);
      setPanditRequests(incomingRes.bookings || []);

      const list = notifRes.notifications || [];
      if (!initialNotificationsLoadedRef.current) {
        list.forEach((n) => seenNotificationIdsRef.current.add(n.id));
        initialNotificationsLoadedRef.current = true;
      } else {
        const newlyArrived = list.find(
          (n) => !n.isRead && !seenNotificationIdsRef.current.has(n.id)
        );
        list.forEach((n) => seenNotificationIdsRef.current.add(n.id));
        if (newlyArrived) {
          setToastNotification(newlyArrived);
          if (notificationSoundEnabled && document.visibilityState === 'visible') {
            void playNotificationSound();
          }
        }
      }
      setNotifications(list);
      setDbWarning(null);
    } catch (err) {
      if (err?.status === 503) {
        setDbWarning(err.message);
      } else {
        console.error('Could not refresh user data:', err);
      }
    } finally {
      setBookingsLoading(false);
    }
  }, [notificationSoundEnabled]);

  // Listen to Firebase Auth state & sync profile in MongoDB
  useEffect(() => {
    const unsub = onAuthStateChanged(auth, async (nextUser) => {
      setUser(nextUser);
      setAuthLoading(false);
      seenNotificationIdsRef.current.clear();
      initialNotificationsLoadedRef.current = false;

      if (!nextUser) {
        setUserProfile(null);
        setMyPanditProfile(null);
        setUserBookings([]);
        setPanditRequests([]);
        setNotifications([]);
        setCurrentView((prev) => (prev === 'admin' ? 'map' : prev));
        return;
      }

      setBookingsLoading(true);
      const dbOk = await checkDbHealth(false);
      if (!dbOk) {
        setBookingsLoading(false);
        return;
      }

      try {
        const syncRes = await apiRequest('/api/users/sync', {
          method: 'POST',
          authRequired: true,
          body: {
            displayName: nextUser.displayName || nextUser.email || 'User',
            photoURL: nextUser.photoURL || '',
          },
        });
        setUserProfile(syncRes.user || null);
      } catch (err) {
        if (err?.status === 503) {
          setDbWarning(err.message);
        }
      }
      await fetchAuthenticatedData(nextUser);
    });

    return () => unsub();
  }, [checkDbHealth, fetchAuthenticatedData]);

  // Initial load + event-driven & periodic refresh from MongoDB API
  useEffect(() => {
    const syncAll = async (retryOnDisconnect = false) => {
      const dbOk = await checkDbHealth(retryOnDisconnect);
      if (!dbOk) return;

      await fetchPublicPandits();
      if (auth.currentUser) {
        try {
          const syncRes = await apiRequest('/api/users/sync', {
            method: 'POST',
            authRequired: true,
            body: {
              displayName:
                auth.currentUser.displayName || auth.currentUser.email || 'User',
              photoURL: auth.currentUser.photoURL || '',
            },
          });
          setUserProfile(syncRes.user || null);
        } catch {
          // Ignore sync error here; fetchAuthenticatedData handles 503 if any
        }
        await fetchAuthenticatedData(auth.currentUser);
      }
    };

    void syncAll(false);

    const refreshHandler = () => {
      void syncAll(true);
    };
    window.addEventListener(DATA_REFRESH_EVENT, refreshHandler);

    const interval = setInterval(() => {
      void syncAll(false);
    }, 20000);

    return () => {
      window.removeEventListener(DATA_REFRESH_EVENT, refreshHandler);
      clearInterval(interval);
    };
  }, [checkDbHealth, fetchPublicPandits, fetchAuthenticatedData]);

  // Keep selectedPandit synced with updated list
  useEffect(() => {
    if (!selectedPandit) return;
    const updated = availablePandits.find((p) => p.uid === selectedPandit.uid);
    if (updated) {
      setSelectedPandit(updated);
    }
  }, [availablePandits, selectedPandit]);

  useEffect(() => {
    if (!toastNotification) return;
    const timer = setTimeout(() => setToastNotification(null), 6000);
    return () => clearTimeout(timer);
  }, [toastNotification]);

  const handleSignIn = async () => {
    setAuthError(null);
    try {
      await signInWithGoogle();
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Google Sign-In failed.';
      if (!msg.includes('popup-closed-by-user')) {
        setAuthError(t.authErrorPopup);
      }
    }
  };

  const handleToggleNotificationSound = () => {
    const nextEnabled = !notificationSoundEnabled;
    setNotificationSoundEnabled(nextEnabled);
    try {
      window.localStorage.setItem(NOTIFICATION_SOUND_STORAGE_KEY, String(nextEnabled));
    } catch (error) {
      console.warn('Could not save notification sound preference:', error);
    }
    if (nextEnabled) {
      void prepareNotificationSound();
    }
  };

  const handleTogglePushNotifications = async () => {
    setPushBusy(true);
    setPushError('');
    try {
      if (pushEnabled) {
        await unregisterPushNotifications();
        setPushEnabled(false);
        pushSyncedUserRef.current = '';
      } else {
        await registerPushNotifications({ requestPermission: true });
        pushSyncedUserRef.current = user?.uid || '';
        setPushEnabled(true);
      }
    } catch (error) {
      console.error('Could not update push notification preference:', error);
      if (pushEnabled) {
        setPushEnabled(false);
        pushSyncedUserRef.current = '';
      } else {
        setPushError(
          error?.code === 'push/permission-denied'
            ? t.pushPermissionDenied
            : t.pushNotificationsFailed
        );
      }
    } finally {
      setPushBusy(false);
    }
  };

  const handleSignOut = async () => {
    if (pushEnabled) {
      try {
        await unregisterPushNotifications();
      } catch (error) {
        console.error('Could not unregister push notifications before sign-out:', error);
      }
      setPushEnabled(false);
      pushSyncedUserRef.current = '';
    }
    await signOutUser();
  };

  const liveGpsPandits = useMemo(() => {
    return availablePandits
      .filter((p) => p.gpsEnabled && Number.isFinite(p.lat) && Number.isFinite(p.lng))
      .sort((a, b) => {
        const distA = calculateDistanceKm(userLocation.lat, userLocation.lng, a.lat, a.lng);
        const distB = calculateDistanceKm(userLocation.lat, userLocation.lng, b.lat, b.lng);
        return distA - distB;
      });
  }, [availablePandits, userLocation]);

  const pendingRequestCount = useMemo(
    () => panditRequests.filter((r) => r.status === 'pending').length,
    [panditRequests]
  );

  const unreadNotificationCount = useMemo(
    () => notifications.filter((n) => !n.isRead).length,
    [notifications]
  );

  const handleSelectPanditFromMap = useCallback((pandit) => {
    setSelectedPandit(pandit);
    setFocusLocation({ lat: pandit.lat, lng: pandit.lng });
  }, []);

  return (
    <div className="min-h-screen flex flex-col bg-[#FFFBF2] text-red-950 pb-20 md:pb-0 overflow-x-hidden">
      <Navbar
        currentView={currentView}
        onSelectView={setCurrentView}
        user={user}
        isAdmin={isAdmin}
        authLoading={authLoading}
        onSignIn={handleSignIn}
        onSignOut={handleSignOut}
        pendingRequestCount={pendingRequestCount}
        unreadNotificationCount={unreadNotificationCount}
        onOpenNotifications={() => setNotificationsOpen(true)}
        showInstallButton={isAndroidDevice && !isAppInstalled}
        onInstallApp={handleInstallApp}
        installInstructionsOpen={installInstructionsOpen}
        onDismissInstallInstructions={() => setInstallInstructionsOpen(false)}
      />

      {dbWarning && (
        <div className="max-w-7xl mx-auto w-full px-4 sm:px-6 pt-3">
          <div className="bg-amber-100 border border-amber-400 text-red-950 text-xs px-4 py-2.5 rounded-xl flex flex-wrap items-center justify-between gap-3">
            <span className="flex-1 min-w-[220px]">{dbWarning}</span>
            <div className="flex items-center gap-3 shrink-0">
              <button
                type="button"
                onClick={async () => {
                  try {
                    const health = await apiRequest('/api/health?retry=1');
                    if (health?.database === 'connected') {
                      setDbWarning(null);
                      triggerDataRefresh('all');
                    } else if (health?.error) {
                      setDbWarning(health.error);
                    }
                  } catch {
                    triggerDataRefresh('all');
                  }
                }}
                className="px-2.5 py-1 bg-red-800 text-amber-50 rounded-lg font-semibold hover:bg-red-900"
              >
                {t.retryConnection}
              </button>
              <button
                type="button"
                onClick={() => setDbWarning(null)}
                className="font-semibold underline"
              >
                {t.dismiss}
              </button>
            </div>
          </div>
        </div>
      )}

      {authError && (
        <div className="max-w-7xl mx-auto w-full px-4 sm:px-6 pt-3">
          <div className="bg-red-50 border border-red-300 text-red-900 text-xs px-4 py-2.5 rounded-xl flex items-center justify-between">
            <span>{authError}</span>
            <button
              type="button"
              onClick={() => setAuthError(null)}
              className="font-semibold underline ml-4"
            >
              {t.dismiss}
            </button>
          </div>
        </div>
      )}

      {toastNotification && (
        <div className="fixed bottom-16 md:bottom-5 right-3 left-3 sm:left-auto sm:w-96 z-50 bg-[#FFF8EB] border-2 border-red-800 rounded-2xl p-4 shadow-xl flex items-start gap-3">
          <Bell className="w-5 h-5 text-red-800 shrink-0 mt-0.5" aria-hidden="true" />
          <div className="flex-1 min-w-0">
            <p className="text-xs font-bold text-red-950 truncate">
              {toastNotification.title}
            </p>
            <p className="text-xs text-stone-700 mt-0.5 line-clamp-2">
              {toastNotification.message}
            </p>
            <button
              type="button"
              onClick={() => {
                setNotificationsOpen(true);
                setToastNotification(null);
              }}
              className="text-xs font-semibold text-red-800 underline mt-1"
            >
              {t.openNotifications}
            </button>
          </div>
          <button
            type="button"
            onClick={() => setToastNotification(null)}
            aria-label={t.close}
            className="text-red-900 hover:bg-amber-200/70 rounded-lg p-1"
          >
            <X className="w-4 h-4" />
          </button>
        </div>
      )}

      <main className="flex-1 flex flex-col min-w-0 w-full">
        {currentView === 'map' && (
          <section className="max-w-7xl mx-auto w-full min-w-0 px-3 sm:px-6 py-4 sm:py-6 flex-1 flex flex-col gap-4">
            <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-3">
              <div>
                <h1 className="font-display text-2xl sm:text-3xl font-semibold text-red-950 text-balance">
                  {t.homeHeroTitle}
                </h1>
                <p className="text-xs sm:text-sm text-stone-700 mt-0.5">
                  {t.homeHeroSubtitle}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setCurrentView('pandit-portal')}
                className="inline-flex items-center gap-1.5 px-4 py-2 bg-amber-400 border border-amber-500 rounded-xl text-xs font-semibold text-red-950 hover:bg-amber-500 self-start sm:self-auto whitespace-nowrap min-h-[42px]"
              >
                <UserPlus className="w-3.5 h-3.5 text-red-900" aria-hidden="true" />
                <span>{myPanditProfile ? t.manageMyGps : t.joinAsPandit}</span>
              </button>
            </div>

            <div className="grid grid-cols-1 lg:grid-cols-[1fr_400px] gap-5 flex-1 min-h-[480px] lg:h-[calc(100vh-190px)]">
              <div className="h-[56vh] sm:h-[60vh] lg:h-full min-h-[380px]">
                <PanditMap
                  userLocation={userLocation}
                  hasUserGps={hasUserGps}
                  locatingGps={locatingGps}
                  gpsError={gpsError}
                  locateTrigger={locateTrigger}
                  pandits={liveGpsPandits}
                  selectedPanditId={selectedPandit?.uid || null}
                  onSelectPandit={handleSelectPanditFromMap}
                  onRequestUserGps={() => void requestUserGps(true)}
                  onSetManualLocation={handleSetManualLocation}
                  onDismissGpsError={() => setGpsError(null)}
                  focusLocation={focusLocation}
                />
              </div>

              {selectedPandit ? (
                <PanditSummarySheet
                  pandit={selectedPandit}
                  userLocation={userLocation}
                  hasUserGps={hasUserGps}
                  onClose={() => setSelectedPandit(null)}
                  onBookSlot={(p) => setBookingTargetPandit(p)}
                />
              ) : (
                <aside className="flex flex-col bg-white border-2 border-amber-300 rounded-2xl overflow-hidden">
                  <div className="px-4 sm:px-5 py-3.5 sm:py-4 bg-[#FFF8EB] border-b border-amber-200 flex items-center justify-between">
                    <h2 className="font-display text-base sm:text-lg font-semibold text-red-950">
                      {t.closestLivePandits}
                    </h2>
                    <span className="text-xs font-mono tabular-nums font-semibold text-red-900">
                      {liveGpsPandits.length} {t.onlineCountSuffix}
                    </span>
                  </div>

                  <div className="flex-1 overflow-y-auto divide-y divide-amber-200/70 max-h-[360px] lg:max-h-none">
                    {liveGpsPandits.length === 0 ? (
                      <div className="p-6 text-center space-y-3">
                        <MapPin className="w-8 h-8 text-amber-500 mx-auto" aria-hidden="true" />
                        <p className="text-sm font-semibold text-red-950">
                          {t.noLivePanditsTitle}
                        </p>
                        <p className="text-xs text-stone-700 leading-relaxed">
                          {t.noLivePanditsDesc}
                        </p>
                        <button
                          type="button"
                          onClick={() => setCurrentView('pandit-portal')}
                          className="px-4 py-2.5 bg-red-800 text-amber-50 text-xs font-semibold rounded-xl hover:bg-red-900 min-h-[42px]"
                        >
                          {t.registerEnableGps}
                        </button>
                      </div>
                    ) : (
                      liveGpsPandits.map((pandit) => {
                        const dist = calculateDistanceKm(
                          userLocation.lat,
                          userLocation.lng,
                          pandit.lat,
                          pandit.lng
                        );
                        return (
                          <div
                            key={pandit.uid}
                            className="p-4 hover:bg-[#FFF8EB]/70 transition-colors space-y-2"
                          >
                            <div className="flex items-start justify-between gap-2.5">
                              <button
                                type="button"
                                onClick={() => handleSelectPanditFromMap(pandit)}
                                className="flex items-start gap-2.5 text-left min-w-0 flex-1"
                              >
                                <PanditAvatar
                                  pandit={pandit}
                                  sizeClass="w-10 h-10 border border-amber-300"
                                />
                                <span className="min-w-0 flex-1">
                                  <span className="block font-semibold text-sm text-red-950 truncate hover:text-red-800">
                                    {pandit.fullName}
                                  </span>
                                  <span className="block text-xs text-stone-600 truncate mt-0.5">
                                    {pandit.services
                                      .slice(0, 3)
                                      .map((s) => translateService(s, lang))
                                      .join(' · ')}
                                  </span>
                                </span>
                              </button>
                              {hasUserGps && (
                                <span className="text-xs font-mono tabular-nums font-semibold text-red-900 shrink-0">
                                  {formatDistance(dist)}
                                </span>
                              )}
                            </div>

                            <div className="flex items-center justify-between gap-2 pt-1">
                              <a
                                href={`tel:${pandit.phone.replace(/[^0-9+]/g, '')}`}
                                className="inline-flex items-center gap-1.5 text-xs font-mono font-semibold text-red-800 hover:underline min-h-[36px]"
                              >
                                <Phone className="w-3.5 h-3.5" aria-hidden="true" />
                                <span>{pandit.phone}</span>
                              </a>
                              <button
                                type="button"
                                onClick={() => handleSelectPanditFromMap(pandit)}
                                className="text-xs font-semibold text-red-800 hover:text-red-950 min-h-[36px]"
                              >
                                {t.viewAndBook}
                              </button>
                            </div>
                          </div>
                        );
                      })
                    )}
                  </div>
                </aside>
              )}
            </div>
          </section>
        )}

        {currentView === 'directory' && (
          <PanditListView
            pandits={availablePandits}
            userLocation={userLocation}
            hasUserGps={hasUserGps}
            onViewOnMap={(pandit) => {
              setSelectedPandit(pandit);
              setFocusLocation({ lat: pandit.lat, lng: pandit.lng });
              setCurrentView('map');
            }}
            onBookSlot={(pandit) => setBookingTargetPandit(pandit)}
            onGoToPanditPortal={() => setCurrentView('pandit-portal')}
          />
        )}

        {currentView === 'bookings' && (
          <MyBookingsView
            user={user}
            userProfile={userProfile}
            bookings={userBookings}
            loading={bookingsLoading}
            onSignIn={handleSignIn}
            onSignOut={handleSignOut}
            onExploreMap={() => setCurrentView('map')}
            onUserProfileUpdated={(next) => setUserProfile(next)}
          />
        )}

        {currentView === 'pandit-portal' && (
          <PanditPortalView
            user={user}
            myPanditProfile={myPanditProfile}
            incomingRequests={panditRequests}
            userLocation={userLocation}
            onSignIn={handleSignIn}
          />
        )}

        {currentView === 'admin' && <AdminPanelView user={user} />}
      </main>

      <NotificationsDrawer
        open={notificationsOpen}
        notifications={notifications}
        soundEnabled={notificationSoundEnabled}
        onToggleSound={handleToggleNotificationSound}
        pushConfigured={pushNotificationsConfigured}
        pushSupported={pushSupported}
        pushEnabled={pushEnabled}
        pushBusy={pushBusy}
        pushError={pushError}
        onTogglePush={handleTogglePushNotifications}
        onClose={() => setNotificationsOpen(false)}
        onNavigate={setCurrentView}
        isAdmin={isAdmin}
      />

      {bookingTargetPandit && (
        <BookingModal
          pandit={bookingTargetPandit}
          user={user}
          userProfile={userProfile}
          onSignIn={handleSignIn}
          onClose={() => setBookingTargetPandit(null)}
          onBooked={() => setCurrentView('bookings')}
        />
      )}
    </div>
  );
}

export default function App() {
  return (
    <ErrorBoundary>
      <LanguageProvider>
        <GharmaPujaApp />
      </LanguageProvider>
    </ErrorBoundary>
  );
}

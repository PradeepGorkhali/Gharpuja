import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { onAuthStateChanged } from 'firebase/auth';
import { Bell, MapPin, Phone, UserPlus, X } from 'lucide-react';
import { AdminPanelView } from './components/AdminPanelView.jsx';
import { AnalyticsConsentBanner } from './components/AnalyticsConsentBanner.jsx';
import { BlogView } from './components/BlogView.jsx';
import { KarmakandaView } from './components/KarmakandaView.jsx';
import { BookingModal } from './components/BookingModal.jsx';
import { BhajanPlayer } from './components/BhajanPlayer.jsx';
import { ErrorBoundary } from './components/ErrorBoundary.jsx';
import { HoroscopeView } from './components/HoroscopeView.jsx';
import { MyBookingsView } from './components/MyBookingsView.jsx';
import { Navbar } from './components/Navbar.jsx';
import { NotificationsDrawer } from './components/NotificationsDrawer.jsx';
import { PanditListView } from './components/PanditListView.jsx';
import { PanditMap } from './components/PanditMap.jsx';
import { PanditPortalView } from './components/PanditPortalView.jsx';
import { PanditSummarySheet } from './components/PanditSummarySheet.jsx';
import { PanditAvatar } from './components/PanditAvatar.jsx';
import { PanditRatingSummary } from './components/PanditRatingSummary.jsx';
import { SignInModal } from './components/SignInModal.jsx';
import { ADMIN_EMAIL } from './constants.js';
import { apiRequest, DATA_REFRESH_EVENT, triggerDataRefresh } from './lib/api.js';
import { auth, signOutUser } from './lib/firebase.js';
import {
  getAnalyticsConsent,
  getOrCreateAnalyticsVisitorId,
  readAnalyticsVisitorId,
  removeAnalyticsVisitorId,
  saveAnalyticsConsent,
} from './lib/analyticsConsent.js';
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
  isWithinNepalBounds,
} from './lib/geo.js';
import { LanguageProvider, translateService, useI18n } from './lib/i18n.jsx';

const NOTIFICATION_SOUND_STORAGE_KEY = 'gharmapuja_notification_sound';

function GharmaPujaApp() {
  const { lang, t } = useI18n();
  const [currentView, setCurrentView] = useState(() =>
    ['blog', 'karmakanda'].includes(new URLSearchParams(window.location.search).get('view'))
      ? new URLSearchParams(window.location.search).get('view')
      : 'map'
  );
  const [bhajanControlTarget, setBhajanControlTarget] = useState(null);
  const [navbarBhajanControlTarget, setNavbarBhajanControlTarget] = useState(null);
  const [user, setUser] = useState(null);
  const [authLoading, setAuthLoading] = useState(true);
  const [userProfile, setUserProfile] = useState(null);
  const [signInOpen, setSignInOpen] = useState(false);
  const [analyticsConsent, setAnalyticsConsent] = useState(getAnalyticsConsent);
  const [analyticsSettingsOpen, setAnalyticsSettingsOpen] = useState(
    () => getAnalyticsConsent() === 'unknown'
  );
  const [analyticsNotice, setAnalyticsNotice] = useState('');
  const [pushEnabled, setPushEnabled] = useState(getPushEnabledPreference);
  const [pushSupported, setPushSupported] = useState(null);
  const [pushBusy, setPushBusy] = useState(false);
  const [pushError, setPushError] = useState('');
  const pushSyncedUserRef = useRef('');

  const [userLocation, setUserLocation] = useState(DEFAULT_MAP_CENTER);
  const [hasUserGps, setHasUserGps] = useState(false);
  const [locatingGps, setLocatingGps] = useState(false);
  const [gpsError, setGpsError] = useState(null);
  const [locateTrigger, setLocateTrigger] = useState(0);
  const [focusLocation, setFocusLocation] = useState(null);

  const [availablePandits, setAvailablePandits] = useState([]);
  const [panditsLoading, setPanditsLoading] = useState(true);
  const [panditsLoadError, setPanditsLoadError] = useState(false);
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
    if (analyticsConsent !== 'accepted' || isAdmin || currentView === 'admin') return undefined;

    let visitorId;
    try {
      visitorId = getOrCreateAnalyticsVisitorId();
    } catch (error) {
      console.warn('Could not create analytics visitor ID:', error);
      setAnalyticsNotice(t.analyticsVisitorIdFailed);
      return undefined;
    }

    const track = async (eventType) => {
      try {
        await apiRequest('/api/analytics/track', {
          method: 'POST',
          body: { visitorId, page: currentView, eventType },
          includeAuth: false,
        });
      } catch (error) {
        console.warn('Could not record anonymous analytics:', error);
      }
    };

    void track('page_view');
    const heartbeat = () => {
      if (document.visibilityState === 'visible') void track('heartbeat');
    };
    const intervalId = window.setInterval(heartbeat, 30000);
    document.addEventListener('visibilitychange', heartbeat);

    return () => {
      window.clearInterval(intervalId);
      document.removeEventListener('visibilitychange', heartbeat);
    };
  }, [analyticsConsent, currentView, isAdmin, t.analyticsVisitorIdFailed]);

  const handleAnalyticsConsent = async (choice) => {
    let preferenceSaveFailed = false;
    try {
      saveAnalyticsConsent(choice);
    } catch (error) {
      console.warn('Could not save analytics consent preference:', error);
      preferenceSaveFailed = true;
    }

    const previousVisitorId = choice === 'declined' ? readAnalyticsVisitorId() : null;
    setAnalyticsConsent(choice);
    setAnalyticsSettingsOpen(false);
    setAnalyticsNotice('');

    if (choice === 'declined') {
      try {
        removeAnalyticsVisitorId();
      } catch (error) {
        console.warn('Could not remove local analytics visitor ID:', error);
      }
      if (previousVisitorId) {
        try {
          await apiRequest('/api/analytics/visitor', {
            method: 'DELETE',
            body: { visitorId: previousVisitorId },
            includeAuth: false,
          });
        } catch (error) {
          console.warn('Could not delete anonymous analytics records:', error);
          setAnalyticsNotice(t.analyticsDeleteFailed);
        }
      }
      if (preferenceSaveFailed) {
        setAnalyticsNotice(t.analyticsPreferenceSaveFailed);
      } else if (!previousVisitorId) {
        setAnalyticsNotice('');
      }
    } else {
      setAnalyticsNotice(preferenceSaveFailed ? t.analyticsPreferenceSaveFailed : '');
    }
  };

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

  const checkDbHealth = useCallback(async (forceRetry = false) => {
    try {
      const health = await apiRequest(forceRetry ? '/api/health?retry=1' : '/api/health');
      return health?.database === 'connected';
    } catch {
      return false;
    }
  }, []);

  const fetchPublicPandits = useCallback(async () => {
    try {
      const res = await apiRequest('/api/pandits');
      setAvailablePandits(res.pandits || []);
      setPanditsLoadError(false);
    } catch (err) {
      console.error('Could not load Pandit/Purohit listings:', err);
      setPanditsLoadError(true);
    } finally {
      setPanditsLoading(false);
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
        if (newlyArrived && document.visibilityState === 'visible') {
          setToastNotification(newlyArrived);
          if (notificationSoundEnabled) {
            void playNotificationSound();
          }
        }
      }
      setNotifications(list);
    } catch (err) {
      console.error('Could not refresh user data:', err);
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
      await fetchPublicPandits();
      if (auth.currentUser) {
        const dbOk = await checkDbHealth(retryOnDisconnect);
        if (!dbOk) return;

        try {
          const syncRes = await apiRequest('/api/users/sync', {
            method: 'POST',
            authRequired: true,
            body: {
              displayName:
                auth.currentUser.displayName || auth.currentUser.email || 'User',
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

  const handleSignIn = () => setSignInOpen(true);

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
      .filter((p) => p.gpsEnabled && isWithinNepalBounds(p.lat, p.lng))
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
    <div className="warm-temple-theme relative isolate min-h-screen flex flex-col overflow-x-hidden bg-[#fff8f1] text-[#392a20] pb-20 md:pb-0">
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
        bhajanControlTargetRef={setNavbarBhajanControlTarget}
      />

      <div className="relative z-20 border-b border-amber-200 bg-[#fff3dc] px-3 py-2">
        <div className="mx-auto flex max-w-7xl justify-center">
          <button
            type="button"
            onClick={() => setCurrentView('directory')}
            className="inline-flex min-h-[42px] w-full items-center justify-center gap-2 rounded-xl border border-amber-400 bg-white px-4 py-2 text-sm font-semibold text-red-950 shadow-sm transition-colors hover:bg-amber-50 sm:w-auto"
          >
            <MapPin className="h-4 w-4 shrink-0 text-red-800" aria-hidden="true" />
            <span>{t.findNearestPandits}</span>
          </button>
        </div>
      </div>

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

      <main className="relative z-10 flex-1 flex flex-col min-w-0 w-full">
        {currentView === 'map' && (
          <section className="max-w-7xl mx-auto w-full min-w-0 px-3 sm:px-6 py-4 sm:py-6 flex-1 flex flex-col gap-4">
            <div className="flex items-center justify-end gap-2">
              <div ref={setBhajanControlTarget} />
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
                    {liveGpsPandits.length === 0 && panditsLoading ? (
                      <p className="p-6 text-center text-sm text-stone-700">
                        {t.loadingPandits}
                      </p>
                    ) : liveGpsPandits.length === 0 && panditsLoadError ? (
                      <div className="p-6 text-center space-y-3">
                        <p className="text-sm font-semibold text-red-950">
                          {t.panditsLoadFailed}
                        </p>
                        <button
                          type="button"
                          onClick={() => {
                            setPanditsLoading(true);
                            void fetchPublicPandits();
                          }}
                          className="px-4 py-2.5 bg-white border border-amber-400 text-red-900 text-xs font-semibold rounded-xl hover:bg-amber-50 min-h-[42px]"
                        >
                          {t.retry}
                        </button>
                      </div>
                    ) : liveGpsPandits.length === 0 ? (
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
                          onClick={() => setCurrentView('directory')}
                          className="px-4 py-2.5 bg-white border border-amber-400 text-red-900 text-xs font-semibold rounded-xl hover:bg-amber-50 min-h-[42px]"
                        >
                          {t.navVedicPandits}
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
                                  {pandit.address && (
                                    <span className="flex items-start gap-1 text-xs text-stone-700 leading-snug mt-1">
                                      <MapPin
                                        className="w-3 h-3 shrink-0 mt-0.5"
                                        aria-hidden="true"
                                      />
                                      <span className="line-clamp-2 break-words">
                                        {pandit.address}
                                      </span>
                                    </span>
                                  )}
                                  <span className="block text-xs text-stone-600 truncate mt-0.5">
                                    {pandit.services
                                      .slice(0, 3)
                                      .map((s) => translateService(s, lang))
                                      .join(' · ')}
                                  </span>
                                  <span className="block mt-1">
                                    <PanditRatingSummary
                                      ratingAverage={pandit.ratingAverage}
                                      ratingCount={pandit.ratingCount}
                                    />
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

        {currentView === 'horoscope' && <HoroscopeView />}

        {currentView === 'blog' && <BlogView />}

        {currentView === 'karmakanda' && <KarmakandaView />}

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

      <footer className="relative z-10 w-full border-t border-amber-200/70 bg-[#fff8f1] px-3 py-4 text-center text-xs text-stone-600">
        <p className="hidden sm:block">Developed by Pradeep Adhikari · Copyright © 2026</p>
        <button
          type="button"
          onClick={() => {
            setAnalyticsNotice('');
            setAnalyticsSettingsOpen(true);
          }}
          className="mt-2 font-semibold text-red-800 underline underline-offset-2"
        >
          {t.analyticsPrivacySettings}
        </button>
        {analyticsNotice && (
          <p role="status" className="mt-2 text-red-800">
            {analyticsNotice}
          </p>
        )}
      </footer>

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

      <BhajanPlayer
        controlTarget={
          currentView === 'map' ? bhajanControlTarget : navbarBhajanControlTarget
        }
        compact={currentView !== 'map'}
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

      <SignInModal open={signInOpen} onClose={() => setSignInOpen(false)} />
      <AnalyticsConsentBanner
        open={analyticsSettingsOpen}
        message={analyticsNotice}
        onAllow={() => void handleAnalyticsConsent('accepted')}
        onDecline={() => void handleAnalyticsConsent('declined')}
      />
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

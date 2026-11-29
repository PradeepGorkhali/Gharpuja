import React, { useCallback, useEffect, useRef, useState } from 'react';
import {
  Camera,
  Check,
  Edit3,
  LocateFixed,
  Navigation,
  Phone,
  Plus,
  Trash2,
  Upload,
  X,
} from 'lucide-react';
import {
  DEFAULT_TIME_SLOTS,
  RITUAL_SERVICES,
  VALIDATION_LIMITS,
} from '../constants.js';
import { apiRequest, DATA_REFRESH_EVENT, triggerDataRefresh } from '../lib/api.js';
import {
  compressImageToDataUrl,
  getBestAvailablePosition,
  isWithinNepalBounds,
  validatePhone,
} from '../lib/geo.js';
import { formatBookingDateDual } from '../lib/bsDate.js';
import {
  translateBookingStatus,
  translateService,
  translateSlot,
  useI18n,
} from '../lib/i18n.jsx';
import { PanditAvatar } from './PanditAvatar.jsx';
import { PanditRatingSummary } from './PanditRatingSummary.jsx';
import { PanditRegistrationNote } from './PanditRegistrationNote.jsx';

export function PanditPortalView({
  user,
  myPanditProfile,
  incomingRequests,
  userLocation,
  onSignIn,
}) {
  const { lang, t } = useI18n();
  const [fullName, setFullName] = useState('');
  const [phone, setPhone] = useState('');
  const [address, setAddress] = useState('');
  const [experienceYears, setExperienceYears] = useState('5');
  const [bio, setBio] = useState('');
  const [services, setServices] = useState(['Griha Pravesh', 'Satyanarayan Katha']);
  const [customService, setCustomService] = useState('');
  const [availableSlots, setAvailableSlots] = useState([
    DEFAULT_TIME_SLOTS[1],
    DEFAULT_TIME_SLOTS[3],
  ]);
  const [isAvailable, setIsAvailable] = useState(true);
  const [gpsEnabled, setGpsEnabled] = useState(false);
  const [lat, setLat] = useState(userLocation.lat);
  const [lng, setLng] = useState(userLocation.lng);

  const [saving, setSaving] = useState(false);
  const [updatingStatus, setUpdatingStatus] = useState(false);
  const [saveMessage, setSaveMessage] = useState(null);
  const [formError, setFormError] = useState(null);
  const [gpsStatusText, setGpsStatusText] = useState('');
  const [confirmDeleteProfile, setConfirmDeleteProfile] = useState(false);
  const [deletingProfile, setDeletingProfile] = useState(false);
  const [confirmDeleteRequestId, setConfirmDeleteRequestId] = useState(null);

  const [ritualPhotos, setRitualPhotos] = useState([]);
  const [photoService, setPhotoService] = useState(RITUAL_SERVICES[0]);
  const [photoCaption, setPhotoCaption] = useState('');
  const [uploadingPhoto, setUploadingPhoto] = useState(false);
  const [photoError, setPhotoError] = useState(null);
  const [editingPhoto, setEditingPhoto] = useState(null);
  const [editPhotoCaption, setEditPhotoCaption] = useState('');
  const [editPhotoService, setEditPhotoService] = useState('');
  const [heroImgFailed, setHeroImgFailed] = useState(false);
  const fileInputRef = useRef(null);

  const watchIdRef = useRef(null);

  useEffect(() => {
    if (myPanditProfile) {
      setFullName(myPanditProfile.fullName);
      setPhone(myPanditProfile.phone);
      setAddress(myPanditProfile.address);
      setExperienceYears(String(myPanditProfile.experienceYears ?? 0));
      setBio(myPanditProfile.bio || '');
      setServices(myPanditProfile.services);
      setAvailableSlots(
        myPanditProfile.availableSlots?.length
          ? myPanditProfile.availableSlots
          : [DEFAULT_TIME_SLOTS[1], DEFAULT_TIME_SLOTS[3]]
      );
      setIsAvailable(myPanditProfile.isAvailable);
      setGpsEnabled(myPanditProfile.gpsEnabled);
      setLat(myPanditProfile.lat);
      setLng(myPanditProfile.lng);
    } else if (user) {
      setFullName(user.displayName || '');
      setLat(userLocation.lat);
      setLng(userLocation.lng);
    }
  }, [myPanditProfile, user, userLocation.lat, userLocation.lng]);

  const loadPhotos = useCallback(async () => {
    if (!user || !myPanditProfile) {
      setRitualPhotos([]);
      return;
    }
    try {
      const res = await apiRequest(`/api/pandits/${user.uid}/photos`);
      setRitualPhotos(res.photos || []);
    } catch (err) {
      console.error('Could not load ritual photos:', err);
    }
  }, [user, myPanditProfile]);

  useEffect(() => {
    void loadPhotos();
    const handler = () => void loadPhotos();
    window.addEventListener(DATA_REFRESH_EVENT, handler);
    return () => window.removeEventListener(DATA_REFRESH_EVENT, handler);
  }, [loadPhotos]);

  useEffect(() => {
    if (!gpsEnabled || !user || !myPanditProfile) {
      if (watchIdRef.current !== null && 'geolocation' in navigator) {
        navigator.geolocation.clearWatch(watchIdRef.current);
        watchIdRef.current = null;
      }
      return;
    }

    if (!('geolocation' in navigator)) {
      setGpsStatusText('Browser geolocation is unavailable on this device.');
      return;
    }

    setGpsStatusText('Sharing live GPS location...');
    const id = navigator.geolocation.watchPosition(
      async (pos) => {
        const nextLat = Number(pos.coords.latitude.toFixed(6));
        const nextLng = Number(pos.coords.longitude.toFixed(6));
        if (!isWithinNepalBounds(nextLat, nextLng)) {
          setGpsStatusText(t.gpsOutsideNepal);
          return;
        }
        setLat(nextLat);
        setLng(nextLng);
        setGpsStatusText(`Live GPS active (${nextLat.toFixed(4)}, ${nextLng.toFixed(4)})`);

        try {
          await apiRequest('/api/pandits/me/status', {
            method: 'PATCH',
            authRequired: true,
            body: {
              isAvailable,
              gpsEnabled: true,
              lat: nextLat,
              lng: nextLng,
            },
          });
          triggerDataRefresh('pandits');
        } catch (err) {
          console.error('GPS update error:', err);
          const message = err instanceof Error ? err.message : 'Could not update GPS location.';
          setGpsStatusText(message);
          setFormError(message);
        }
      },
      (geoErr) => {
        setGpsStatusText(
          geoErr.code === geoErr.PERMISSION_DENIED
            ? 'GPS permission denied in browser. You can enter coordinates or set your pin on the map.'
            : 'Device GPS signal unavailable. Using your saved coordinates.'
        );
      },
      { enableHighAccuracy: false, maximumAge: 15000, timeout: 15000 }
    );
    watchIdRef.current = id;

    return () => {
      navigator.geolocation.clearWatch(id);
      watchIdRef.current = null;
    };
  }, [gpsEnabled, isAvailable, user, myPanditProfile, t]);

  const toggleService = (svc) => {
    setServices((prev) => {
      if (prev.includes(svc)) {
        return prev.length > 1 ? prev.filter((s) => s !== svc) : prev;
      }
      if (prev.length >= VALIDATION_LIMITS.SERVICES_MAX) return prev;
      return [...prev, svc];
    });
  };

  const handleAddCustomService = () => {
    const clean = customService.trim().slice(0, VALIDATION_LIMITS.SERVICE_NAME_MAX);
    if (!clean) return;
    if (!services.includes(clean) && services.length < VALIDATION_LIMITS.SERVICES_MAX) {
      setServices([...services, clean]);
    }
    setCustomService('');
  };

  const toggleSlot = (slot) => {
    setAvailableSlots((prev) => {
      if (prev.includes(slot)) {
        return prev.length > 1 ? prev.filter((item) => item !== slot) : prev;
      }
      if (prev.length >= VALIDATION_LIMITS.SLOTS_MAX) return prev;
      return [...prev, slot];
    });
  };

  const handleCaptureSingleGps = async () => {
    setGpsStatusText('Locating current GPS coordinates...');
    const result = await getBestAvailablePosition();
    if (!result.ok) {
      setGpsStatusText(result.message);
      return;
    }

    const { lat: nextLat, lng: nextLng } = result.coords;
    if (!isWithinNepalBounds(nextLat, nextLng)) {
      setGpsStatusText(t.gpsOutsideNepal);
      return;
    }

    setLat(nextLat);
    setLng(nextLng);

    if (user && myPanditProfile) {
      try {
        await apiRequest('/api/pandits/me/status', {
          method: 'PATCH',
          authRequired: true,
          body: {
            isAvailable,
            gpsEnabled: true,
            lat: nextLat,
            lng: nextLng,
          },
        });
        setGpsEnabled(true);
        setGpsStatusText(
          `Live GPS location saved (${nextLat.toFixed(4)}, ${nextLng.toFixed(4)})`
        );
        triggerDataRefresh('pandits');
      } catch (err) {
        const message =
          err instanceof Error ? err.message : 'Could not update GPS coordinates.';
        setGpsStatusText(message);
        setFormError(message);
      }
    } else {
      setGpsEnabled(true);
      setGpsStatusText(t.gpsCapturedSaveProfile);
    }
  };

  const handleQuickToggleStatus = async (nextAvailable, nextGps) => {
    if (!user) return;
    if (!myPanditProfile) {
      setIsAvailable(nextAvailable);
      return;
    }
    if (nextGps && !gpsEnabled && !isWithinNepalBounds(lat, lng)) {
      setFormError(t.gpsCoordinatesMustBeNepal);
      setGpsStatusText(t.gpsCoordinatesMustBeNepal);
      return;
    }

    setFormError(null);
    setUpdatingStatus(true);
    try {
      await apiRequest('/api/pandits/me/status', {
        method: 'PATCH',
        authRequired: true,
        body: {
          isAvailable: nextAvailable,
          gpsEnabled: nextGps,
          ...(nextGps && !gpsEnabled ? { lat, lng } : {}),
        },
      });
      setIsAvailable(nextAvailable);
      setGpsEnabled(nextGps);
      triggerDataRefresh('pandits');
      setSaveMessage(
        nextAvailable
          ? nextGps
            ? 'You are live on the homepage map with real-time GPS.'
            : 'Profile marked available.'
          : 'Profile hidden from public map.'
      );
    } catch (err) {
      const message = err instanceof Error ? err.message : 'Could not update status.';
      setFormError(message);
      setGpsStatusText(message);
    } finally {
      setUpdatingStatus(false);
    }
  };

  const handleSaveProfile = async (e) => {
    e.preventDefault();
    if (!user) return;
    setFormError(null);
    setSaveMessage(null);

    const cleanName = fullName.trim();
    const cleanPhone = phone.trim();
    const cleanAddress = address.trim();
    const cleanBio = bio.trim().slice(0, VALIDATION_LIMITS.BIO_MAX);
    const expNum = Math.max(0, Math.min(80, Number(experienceYears) || 0));

    if (
      cleanName.length < VALIDATION_LIMITS.FULL_NAME_MIN ||
      cleanName.length > VALIDATION_LIMITS.FULL_NAME_MAX
    ) {
      setFormError('Please enter your full name (2–100 characters).');
      return;
    }
    if (!validatePhone(cleanPhone)) {
      setFormError('Please enter a valid 7–20 digit phone number.');
      return;
    }
    if (
      cleanAddress.length < VALIDATION_LIMITS.ADDRESS_MIN ||
      cleanAddress.length > VALIDATION_LIMITS.ADDRESS_MAX
    ) {
      setFormError('Please enter your full service address (5–240 characters).');
      return;
    }
    if (services.length === 0) {
      setFormError('Select at least one specialized religious service.');
      return;
    }
    if (availableSlots.length === 0) {
      setFormError('Select at least one preferred Shubh Muhurat slot.');
      return;
    }
    if (!isWithinNepalBounds(lat, lng)) {
      setFormError(t.gpsCoordinatesMustBeNepal);
      return;
    }
    setSaving(true);
    try {
      const res = await apiRequest('/api/pandits/me', {
        method: 'PUT',
        authRequired: true,
        body: {
          fullName: cleanName,
          address: cleanAddress,
          phone: cleanPhone.slice(0, VALIDATION_LIMITS.PHONE_MAX),
          services: services.slice(0, VALIDATION_LIMITS.SERVICES_MAX),
          availableSlots: availableSlots.slice(0, VALIDATION_LIMITS.SLOTS_MAX),
          experienceYears: expNum,
          bio: cleanBio,
          isAvailable,
          gpsEnabled,
          lat: Number.isFinite(lat) ? lat : userLocation.lat,
          lng: Number.isFinite(lng) ? lng : userLocation.lng,
        },
      });
      triggerDataRefresh('pandits');
      setSaveMessage(
        res.isNew
          ? 'Pandit/Purohit profile published! Admin has been notified for verification.'
          : 'Pandit/Purohit profile updated successfully.'
      );
    } catch (err) {
      setFormError(err instanceof Error ? err.message : 'Failed to save profile.');
    } finally {
      setSaving(false);
    }
  };

  const handleDeletePanditProfile = async () => {
    if (!user || !myPanditProfile) return;
    setDeletingProfile(true);
    try {
      await apiRequest('/api/pandits/me', {
        method: 'DELETE',
        authRequired: true,
      });
      setConfirmDeleteProfile(false);
      triggerDataRefresh('pandits');
      setSaveMessage('Your Pandit/Purohit profile and ritual photos have been deleted.');
    } catch (err) {
      setFormError(err instanceof Error ? err.message : 'Failed to delete Pandit/Purohit profile.');
    } finally {
      setDeletingProfile(false);
    }
  };

  const handlePhotoSelect = async (e) => {
    const file = e.target.files?.[0];
    if (!file || !user || !myPanditProfile) return;

    setPhotoError(null);
    setUploadingPhoto(true);
    try {
      const compressedDataUrl = await compressImageToDataUrl(file);
      const caption =
        photoCaption.trim().slice(0, VALIDATION_LIMITS.CAPTION_MAX) ||
        `${photoService} ceremony`;

      await apiRequest('/api/pandits/me/photos', {
        method: 'POST',
        authRequired: true,
        body: {
          imageData: compressedDataUrl,
          caption,
          serviceName: photoService.slice(0, VALIDATION_LIMITS.SERVICE_NAME_MAX),
        },
      });

      setPhotoCaption('');
      if (fileInputRef.current) fileInputRef.current.value = '';
      await loadPhotos();
      triggerDataRefresh('photos');
    } catch (err) {
      setPhotoError(
        err instanceof Error ? err.message : 'Could not upload ritual photo.'
      );
    } finally {
      setUploadingPhoto(false);
    }
  };

  const handleSavePhotoEdit = async (e) => {
    e.preventDefault();
    if (!user || !editingPhoto) return;
    try {
      await apiRequest(`/api/pandits/me/photos/${editingPhoto.id}`, {
        method: 'PATCH',
        authRequired: true,
        body: {
          caption:
            editPhotoCaption.trim().slice(0, VALIDATION_LIMITS.CAPTION_MAX) ||
            editingPhoto.caption,
          serviceName:
            editPhotoService.trim().slice(0, VALIDATION_LIMITS.SERVICE_NAME_MAX) ||
            editingPhoto.serviceName,
        },
      });
      setEditingPhoto(null);
      await loadPhotos();
      triggerDataRefresh('photos');
    } catch (err) {
      setPhotoError(err instanceof Error ? err.message : 'Could not update photo.');
    }
  };

  const handleDeletePhoto = async (photoId) => {
    if (!user) return;
    try {
      await apiRequest(`/api/pandits/me/photos/${photoId}`, {
        method: 'DELETE',
        authRequired: true,
      });
      await loadPhotos();
      triggerDataRefresh('photos');
    } catch (err) {
      setPhotoError(err instanceof Error ? err.message : 'Could not delete photo.');
    }
  };

  const handleRequestAction = async (req, nextStatus) => {
    if (!user) return;
    try {
      await apiRequest(`/api/bookings/${req.id}`, {
        method: 'PATCH',
        authRequired: true,
        body: { status: nextStatus },
      });
      triggerDataRefresh('bookings');
    } catch (err) {
      setFormError(err instanceof Error ? err.message : 'Could not update booking.');
    }
  };

  const handleDeleteRequest = async (bookingId) => {
    try {
      await apiRequest(`/api/bookings/${bookingId}`, {
        method: 'DELETE',
        authRequired: true,
      });
      setConfirmDeleteRequestId(null);
      triggerDataRefresh('bookings');
    } catch (err) {
      setFormError(err instanceof Error ? err.message : 'Could not delete booking.');
    }
  };

  if (!user) {
    return (
      <section className="max-w-5xl mx-auto w-full min-w-0 px-3 sm:px-6 py-6 sm:py-12">
        <div className="bg-[#FFF8EB] border-2 border-amber-300 rounded-3xl overflow-hidden grid grid-cols-1 lg:grid-cols-2 items-stretch shadow-sm">
          <div className="relative min-h-[210px] lg:h-full bg-amber-100">
            {!heroImgFailed ? (
              <img
                src="/src/assets/images/sacred_puja_thali_1795856289234.jpg"
                alt="Traditional brass puja thali with marigold flowers and lit diya"
                referrerPolicy="no-referrer"
                onError={() => setHeroImgFailed(true)}
                className="w-full h-full object-cover"
              />
            ) : (
              <div className="w-full h-full bg-gradient-to-br from-red-800 via-amber-500 to-amber-200 flex items-center justify-center p-8">
                <span className="font-display text-2xl text-amber-50">ॐ Purohitbaaje</span>
              </div>
            )}
          </div>

          <div className="p-5 sm:p-10 flex flex-col justify-center space-y-5 min-w-0">
            <div className="space-y-2">
              <p className="text-xs font-semibold text-red-800">{t.forVerifiedPandits}</p>
              <h1 className="font-display text-2xl sm:text-3xl font-semibold text-red-950 text-balance">
                {t.panditHeroTitle}
              </h1>
              <p className="text-sm text-stone-700 leading-relaxed">{t.panditHeroDesc}</p>
            </div>
            <PanditRegistrationNote className="text-xs leading-relaxed text-stone-700 bg-amber-50 border border-amber-200 rounded-xl p-3" />

            <button
              type="button"
              onClick={onSignIn}
              className="w-full sm:w-auto px-6 py-3.5 bg-red-800 text-amber-50 text-sm font-semibold rounded-xl hover:bg-red-900 transition-colors min-h-[48px] self-start shadow-sm"
            >
              {t.signInToRegister}
            </button>
          </div>
        </div>
      </section>
    );
  }

  const approvalStatus = myPanditProfile?.approvalStatus || 'approved';

  return (
    <section className="max-w-6xl mx-auto w-full min-w-0 px-3 sm:px-6 py-5 sm:py-8 space-y-5 sm:space-y-8">
      <div className="bg-[#FFF8EB] border-2 border-amber-300 rounded-2xl p-4 sm:p-6 flex flex-col lg:flex-row lg:items-center justify-between gap-4 sm:gap-5 min-w-0">
        <div className="space-y-1 min-w-0">
          {myPanditProfile && (
            <p className="text-xs font-semibold text-red-800">
              {t.adminVerification}:{' '}
              {approvalStatus === 'approved'
                ? t.approvalApproved
                : approvalStatus === 'pending'
                ? t.approvalPending
                : t.approvalRejected}
            </p>
          )}
          <h1 className="font-display text-xl sm:text-2xl font-semibold text-red-950">
            {myPanditProfile ? t.panditControlCenter : t.panditCompleteReg}
          </h1>
          <p className="text-xs sm:text-sm text-stone-700">
            {myPanditProfile ? t.panditControlDesc : t.panditRegDesc}
          </p>
          {!myPanditProfile && (
            <PanditRegistrationNote className="text-xs leading-relaxed text-stone-700 bg-white/70 border border-amber-200 rounded-xl p-3 mt-2" />
          )}
          {gpsStatusText && (
            <p className="text-xs font-mono text-red-900 pt-1 break-words">{gpsStatusText}</p>
          )}
          {!myPanditProfile && (
            <p className="text-xs text-stone-700 pt-1">{t.saveProfileBeforeGps}</p>
          )}
        </div>

        <div className="grid grid-cols-1 sm:flex sm:flex-wrap items-center gap-2.5 sm:gap-3 w-full lg:w-auto shrink-0">
          <button
            type="button"
            onClick={() => void handleQuickToggleStatus(!isAvailable, gpsEnabled)}
            disabled={updatingStatus}
            className={`px-4 py-2.5 rounded-xl text-xs font-semibold border transition-colors min-h-[44px] w-full sm:w-auto text-center ${
              isAvailable
                ? 'bg-emerald-50 border-emerald-300 text-emerald-900 disabled:opacity-60'
                : 'bg-white border-amber-300 text-red-950 disabled:opacity-60'
            }`}
          >
            {isAvailable ? t.statusShubhAvailable : t.statusUnavailable}
          </button>

          <button
            type="button"
            onClick={() => void handleQuickToggleStatus(true, !gpsEnabled)}
            disabled={!myPanditProfile || updatingStatus}
            aria-pressed={gpsEnabled}
            className={`inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl text-xs font-semibold border transition-colors min-h-[44px] w-full sm:w-auto ${
              gpsEnabled
                ? 'bg-red-800 border-red-800 text-amber-50 disabled:opacity-60'
                : 'bg-white border-amber-300 text-red-950 hover:bg-amber-100 disabled:opacity-60'
            }`}
          >
            <Navigation className="w-4 h-4 shrink-0" aria-hidden="true" />
            <span>
              {updatingStatus ? t.savingProfile : gpsEnabled ? t.liveGpsOn : t.enableLiveGps}
            </span>
          </button>

          <button
            type="button"
            onClick={() => void handleCaptureSingleGps()}
            className="inline-flex items-center justify-center gap-1.5 px-3.5 py-2.5 rounded-xl text-xs font-semibold bg-amber-400 border border-amber-500 text-red-950 hover:bg-amber-500 min-h-[44px] w-full sm:w-auto"
          >
            <LocateFixed className="w-4 h-4 text-red-900 shrink-0" aria-hidden="true" />
            <span>{t.updatePinHere}</span>
          </button>
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-[1.15fr_0.85fr] gap-5 sm:gap-6 items-start min-w-0">
        <form
          onSubmit={handleSaveProfile}
          className="min-w-0 w-full bg-white border-2 border-amber-300 rounded-2xl p-4 sm:p-6 space-y-5"
        >
          <div className="border-b border-amber-200 pb-3 flex items-center justify-between gap-2">
            <h2 className="font-display text-lg font-semibold text-red-950">
              {t.purohitDetailsHeading}
            </h2>
          </div>

          <div className="flex flex-wrap items-center gap-4 bg-[#FFF8EB] border border-amber-200 rounded-xl p-3.5">
            <PanditAvatar
              src={user?.photoURL || myPanditProfile?.photoURL}
              name={fullName || user?.displayName}
              sizeClass="w-14 h-14 border-2 border-amber-400 shadow-xs"
            />
            <div className="flex-1 min-w-[180px] space-y-1.5">
              <p className="text-xs font-semibold text-red-950">{t.panditPhotoLabel}</p>
              <p className="text-[11px] text-stone-600">{t.profilePhotoHelp}</p>
            </div>
          </div>

          {formError && (
            <div className="p-3 bg-red-50 border border-red-300 rounded-xl text-xs text-red-900">
              {formError}
            </div>
          )}
          {saveMessage && (
            <div className="p-3 bg-amber-50 border border-amber-300 rounded-xl text-xs text-red-950 flex items-center gap-2 font-medium">
              <Check className="w-4 h-4 shrink-0 text-red-800" aria-hidden="true" />
              <span>{saveMessage}</span>
            </div>
          )}

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-semibold text-red-950 mb-1.5">
                {t.fullNameReq}
              </label>
              <input
                type="text"
                required
                placeholder="Pt. Ramesh Shastri"
                maxLength={VALIDATION_LIMITS.FULL_NAME_MAX}
                value={fullName}
                onChange={(e) => setFullName(e.target.value)}
                className="w-full px-3.5 py-2.5 bg-white border border-amber-300 rounded-xl text-sm text-stone-900 focus:outline-none focus:border-red-800 min-h-[44px]"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-red-950 mb-1.5">
                {t.directPhoneReq}
              </label>
              <input
                type="tel"
                required
                placeholder="+977 98... / +91 98..."
                maxLength={VALIDATION_LIMITS.PHONE_MAX}
                value={phone}
                onChange={(e) => setPhone(e.target.value)}
                className="w-full px-3.5 py-2.5 bg-white border border-amber-300 rounded-xl text-sm text-stone-900 focus:outline-none focus:border-red-800 min-h-[44px]"
              />
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-[1fr_140px] gap-4">
            <div>
              <label className="block text-xs font-semibold text-red-950 mb-1.5">
                {t.serviceAddressReq}
              </label>
              <input
                type="text"
                required
                placeholder="Pashupati / Baneshwor / Sector 14..."
                maxLength={VALIDATION_LIMITS.ADDRESS_MAX}
                value={address}
                onChange={(e) => setAddress(e.target.value)}
                className="w-full px-3.5 py-2.5 bg-white border border-amber-300 rounded-xl text-sm text-stone-900 focus:outline-none focus:border-red-800 min-h-[44px]"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-red-950 mb-1.5">
                {t.experienceYrs}
              </label>
              <input
                type="number"
                min={0}
                max={80}
                value={experienceYears}
                onChange={(e) => setExperienceYears(e.target.value)}
                className="w-full px-3.5 py-2.5 bg-white border border-amber-300 rounded-xl text-sm font-mono tabular-nums text-stone-900 focus:outline-none focus:border-red-800 min-h-[44px]"
              />
            </div>
          </div>

          <div>
            <label className="block text-xs font-semibold text-red-950 mb-1.5">
              {t.shortBioLabel}
            </label>
            <textarea
              rows={2}
              placeholder="Nepali, Hindi, Sanskrit, English..."
              maxLength={VALIDATION_LIMITS.BIO_MAX}
              value={bio}
              onChange={(e) => setBio(e.target.value)}
              className="w-full px-3.5 py-2 bg-white border border-amber-300 rounded-xl text-sm text-stone-900 focus:outline-none focus:border-red-800"
            />
          </div>

          <div>
            <label className="block text-xs font-semibold text-red-950 mb-2">
              {t.specializedServicesReq}
            </label>
            <div className="flex flex-wrap gap-2 mb-3">
              {Array.from(new Set([...RITUAL_SERVICES, ...services])).map((svc) => {
                const active = services.includes(svc);
                return (
                  <button
                    key={svc}
                    type="button"
                    onClick={() => toggleService(svc)}
                    className={`px-3 py-1.5 rounded-xl text-xs font-semibold border transition-colors min-h-[38px] ${
                      active
                        ? 'bg-red-800 border-red-800 text-amber-50'
                        : 'bg-[#FFF8EB] border-amber-300 text-red-950 hover:bg-amber-100'
                    }`}
                  >
                    {translateService(svc, lang)}
                  </button>
                );
              })}
            </div>
            <div className="flex gap-2 min-w-0">
              <input
                type="text"
                placeholder={t.addCustomServicePlaceholder}
                maxLength={VALIDATION_LIMITS.SERVICE_NAME_MAX}
                value={customService}
                onChange={(e) => setCustomService(e.target.value)}
                className="flex-1 min-w-0 px-3 py-2 bg-white border border-amber-300 rounded-xl text-xs text-stone-900 focus:outline-none focus:border-red-800 min-h-[44px]"
              />
              <button
                type="button"
                onClick={handleAddCustomService}
                className="inline-flex items-center gap-1 px-3.5 py-2 bg-amber-400 hover:bg-amber-500 border border-amber-500 text-red-950 rounded-xl text-xs font-semibold min-h-[44px] shrink-0"
              >
                <Plus className="w-3.5 h-3.5" aria-hidden="true" />
                <span>{t.addWord}</span>
              </button>
            </div>
          </div>

          <div>
            <label className="block text-xs font-semibold text-red-950 mb-2">
              {t.preferredShubhSlotsReq}
            </label>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
              {DEFAULT_TIME_SLOTS.map((slot) => {
                const active = availableSlots.includes(slot);
                return (
                  <button
                    key={slot}
                    type="button"
                    aria-pressed={active}
                    onClick={() => toggleSlot(slot)}
                    className={`px-3 py-2 rounded-xl text-xs text-left border transition-colors min-h-[42px] ${
                      active
                        ? 'bg-amber-100 border-red-800 text-red-950 font-semibold'
                        : 'bg-white border-amber-200 text-stone-700 hover:bg-amber-50'
                    }`}
                  >
                    {translateSlot(slot, lang)}
                  </button>
                );
              })}
            </div>
          </div>

          <div className="grid grid-cols-2 gap-3 pt-1">
            <div>
              <label className="block text-[11px] font-semibold text-red-900/80 mb-1">
                {t.latitude}
              </label>
              <input
                type="number"
                step="0.000001"
                value={lat}
                onChange={(e) => setLat(Number(e.target.value))}
                className="w-full px-3 py-2 bg-[#FFF8EB] border border-amber-300 rounded-xl text-xs font-mono tabular-nums text-red-950 min-h-[42px]"
              />
            </div>
            <div>
              <label className="block text-[11px] font-semibold text-red-900/80 mb-1">
                {t.longitude}
              </label>
              <input
                type="number"
                step="0.000001"
                value={lng}
                onChange={(e) => setLng(Number(e.target.value))}
                className="w-full px-3 py-2 bg-[#FFF8EB] border border-amber-300 rounded-xl text-xs font-mono tabular-nums text-red-950 min-h-[42px]"
              />
            </div>
          </div>

          <div className="space-y-3 pt-1">
            <button
              type="submit"
              disabled={saving}
              className="w-full px-5 py-3 bg-red-800 text-amber-50 text-sm font-semibold rounded-xl hover:bg-red-900 disabled:opacity-60 transition-colors min-h-[48px]"
            >
              {saving
                ? t.savingProfile
                : myPanditProfile
                ? t.saveProfileUpdates
                : t.publishPanditProfile}
            </button>

            {myPanditProfile && (
              <div className="pt-2 border-t border-amber-200 flex flex-wrap items-center justify-between gap-2">
                {confirmDeleteProfile ? (
                  <div className="w-full flex flex-wrap items-center justify-between gap-2 bg-red-50 border border-red-300 rounded-xl p-3">
                    <span className="text-xs font-semibold text-red-900">
                      {t.deletePanditPrompt}
                    </span>
                    <div className="flex items-center gap-2">
                      <button
                        type="button"
                        disabled={deletingProfile}
                        onClick={() => void handleDeletePanditProfile()}
                        className="px-3.5 py-2 bg-red-800 text-amber-50 rounded-xl text-xs font-semibold hover:bg-red-900 min-h-[40px]"
                      >
                        {deletingProfile ? t.deleting : t.confirmDelete}
                      </button>
                      <button
                        type="button"
                        onClick={() => setConfirmDeleteProfile(false)}
                        className="px-3 py-2 bg-white border border-amber-300 text-stone-700 rounded-xl text-xs font-medium min-h-[40px]"
                      >
                        {t.keep}
                      </button>
                    </div>
                  </div>
                ) : (
                  <button
                    type="button"
                    onClick={() => setConfirmDeleteProfile(true)}
                    className="inline-flex items-center gap-1.5 text-xs font-semibold text-red-800 hover:text-red-950 py-2 min-h-[40px]"
                  >
                    <Trash2 className="w-3.5 h-3.5" aria-hidden="true" />
                    <span>{t.deleteMyPanditProfile}</span>
                  </button>
                )}
              </div>
            )}
          </div>
        </form>

        <div className="space-y-5 sm:space-y-6 min-w-0 w-full">
          <div className="bg-white border-2 border-amber-300 rounded-2xl p-4 sm:p-5 space-y-2 min-w-0">
            <h2 className="font-display text-lg font-semibold text-red-950">
              {t.customerReviewsHeading}
            </h2>
            <PanditRatingSummary
              ratingAverage={myPanditProfile?.ratingAverage}
              ratingCount={myPanditProfile?.ratingCount}
            />
          </div>

          <div className="bg-white border-2 border-amber-300 rounded-2xl p-4 sm:p-5 space-y-4 min-w-0">
            <div className="flex items-center justify-between border-b border-amber-200 pb-3">
              <h2 className="font-display text-lg font-semibold text-red-950">
                {t.devoteeRequestsTitle}
              </h2>
              <span className="text-xs font-mono tabular-nums text-red-900 font-semibold">
                {incomingRequests.length} {t.totalWord}
              </span>
            </div>

            {incomingRequests.length === 0 ? (
              <p className="text-xs text-stone-600 py-4 text-center">
                {t.noIncomingRequests}
              </p>
            ) : (
              <div className="space-y-3 max-h-[460px] overflow-y-auto pr-1">
                {incomingRequests.map((req) => (
                  <div
                    key={req.id}
                    className="border border-amber-300 rounded-xl p-3.5 space-y-2.5 bg-[#FFF8EB]/70 min-w-0"
                  >
                    <div className="flex items-start justify-between gap-2 min-w-0">
                      <div className="min-w-0 flex-1">
                        <p className="text-sm font-semibold text-red-950 truncate">
                          {translateService(req.serviceType, lang)}
                        </p>
                        <p className="text-xs text-stone-700 truncate">
                          {t.fromDevotee} {req.userName}
                        </p>
                      </div>
                      <span className="text-xs font-semibold capitalize text-red-800 shrink-0">
                        {translateBookingStatus(req.status, lang)}
                      </span>
                    </div>

                    <div className="text-xs text-stone-700 space-y-1 min-w-0">
                      <p className="font-mono tabular-nums">
                        {formatBookingDateDual(req.scheduledDate, lang)} ·{' '}
                        {translateSlot(req.timeSlot, lang)}
                      </p>
                      <p className="break-words">{req.ceremonyAddress}</p>
                      {req.notes && (
                        <p className="italic text-stone-600 break-words">{req.notes}</p>
                      )}
                    </div>

                    <div className="flex flex-col sm:flex-row sm:flex-wrap sm:items-center justify-between gap-2 pt-2 border-t border-amber-200">
                      <a
                        href={`tel:${req.userPhone.replace(/[^0-9+]/g, '')}`}
                        className="inline-flex items-center gap-1.5 text-xs font-mono font-semibold text-red-800 hover:underline min-h-[40px]"
                      >
                        <Phone className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                        <span>{req.userPhone}</span>
                      </a>
                      <div className="flex flex-wrap items-center gap-2">
                        {req.status === 'pending' && (
                          <>
                            <button
                              type="button"
                              onClick={() => void handleRequestAction(req, 'cancelled')}
                              className="px-3 py-1.5 text-xs font-medium text-red-900 bg-white border border-amber-300 rounded-lg hover:bg-amber-50 min-h-[38px]"
                            >
                              {t.decline}
                            </button>
                            <button
                              type="button"
                              onClick={() => void handleRequestAction(req, 'confirmed')}
                              className="px-3 py-1.5 text-xs font-semibold text-amber-50 bg-red-800 rounded-lg hover:bg-red-900 min-h-[38px]"
                            >
                              {t.accept}
                            </button>
                          </>
                        )}
                        {req.status === 'confirmed' && (
                          <button
                            type="button"
                            onClick={() => void handleRequestAction(req, 'completed')}
                            className="px-3 py-1.5 text-xs font-semibold text-red-950 bg-amber-400 border border-amber-500 rounded-lg hover:bg-amber-500 min-h-[38px]"
                          >
                            {t.markCompleted}
                          </button>
                        )}

                        {confirmDeleteRequestId === req.id ? (
                          <div className="flex items-center gap-1">
                            <button
                              type="button"
                              onClick={() => void handleDeleteRequest(req.id)}
                              className="px-2.5 py-1.5 text-xs font-semibold text-amber-50 bg-red-800 rounded-lg min-h-[38px]"
                            >
                              {t.confirmWord}
                            </button>
                            <button
                              type="button"
                              onClick={() => setConfirmDeleteRequestId(null)}
                              className="px-2 py-1.5 text-xs bg-white border border-amber-300 rounded-lg min-h-[38px]"
                            >
                              {t.keep}
                            </button>
                          </div>
                        ) : (
                          <button
                            type="button"
                            onClick={() => setConfirmDeleteRequestId(req.id)}
                            aria-label={t.deleteWord}
                            className="min-w-[38px] min-h-[38px] flex items-center justify-center rounded-lg text-red-800 bg-red-50 border border-red-200 hover:bg-red-100"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        )}
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>

          <div className="bg-white border-2 border-amber-300 rounded-2xl p-4 sm:p-5 space-y-4 min-w-0">
            <div className="border-b border-amber-200 pb-3">
              <h2 className="font-display text-lg font-semibold text-red-950 flex items-center gap-2">
                <Camera className="w-4 h-4 text-red-800 shrink-0" aria-hidden="true" />
                <span>{t.previousPhotosTitle}</span>
              </h2>
              <p className="text-xs text-stone-600 mt-0.5">{t.previousPhotosDesc}</p>
            </div>

            {!myPanditProfile ? (
              <p className="text-xs text-stone-600">{t.saveProfileFirstPhotos}</p>
            ) : (
              <>
                {photoError && (
                  <div className="p-2.5 bg-red-50 border border-red-300 rounded-xl text-xs text-red-900">
                    {photoError}
                  </div>
                )}

                <div className="space-y-2.5 min-w-0">
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 min-w-0">
                    <select
                      value={photoService}
                      onChange={(e) => setPhotoService(e.target.value)}
                      className="w-full min-w-0 px-3 py-2 bg-white border border-amber-300 rounded-xl text-xs text-stone-900 min-h-[44px]"
                    >
                      {services.map((s) => (
                        <option key={s} value={s}>
                          {translateService(s, lang)}
                        </option>
                      ))}
                    </select>
                    <input
                      type="text"
                      placeholder={t.photoCaptionPlaceholder}
                      maxLength={VALIDATION_LIMITS.CAPTION_MAX}
                      value={photoCaption}
                      onChange={(e) => setPhotoCaption(e.target.value)}
                      className="w-full min-w-0 px-3 py-2 bg-white border border-amber-300 rounded-xl text-xs text-stone-900 min-h-[44px]"
                    />
                  </div>

                  <input
                    ref={fileInputRef}
                    type="file"
                    accept="image/*"
                    onChange={handlePhotoSelect}
                    className="hidden"
                    id="ritual-photo-upload"
                  />
                  <label
                    htmlFor="ritual-photo-upload"
                    className="w-full inline-flex items-center justify-center gap-2 px-4 py-2.5 border-2 border-dashed border-amber-400 bg-[#FFF8EB] hover:bg-amber-100 rounded-xl text-xs font-semibold text-red-950 cursor-pointer transition-colors min-h-[44px]"
                  >
                    <Upload className="w-4 h-4 text-red-800" aria-hidden="true" />
                    <span>{uploadingPhoto ? t.uploadingPhoto : t.uploadRitualPhoto}</span>
                  </label>
                </div>

                {ritualPhotos.length > 0 && (
                  <div className="grid grid-cols-2 sm:grid-cols-3 gap-2.5 pt-1">
                    {ritualPhotos.map((photo) => (
                      <div
                        key={photo.id}
                        className="relative group aspect-square rounded-xl overflow-hidden border border-amber-300 bg-amber-50"
                      >
                        <img
                          src={photo.imageData}
                          alt={photo.caption}
                          referrerPolicy="no-referrer"
                          className="w-full h-full object-cover"
                        />
                        <div className="absolute top-1.5 right-1.5 flex items-center gap-1">
                          <button
                            type="button"
                            onClick={() => {
                              setEditingPhoto(photo);
                              setEditPhotoCaption(photo.caption);
                              setEditPhotoService(photo.serviceName);
                            }}
                            aria-label={`Edit ${photo.caption}`}
                            className="w-8 h-8 rounded-lg bg-amber-400/95 text-red-950 flex items-center justify-center hover:bg-amber-500 transition-colors"
                          >
                            <Edit3 className="w-3.5 h-3.5" />
                          </button>
                          <button
                            type="button"
                            onClick={() => void handleDeletePhoto(photo.id)}
                            aria-label={`Delete ${photo.caption}`}
                            className="w-8 h-8 rounded-lg bg-red-950/85 text-amber-50 flex items-center justify-center hover:bg-red-800 transition-colors"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        </div>
                        <div className="absolute inset-x-0 bottom-0 bg-gradient-to-t from-red-950/90 to-transparent p-1.5">
                          <p className="text-[10px] text-amber-50 truncate font-medium">
                            {photo.serviceName}
                          </p>
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </>
            )}
          </div>
        </div>
      </div>

      {editingPhoto && (
        <div
          className="fixed inset-0 z-[70] bg-red-950/55 backdrop-blur-[2px] flex items-end sm:items-center justify-center p-0 sm:p-4"
          onClick={() => setEditingPhoto(null)}
        >
          <form
            onSubmit={handleSavePhotoEdit}
            onClick={(e) => e.stopPropagation()}
            className="w-full sm:max-w-md bg-white rounded-t-3xl sm:rounded-2xl border-2 border-amber-300 shadow-2xl overflow-hidden"
          >
            <div className="px-5 py-4 bg-[#FFF8EB] border-b border-amber-200 flex items-center justify-between">
              <h3 className="font-display text-lg font-semibold text-red-950">
                {t.editRitualPhoto}
              </h3>
              <button
                type="button"
                onClick={() => setEditingPhoto(null)}
                aria-label={t.close}
                className="min-w-[40px] min-h-[40px] flex items-center justify-center rounded-xl text-red-900 hover:bg-amber-200/60"
              >
                <X className="w-5 h-5" />
              </button>
            </div>
            <div className="p-5 space-y-3">
              <div>
                <label className="block text-xs font-semibold text-red-950 mb-1">
                  {t.ritualPujaName}
                </label>
                <select
                  value={editPhotoService}
                  onChange={(e) => setEditPhotoService(e.target.value)}
                  className="w-full px-3 py-2 border border-amber-300 rounded-xl text-sm min-h-[42px]"
                >
                  {Array.from(
                    new Set([editingPhoto.serviceName, ...services, ...RITUAL_SERVICES])
                  ).map((s) => (
                    <option key={s} value={s}>
                      {translateService(s, lang)}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className="block text-xs font-semibold text-red-950 mb-1">
                  {t.captionLabel}
                </label>
                <input
                  type="text"
                  required
                  maxLength={VALIDATION_LIMITS.CAPTION_MAX}
                  value={editPhotoCaption}
                  onChange={(e) => setEditPhotoCaption(e.target.value)}
                  className="w-full px-3 py-2 border border-amber-300 rounded-xl text-sm min-h-[42px]"
                />
              </div>
              <button
                type="submit"
                className="w-full py-3 bg-red-800 text-amber-50 text-sm font-semibold rounded-xl hover:bg-red-900 min-h-[46px]"
              >
                {t.savePhotoDetails}
              </button>
            </div>
          </form>
        </div>
      )}
    </section>
  );
}

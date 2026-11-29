import React, { useCallback, useEffect, useState } from 'react';
import { Calendar, Clock, MapPin, Phone, X } from 'lucide-react';
import { apiRequest, DATA_REFRESH_EVENT } from '../lib/api.js';
import { calculateDistanceKm, formatDistance, getTodayDateString } from '../lib/geo.js';
import { formatBookingDateDual } from '../lib/bsDate.js';
import { translateService, translateSlot, useI18n } from '../lib/i18n.jsx';
import { NepaliCalendarPicker } from './NepaliCalendarPicker.jsx';
import { PanditAvatar } from './PanditAvatar.jsx';
import { PanditRatingSummary } from './PanditRatingSummary.jsx';

export function PanditSummarySheet({
  pandit,
  userLocation,
  hasUserGps,
  onClose,
  onBookSlot,
}) {
  const { lang, t } = useI18n();
  const [photos, setPhotos] = useState([]);
  const [reviews, setReviews] = useState([]);
  const [loadingPhotos, setLoadingPhotos] = useState(true);
  const [loadingReviews, setLoadingReviews] = useState(true);
  const [lightboxPhoto, setLightboxPhoto] = useState(null);
  const [blockedDates, setBlockedDates] = useState([]);
  const [blockedMap, setBlockedMap] = useState({});
  const [previewDate, setPreviewDate] = useState(() => getTodayDateString());

  const loadDetails = useCallback(async () => {
    try {
      const [photosRes, schedRes, reviewsRes] = await Promise.all([
        apiRequest(`/api/pandits/${pandit.uid}/photos`),
        apiRequest(`/api/pandits/${pandit.uid}/blocked-schedule`),
        apiRequest(`/api/pandits/${pandit.uid}/reviews`).catch((err) => {
          console.error('Could not load Pandit reviews:', err);
          return null;
        }),
      ]);
      setPhotos(photosRes.photos || []);
      setReviews(reviewsRes?.reviews || []);
      const todayStr = getTodayDateString();
      const entries = schedRes.entries || [];
      const nextBlockedMap = {};
      entries.forEach((entry) => {
        nextBlockedMap[entry.date] = entry;
      });
      setBlockedMap(nextBlockedMap);
      const upcomingAllDay = entries
        .filter((e) => e.date >= todayStr && e.blockAllDay)
        .sort((a, b) => a.date.localeCompare(b.date))
        .slice(0, 4);
      setBlockedDates(upcomingAllDay);
    } catch (err) {
      console.error('Could not load Pandit profile details:', err);
    } finally {
      setLoadingPhotos(false);
      setLoadingReviews(false);
    }
  }, [pandit.uid]);

  useEffect(() => {
    setLoadingPhotos(true);
    setLoadingReviews(true);
    setReviews([]);
    void loadDetails();
    const handler = () => void loadDetails();
    window.addEventListener(DATA_REFRESH_EVENT, handler);
    return () => window.removeEventListener(DATA_REFRESH_EVENT, handler);
  }, [loadDetails]);

  const distanceKm = calculateDistanceKm(
    userLocation.lat,
    userLocation.lng,
    pandit.lat,
    pandit.lng
  );

  const sanitizedTel = pandit.phone.replace(/[^0-9+]/g, '');

  return (
    <>
      <div
        className="lg:hidden fixed inset-0 z-40 bg-black/45 backdrop-blur-[2px]"
        onClick={onClose}
        aria-hidden="true"
      />

      <aside
        aria-label={`Details for ${pandit.fullName}`}
        className="fixed lg:static bottom-14 md:bottom-0 left-0 right-0 z-50 lg:z-auto bg-white border-t-2 lg:border-2 border-amber-300 rounded-t-3xl lg:rounded-2xl shadow-xl lg:shadow-sm max-h-[82vh] lg:max-h-full flex flex-col overflow-hidden"
      >
        <div className="lg:hidden pt-3 pb-1 flex justify-center shrink-0 bg-[#FFF8EB]">
          <div className="w-10 h-1.5 bg-amber-400 rounded-full" />
        </div>

        <div className="px-5 pt-3 pb-4 border-b border-amber-200 bg-[#FFF8EB] flex items-start justify-between gap-3 shrink-0">
          <div className="flex items-start gap-3 min-w-0">
            <PanditAvatar
              pandit={pandit}
              sizeClass="w-13 h-13 border-2 border-amber-400 shadow-xs mt-0.5"
            />
            <div className="min-w-0">
              <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5 text-xs text-red-800 font-semibold mb-1">
                <span>{t.shubhAvailability}</span>
                <span aria-hidden="true">·</span>
                <span
                  role="img"
                  aria-label={pandit.gpsEnabled ? t.liveGps : t.verifiedLocation}
                  title={pandit.gpsEnabled ? t.liveGps : t.verifiedLocation}
                  className="relative inline-flex h-2.5 w-2.5 shrink-0"
                >
                  {pandit.gpsEnabled && (
                    <span
                      aria-hidden="true"
                      className="pandit-circle-ripple absolute inset-0 rounded-full bg-emerald-500"
                    />
                  )}
                  <span
                    aria-hidden="true"
                    className={`relative inline-flex h-2.5 w-2.5 rounded-full ${
                      pandit.gpsEnabled ? 'bg-emerald-500' : 'bg-red-500'
                    }`}
                  />
                </span>
                {hasUserGps && (
                  <>
                    <span aria-hidden="true">·</span>
                    <span className="font-mono tabular-nums text-stone-700">
                      {formatDistance(distanceKm)} {t.away}
                    </span>
                  </>
                )}
              </div>
              <h2 className="font-display text-xl font-bold text-red-950 truncate">
                {pandit.fullName}
              </h2>
              <p className="text-xs text-stone-700 mt-1 flex items-start gap-1.5">
                <MapPin className="w-3.5 h-3.5 text-red-700 shrink-0 mt-0.5" aria-hidden="true" />
                <span>{pandit.address}</span>
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={onClose}
            aria-label={t.close}
            className="min-w-[40px] min-h-[40px] flex items-center justify-center rounded-xl text-red-900 hover:bg-amber-100 transition-colors shrink-0"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="p-5 space-y-5 overflow-y-auto flex-1">
          <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-stone-700">
            {typeof pandit.experienceYears === 'number' && pandit.experienceYears > 0 && (
              <>
                <span className="font-semibold text-red-900 tabular-nums">
                  {pandit.experienceYears} {t.yrsExperience}
                </span>
                <span aria-hidden="true">·</span>
              </>
            )}
            <span className="font-mono tabular-nums font-medium text-stone-900">{pandit.phone}</span>
          </div>

          {pandit.bio && (
            <p className="text-sm text-stone-700 leading-relaxed">{pandit.bio}</p>
          )}

          <div>
            <h3 className="text-xs font-bold text-red-900 mb-1.5">
              {t.sacredServicesHeading}
            </h3>
            <p className="text-sm text-stone-900 leading-relaxed">
              {pandit.services.map((s) => translateService(s, lang)).join(' · ')}
            </p>
          </div>

          <div>
            <h3 className="text-xs font-bold text-red-900 mb-2 flex items-center gap-1.5">
              <Clock className="w-3.5 h-3.5 text-amber-700" aria-hidden="true" />
              <span>{t.preferredShubhSlotsHeading}</span>
            </h3>
            {pandit.availableSlots?.length ? (
              <div className="flex flex-wrap gap-2">
                {pandit.availableSlots.map((slot) => (
                  <span
                    key={slot}
                    className="text-xs text-red-950 bg-amber-100/80 border border-amber-200 px-2.5 py-1 rounded-lg font-medium"
                  >
                    {translateSlot(slot, lang)}
                  </span>
                ))}
              </div>
            ) : (
              <p className="text-xs text-stone-600">{t.noPreferredShubhSlots}</p>
            )}
          </div>

          <div className="bg-[#FFF8EB] border border-amber-200 rounded-xl p-3.5 space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h3 className="text-xs font-bold text-red-900">
                {t.customerReviewsHeading}
              </h3>
              <PanditRatingSummary
                ratingAverage={pandit.ratingAverage}
                ratingCount={pandit.ratingCount}
              />
            </div>
            {loadingReviews ? (
              <p className="text-xs text-stone-600">{t.loading}</p>
            ) : reviews.length === 0 ? (
              <p className="text-xs text-stone-600">{t.noReviewsYet}</p>
            ) : (
              <div className="space-y-2.5">
                {reviews.map((review) => (
                  <article
                    key={review.id}
                    className="bg-white border border-amber-200 rounded-lg p-3 space-y-1.5"
                  >
                    <PanditRatingSummary ratingAverage={review.rating} ratingCount={1} />
                    {review.comment && (
                      <p className="text-xs text-stone-700 whitespace-pre-wrap break-words">
                        {review.comment}
                      </p>
                    )}
                  </article>
                ))}
              </div>
            )}
          </div>

          {blockedDates.length > 0 && (
            <p className="text-[11px] text-red-900/80 font-mono tabular-nums">
              {t.upcomingUnavailableDates}{' '}
              {blockedDates.map((d) => formatBookingDateDual(d.date, lang)).join(', ')}
            </p>
          )}

          <div>
            <h3 className="text-xs font-bold text-red-900 mb-2">
              {t.nepaliAvailabilityCalendar}
            </h3>
            <NepaliCalendarPicker
              selectedAdDate={previewDate}
              minAdDate={getTodayDateString()}
              blockedMap={blockedMap}
              onSelectAdDate={setPreviewDate}
            />
          </div>

          <div>
            <h3 className="text-xs font-bold text-red-900 mb-2">
              {t.previousGallery}
            </h3>
            {loadingPhotos ? (
              <p className="text-xs text-stone-500">{t.loadingPhotos}</p>
            ) : photos.length === 0 ? (
              <div className="bg-amber-50/60 border border-amber-200 rounded-xl p-4 text-xs text-stone-600">
                {t.noPhotosYet}
              </div>
            ) : (
              <div className="grid grid-cols-3 gap-2">
                {photos.map((photo) => (
                  <button
                    key={photo.id}
                    type="button"
                    onClick={() => setLightboxPhoto(photo)}
                    className="group relative aspect-square rounded-xl overflow-hidden border border-amber-300 bg-amber-50 focus-visible:outline-2 focus-visible:outline-red-800"
                  >
                    <img
                      src={photo.imageData}
                      alt={photo.caption}
                      referrerPolicy="no-referrer"
                      className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-200"
                    />
                    <div className="absolute inset-x-0 bottom-0 bg-gradient-to-t from-red-950/85 via-black/35 to-transparent p-1.5 text-left">
                      <p className="text-[10px] text-amber-100 font-medium truncate">
                        {translateService(photo.serviceName, lang)}
                      </p>
                    </div>
                  </button>
                ))}
              </div>
            )}
          </div>
        </div>

        <div className="p-4 border-t border-amber-200 bg-[#FFF8EB] grid grid-cols-1 sm:grid-cols-2 gap-2.5 shrink-0">
          <a
            href={`tel:${sanitizedTel}`}
            className="inline-flex min-w-0 items-center justify-center gap-2 px-4 py-3 bg-amber-400 hover:bg-amber-500 border border-amber-500 text-red-950 rounded-xl text-sm font-bold transition-colors min-h-[46px] shadow-sm"
          >
            <Phone className="w-4 h-4 text-red-900 shrink-0" aria-hidden="true" />
            <span className="min-w-0 font-mono tabular-nums break-all text-center">
              {pandit.phone}
            </span>
          </a>

          <button
            type="button"
            onClick={() => onBookSlot(pandit)}
            className="inline-flex items-center justify-center gap-2 px-4 py-3 bg-red-800 text-amber-50 rounded-xl text-sm font-semibold hover:bg-red-900 transition-colors min-h-[46px] whitespace-nowrap shadow-sm"
          >
            <Calendar className="w-4 h-4 shrink-0" aria-hidden="true" />
            <span>{t.bookShubhSlot}</span>
          </button>
        </div>
      </aside>

      {lightboxPhoto && (
        <div
          className="fixed inset-0 z-[60] bg-black/80 flex items-center justify-center p-4"
          onClick={() => setLightboxPhoto(null)}
        >
          <div
            className="relative max-w-lg w-full bg-white rounded-2xl overflow-hidden shadow-2xl border border-amber-300"
            onClick={(e) => e.stopPropagation()}
          >
            <img
              src={lightboxPhoto.imageData}
              alt={lightboxPhoto.caption}
              referrerPolicy="no-referrer"
              className="w-full max-h-[70vh] object-contain bg-stone-900"
            />
            <div className="p-4 flex items-center justify-between gap-4 bg-[#FFF8EB]">
              <div>
                <p className="text-xs font-bold text-red-800">
                  {translateService(lightboxPhoto.serviceName, lang)}
                </p>
                <p className="text-sm text-stone-900 mt-0.5">{lightboxPhoto.caption}</p>
              </div>
              <button
                type="button"
                onClick={() => setLightboxPhoto(null)}
                className="px-3 py-2 text-xs font-semibold bg-red-800 hover:bg-red-900 text-amber-50 rounded-lg min-h-[40px]"
              >
                {t.close}
              </button>
            </div>
          </div>
        </div>
      )}
    </>
  );
}

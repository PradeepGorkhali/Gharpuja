import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { Ban, CheckCircle2, Phone, X } from 'lucide-react';
import { VALIDATION_LIMITS } from '../constants.js';
import { apiRequest, DATA_REFRESH_EVENT, triggerDataRefresh } from '../lib/api.js';
import { formatBookingDateDual } from '../lib/bsDate.js';
import { getTodayDateString, validatePhone } from '../lib/geo.js';
import { translateService, translateSlot, useI18n } from '../lib/i18n.jsx';
import { NepaliCalendarPicker } from './NepaliCalendarPicker.jsx';
import { PanditAvatar } from './PanditAvatar.jsx';

export function BookingModal({
  pandit,
  user,
  userProfile,
  onSignIn,
  onClose,
  onBooked,
}) {
  const { lang, t } = useI18n();
  const todayStr = getTodayDateString();
  const [serviceType, setServiceType] = useState(
    pandit.services[0] || 'Puja / Ritual'
  );
  const [scheduledDate, setScheduledDate] = useState(todayStr);
  const [timeSlot, setTimeSlot] = useState(
    pandit.availableSlots[0] || 'Morning (8:30 AM - 11:30 AM)'
  );
  const [userPhone, setUserPhone] = useState(userProfile?.phone || '');
  const [ceremonyAddress, setCeremonyAddress] = useState('');
  const [notes, setNotes] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [errorMsg, setErrorMsg] = useState(null);
  const [success, setSuccess] = useState(false);
  const [blockedMap, setBlockedMap] = useState({});

  const loadSchedule = useCallback(async () => {
    try {
      const res = await apiRequest(`/api/pandits/${pandit.uid}/blocked-schedule`);
      const next = {};
      (res.entries || []).forEach((entry) => {
        next[entry.date] = entry;
      });
      setBlockedMap(next);
    } catch (err) {
      console.error('Could not load Pandit blocked dates:', err);
    }
  }, [pandit.uid]);

  useEffect(() => {
    void loadSchedule();
    const handler = () => void loadSchedule();
    window.addEventListener(DATA_REFRESH_EVENT, handler);
    return () => window.removeEventListener(DATA_REFRESH_EVENT, handler);
  }, [loadSchedule]);

  const dayBlock = blockedMap[scheduledDate] || null;
  const isFullDayBlocked = Boolean(dayBlock?.blockAllDay);
  const blockedSlotSet = useMemo(
    () => new Set(dayBlock?.blockedSlots || []),
    [dayBlock]
  );

  const openSlotsForDate = useMemo(
    () =>
      isFullDayBlocked
        ? []
        : pandit.availableSlots.filter((slot) => !blockedSlotSet.has(slot)),
    [isFullDayBlocked, pandit.availableSlots, blockedSlotSet]
  );

  const areAllSlotsBlocked =
    !isFullDayBlocked &&
    pandit.availableSlots.length > 0 &&
    openSlotsForDate.length === 0;

  const upcomingFullDayBlocks = useMemo(
    () =>
      Object.values(blockedMap)
        .filter((entry) => entry.blockAllDay && entry.date >= todayStr)
        .sort((a, b) => a.date.localeCompare(b.date))
        .slice(0, 5),
    [blockedMap, todayStr]
  );

  useEffect(() => {
    if (openSlotsForDate.length > 0 && !openSlotsForDate.includes(timeSlot)) {
      setTimeSlot(openSlotsForDate[0]);
    }
  }, [openSlotsForDate, timeSlot]);

  const handleSubmit = async (e) => {
    e.preventDefault();
    setErrorMsg(null);

    if (!user) {
      await onSignIn();
      return;
    }

    if (isFullDayBlocked) {
      setErrorMsg(t.dateBlockedByPandit);
      return;
    }
    if (areAllSlotsBlocked || blockedSlotSet.has(timeSlot)) {
      setErrorMsg(t.allSlotsBlockedOnDate);
      return;
    }

    const cleanPhone = userPhone.trim();
    const cleanAddress = ceremonyAddress.trim();
    const cleanNotes = notes.trim();
    const cleanService = serviceType.trim().slice(0, VALIDATION_LIMITS.SERVICE_NAME_MAX);
    const cleanSlot = timeSlot.trim().slice(0, VALIDATION_LIMITS.SLOT_NAME_MAX);

    if (!validatePhone(cleanPhone)) {
      setErrorMsg(t.errInvalidPhone);
      return;
    }
    if (
      cleanAddress.length < VALIDATION_LIMITS.CEREMONY_ADDRESS_MIN ||
      cleanAddress.length > VALIDATION_LIMITS.CEREMONY_ADDRESS_MAX
    ) {
      setErrorMsg(t.errInvalidAddress);
      return;
    }
    if (!VALIDATION_LIMITS.DATE_PATTERN.test(scheduledDate)) {
      setErrorMsg(t.errInvalidDate);
      return;
    }

    setSubmitting(true);
    try {
      await apiRequest('/api/bookings', {
        method: 'POST',
        authRequired: true,
        body: {
          panditId: pandit.uid,
          serviceType: cleanService,
          scheduledDate,
          timeSlot: cleanSlot,
          ceremonyAddress: cleanAddress,
          userPhone: cleanPhone.slice(0, VALIDATION_LIMITS.PHONE_MAX),
          notes: cleanNotes.slice(0, VALIDATION_LIMITS.NOTES_MAX),
        },
      });
      triggerDataRefresh('bookings');
      setSuccess(true);
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : t.errBookingFailed);
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-[60] bg-red-950/55 backdrop-blur-[2px] flex items-end sm:items-center justify-center p-0 sm:p-4"
      onClick={onClose}
    >
      <div
        className="w-full sm:max-w-lg bg-white rounded-t-3xl sm:rounded-2xl border-2 border-amber-300 shadow-2xl max-h-[92vh] flex flex-col overflow-hidden"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="px-5 py-4 bg-[#FFF8EB] border-b border-amber-200 flex items-center justify-between gap-3">
          <div className="flex items-center gap-3 min-w-0">
            <PanditAvatar pandit={pandit} sizeClass="w-10 h-10 border-2 border-amber-300" />
            <div className="min-w-0">
              <h2 className="font-display text-lg font-semibold text-red-950 truncate">
                {t.bookShubhMuhurat}
              </h2>
              <p className="text-xs text-red-900/80 mt-0.5 truncate">
                {t.withPandit} {pandit.fullName}
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label={t.close}
            className="min-w-[40px] min-h-[40px] flex items-center justify-center rounded-xl text-red-900 hover:bg-amber-200/60"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {success ? (
          <div className="p-6 text-center space-y-4">
            <div className="w-12 h-12 rounded-full bg-amber-100 border border-amber-300 text-red-800 flex items-center justify-center mx-auto">
              <CheckCircle2 className="w-6 h-6" />
            </div>
            <div>
              <h3 className="font-display text-lg font-semibold text-red-950">
                {t.pujaRequestSent}
              </h3>
              <p className="text-sm text-stone-700 mt-1">
                {pandit.fullName} {t.pujaRequestSentDesc} {translateService(serviceType, lang)}{' '}
                {t.onDateWord} {formatBookingDateDual(scheduledDate, lang)} ({translateSlot(timeSlot, lang)}).
              </p>
            </div>
            <div className="flex flex-col sm:flex-row gap-2.5 pt-2">
              <a
                href={`tel:${pandit.phone.replace(/[^0-9+]/g, '')}`}
                className="flex-1 inline-flex items-center justify-center gap-2 px-4 py-3 bg-amber-400 border border-amber-500 rounded-xl text-sm font-semibold text-red-950 hover:bg-amber-500 min-h-[44px]"
              >
                <Phone className="w-4 h-4 text-red-900" aria-hidden="true" />
                <span className="font-mono tabular-nums break-all">
                  {pandit.phone}
                </span>
              </a>
              <button
                type="button"
                onClick={() => {
                  onBooked();
                  onClose();
                }}
                className="flex-1 px-4 py-3 bg-red-800 text-amber-50 rounded-xl text-sm font-semibold hover:bg-red-900 min-h-[44px]"
              >
                {t.viewPujaBookings}
              </button>
            </div>
          </div>
        ) : !user ? (
          <div className="p-6 space-y-4 text-center">
            <p className="text-sm text-stone-700">
              {t.signInToBookDesc} {pandit.fullName}.
            </p>
            <button
              type="button"
              onClick={onSignIn}
              className="w-full px-5 py-3 bg-red-800 text-amber-50 text-sm font-semibold rounded-xl hover:bg-red-900 transition-colors min-h-[46px]"
            >
              {t.signInToContinue}
            </button>
            <div className="pt-2 border-t border-amber-200">
              <p className="text-xs text-stone-600 mb-2">{t.orCallDirectly}</p>
              <a
                href={`tel:${pandit.phone.replace(/[^0-9+]/g, '')}`}
                className="inline-flex items-center justify-center gap-2 text-sm font-mono font-semibold text-red-800 hover:underline"
              >
                <Phone className="w-4 h-4" aria-hidden="true" />
                <span>{pandit.phone}</span>
              </a>
            </div>
          </div>
        ) : (
          <form onSubmit={handleSubmit} className="p-5 space-y-4 overflow-y-auto">
            {errorMsg && (
              <div className="p-3 bg-red-50 border border-red-300 rounded-xl text-xs text-red-900">
                {errorMsg}
              </div>
            )}

            <div>
              <label className="block text-xs font-semibold text-red-950 mb-1.5">
                {t.ritualNeeded}
              </label>
              <select
                value={serviceType}
                onChange={(e) => setServiceType(e.target.value)}
                className="w-full px-3.5 py-2.5 bg-white border border-amber-300 rounded-xl text-sm text-stone-900 focus:outline-none focus:border-red-800 min-h-[44px]"
              >
                {pandit.services.map((svc) => (
                  <option key={svc} value={svc}>
                    {translateService(svc, lang)}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="block text-xs font-semibold text-red-950 mb-1.5">
                {t.pujaDateBs}
              </label>
              <NepaliCalendarPicker
                selectedAdDate={scheduledDate}
                minAdDate={todayStr}
                blockedMap={blockedMap}
                onSelectAdDate={setScheduledDate}
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-red-950 mb-1.5">
                {t.yourPhone}
              </label>
              <input
                type="tel"
                required
                placeholder="+977 98... / +91 98..."
                maxLength={VALIDATION_LIMITS.PHONE_MAX}
                value={userPhone}
                onChange={(e) => setUserPhone(e.target.value)}
                className="w-full px-3.5 py-2.5 bg-white border border-amber-300 rounded-xl text-sm text-stone-900 focus:outline-none focus:border-red-800 min-h-[44px]"
              />
            </div>

            {upcomingFullDayBlocks.length > 0 && (
              <p className="text-[11px] text-red-900/80 font-mono tabular-nums">
                {t.upcomingUnavailableDates}{' '}
                {upcomingFullDayBlocks.map((b) => formatBookingDateDual(b.date, lang)).join(', ')}
              </p>
            )}

            {(isFullDayBlocked || areAllSlotsBlocked) && (
              <div className="p-3 bg-red-50 border border-red-300 rounded-xl text-xs text-red-900 flex items-start gap-2">
                <Ban className="w-4 h-4 text-red-800 shrink-0 mt-0.5" aria-hidden="true" />
                <span>
                  {isFullDayBlocked ? t.dateBlockedByPandit : t.allSlotsBlockedOnDate}
                  {dayBlock?.note ? ` (${dayBlock.note})` : ''}
                </span>
              </div>
            )}

            <div>
              <label className="block text-xs font-semibold text-red-950 mb-1.5">
                {t.preferredSlot}
              </label>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                {pandit.availableSlots.map((slot) => {
                  const slotBlocked = isFullDayBlocked || blockedSlotSet.has(slot);
                  return (
                    <button
                      key={slot}
                      type="button"
                      disabled={slotBlocked}
                      onClick={() => setTimeSlot(slot)}
                      className={`px-3 py-2 text-left text-xs rounded-xl border transition-colors min-h-[40px] flex items-center justify-between gap-2 ${
                        slotBlocked
                          ? 'bg-stone-100 border-stone-200 text-stone-400 line-through cursor-not-allowed'
                          : timeSlot === slot
                          ? 'bg-amber-100 border-red-800 text-red-950 font-semibold'
                          : 'bg-white border-amber-200 text-stone-700 hover:bg-amber-50'
                      }`}
                    >
                      <span>{translateSlot(slot, lang)}</span>
                      {slotBlocked && (
                        <span className="text-[10px] font-semibold text-red-700 no-underline shrink-0">
                          {t.slotUnavailable}
                        </span>
                      )}
                    </button>
                  );
                })}
              </div>
            </div>

            <div>
              <label className="block text-xs font-semibold text-red-950 mb-1.5">
                {t.ceremonyAddress}
              </label>
              <input
                type="text"
                required
                placeholder={t.ceremonyAddressPlaceholder}
                maxLength={VALIDATION_LIMITS.CEREMONY_ADDRESS_MAX}
                value={ceremonyAddress}
                onChange={(e) => setCeremonyAddress(e.target.value)}
                className="w-full px-3.5 py-2.5 bg-white border border-amber-300 rounded-xl text-sm text-stone-900 focus:outline-none focus:border-red-800 min-h-[44px]"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-red-950 mb-1.5">
                {t.sankalpNotesOptional}
              </label>
              <textarea
                rows={2}
                placeholder={t.sankalpNotesPlaceholder}
                maxLength={VALIDATION_LIMITS.NOTES_MAX}
                value={notes}
                onChange={(e) => setNotes(e.target.value)}
                className="w-full px-3.5 py-2 bg-white border border-amber-300 rounded-xl text-sm text-stone-900 focus:outline-none focus:border-red-800"
              />
            </div>

            <button
              type="submit"
              disabled={submitting || isFullDayBlocked || areAllSlotsBlocked}
              className="w-full px-5 py-3 bg-red-800 text-amber-50 text-sm font-semibold rounded-xl hover:bg-red-900 disabled:opacity-60 transition-colors min-h-[48px]"
            >
              {submitting ? t.sendingRequest : t.confirmPujaRequest}
            </button>
          </form>
        )}
      </div>
    </div>
  );
}

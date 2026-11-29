import React, { useEffect, useRef, useState } from 'react';
import {
  Calendar,
  Check,
  Edit3,
  MapPin,
  Phone,
  Star,
  Trash2,
  X,
} from 'lucide-react';
import {
  DEFAULT_TIME_SLOTS,
  RITUAL_SERVICES,
  VALIDATION_LIMITS,
} from '../constants.js';
import { apiRequest, triggerDataRefresh } from '../lib/api.js';
import { formatBookingDateDual } from '../lib/bsDate.js';
import {
  getTodayDateString,
  validatePhone,
} from '../lib/geo.js';
import {
  translateBookingStatus,
  translateService,
  translateSlot,
  useI18n,
} from '../lib/i18n.jsx';
import { NepaliCalendarPicker } from './NepaliCalendarPicker.jsx';
import { PanditAvatar } from './PanditAvatar.jsx';
import { PanditRatingSummary } from './PanditRatingSummary.jsx';

const STATUS_STYLE = {
  pending: 'text-red-900 bg-amber-100 border-amber-300',
  confirmed: 'text-emerald-900 bg-emerald-50 border-emerald-300',
  completed: 'text-stone-800 bg-amber-50 border-amber-200',
  cancelled: 'text-red-900 bg-red-50 border-red-200',
};

export function MyBookingsView({
  user,
  userProfile,
  bookings,
  loading,
  onSignIn,
  onSignOut,
  onExploreMap,
  onUserProfileUpdated,
}) {
  const { lang, t } = useI18n();
  const [updatingId, setUpdatingId] = useState(null);
  const [reviewDrafts, setReviewDrafts] = useState({});
  const [reviewErrors, setReviewErrors] = useState({});
  const [reviewSubmittingId, setReviewSubmittingId] = useState(null);
  const [savedReviews, setSavedReviews] = useState({});
  const [reviewEditingId, setReviewEditingId] = useState(null);
  const [confirmDeleteReviewId, setConfirmDeleteReviewId] = useState(null);
  const [confirmDeleteBookingId, setConfirmDeleteBookingId] = useState(null);

  const [displayName, setDisplayName] = useState('');
  const [phone, setPhone] = useState('');
  const [savingProfile, setSavingProfile] = useState(false);
  const [profileMsg, setProfileMsg] = useState(null);
  const [profileErr, setProfileErr] = useState(null);
  const [confirmDeleteAccount, setConfirmDeleteAccount] = useState(false);
  const [deletingAccount, setDeletingAccount] = useState(false);

  const [editingBooking, setEditingBooking] = useState(null);
  const [editForm, setEditForm] = useState({
    serviceType: '',
    scheduledDate: '',
    timeSlot: '',
    userPhone: '',
    ceremonyAddress: '',
    notes: '',
  });
  const [editError, setEditError] = useState(null);
  const [savingEdit, setSavingEdit] = useState(false);

  useEffect(() => {
    if (userProfile) {
      setDisplayName(userProfile.displayName || '');
      setPhone(userProfile.phone || '');
    } else if (user) {
      setDisplayName(user.displayName || '');
      setPhone('');
    }
  }, [
    userProfile?.uid,
    userProfile?.updatedAt,
    user?.displayName,
    user?.uid,
  ]);

  const handleSaveUserProfile = async (e) => {
    e.preventDefault();
    if (!user) return;
    setProfileErr(null);
    setProfileMsg(null);

    const cleanName = displayName.trim().slice(0, VALIDATION_LIMITS.DISPLAY_NAME_MAX);
    const cleanPhone = phone.trim().slice(0, VALIDATION_LIMITS.PHONE_MAX);

    if (!cleanName) {
      setProfileErr('Please enter your display name.');
      return;
    }
    if (cleanPhone && !validatePhone(cleanPhone)) {
      setProfileErr('Please enter a valid 7–20 digit phone number or leave it blank.');
      return;
    }

    setSavingProfile(true);
    try {
      const res = await apiRequest('/api/users/me', {
        method: 'PUT',
        authRequired: true,
        body: { displayName: cleanName, phone: cleanPhone },
      });
      onUserProfileUpdated(res.user);
      setProfileMsg(t.profileSavedMsg);
      triggerDataRefresh('users');
    } catch (err) {
      setProfileErr(err instanceof Error ? err.message : 'Could not update your profile.');
    } finally {
      setSavingProfile(false);
    }
  };

  const handleDeleteUserAccountData = async () => {
    if (!user) return;
    setDeletingAccount(true);
    try {
      await apiRequest('/api/users/me', {
        method: 'DELETE',
        authRequired: true,
      });
      await onSignOut();
    } catch (err) {
      setProfileErr(
        err instanceof Error ? err.message : 'Could not delete account data.'
      );
    } finally {
      setDeletingAccount(false);
    }
  };

  const handleCancelBooking = async (bk) => {
    if (!user) return;
    setUpdatingId(bk.id);
    try {
      await apiRequest(`/api/bookings/${bk.id}`, {
        method: 'PATCH',
        authRequired: true,
        body: { status: 'cancelled' },
      });
      triggerDataRefresh('bookings');
    } catch (err) {
      console.error('Cancel booking failed:', err);
    } finally {
      setUpdatingId(null);
    }
  };

  const handleSubmitReview = async (bk) => {
    const draft = reviewDrafts[bk.id] || { rating: 0, comment: '' };
    const editingReview = reviewEditingId === bk.id;
    if (!draft.rating) {
      setReviewErrors((prev) => ({ ...prev, [bk.id]: t.ratingRequired }));
      return;
    }

    setReviewSubmittingId(bk.id);
    setReviewErrors((prev) => ({ ...prev, [bk.id]: '' }));
    try {
      const result = await apiRequest(`/api/bookings/${bk.id}/review`, {
        method: editingReview ? 'PUT' : 'POST',
        authRequired: true,
        body: {
          rating: draft.rating,
          comment: draft.comment.trim().slice(0, VALIDATION_LIMITS.REVIEW_COMMENT_MAX),
        },
      });
      setSavedReviews((prev) => ({
        ...prev,
        [bk.id]: {
          rating: result.booking.rating,
          comment: result.booking.reviewComment || '',
        },
      }));
      setReviewEditingId(null);
      setConfirmDeleteReviewId(null);
      triggerDataRefresh('bookings');
    } catch (err) {
      setReviewErrors((prev) => ({
        ...prev,
        [bk.id]: err instanceof Error ? err.message : t.reviewSubmitFailed,
      }));
    } finally {
      setReviewSubmittingId(null);
    }
  };

  const handleDeleteReview = async (bk) => {
    setReviewSubmittingId(bk.id);
    setReviewErrors((prev) => ({ ...prev, [bk.id]: '' }));
    try {
      await apiRequest(`/api/bookings/${bk.id}/review`, {
        method: 'DELETE',
        authRequired: true,
      });
      setSavedReviews((prev) => ({ ...prev, [bk.id]: null }));
      setReviewDrafts((prev) => {
        const next = { ...prev };
        delete next[bk.id];
        return next;
      });
      setConfirmDeleteReviewId(null);
      setReviewEditingId(null);
      triggerDataRefresh('bookings');
    } catch (err) {
      setReviewErrors((prev) => ({
        ...prev,
        [bk.id]: err instanceof Error ? err.message : t.reviewSubmitFailed,
      }));
    } finally {
      setReviewSubmittingId(null);
    }
  };

  const handleDeleteBooking = async (bookingId) => {
    setUpdatingId(bookingId);
    try {
      await apiRequest(`/api/bookings/${bookingId}`, {
        method: 'DELETE',
        authRequired: true,
      });
      setConfirmDeleteBookingId(null);
      triggerDataRefresh('bookings');
    } catch (err) {
      console.error('Delete booking failed:', err);
    } finally {
      setUpdatingId(null);
    }
  };

  const openEditBooking = (bk) => {
    setEditingBooking(bk);
    setEditError(null);
    setEditForm({
      serviceType: bk.serviceType,
      scheduledDate: bk.scheduledDate,
      timeSlot: bk.timeSlot,
      userPhone: bk.userPhone,
      ceremonyAddress: bk.ceremonyAddress,
      notes: bk.notes || '',
    });
  };

  const handleSaveBookingEdit = async (e) => {
    e.preventDefault();
    if (!editingBooking || !user) return;
    setEditError(null);

    const cleanPhone = editForm.userPhone.trim();
    const cleanAddress = editForm.ceremonyAddress.trim();
    if (!validatePhone(cleanPhone)) {
      setEditError('Please enter a valid 7–20 digit phone number.');
      return;
    }
    if (
      cleanAddress.length < VALIDATION_LIMITS.CEREMONY_ADDRESS_MIN ||
      cleanAddress.length > VALIDATION_LIMITS.CEREMONY_ADDRESS_MAX
    ) {
      setEditError('Please enter your ceremony address (3–240 characters).');
      return;
    }

    setSavingEdit(true);
    try {
      await apiRequest(`/api/bookings/${editingBooking.id}`, {
        method: 'PATCH',
        authRequired: true,
        body: {
          serviceType: editForm.serviceType.trim().slice(0, VALIDATION_LIMITS.SERVICE_NAME_MAX),
          scheduledDate: editForm.scheduledDate,
          timeSlot: editForm.timeSlot.trim().slice(0, VALIDATION_LIMITS.SLOT_NAME_MAX),
          userPhone: cleanPhone.slice(0, VALIDATION_LIMITS.PHONE_MAX),
          ceremonyAddress: cleanAddress,
          notes: editForm.notes.trim().slice(0, VALIDATION_LIMITS.NOTES_MAX),
        },
      });
      triggerDataRefresh('bookings');
      setEditingBooking(null);
    } catch (err) {
      setEditError(err instanceof Error ? err.message : 'Could not update booking.');
    } finally {
      setSavingEdit(false);
    }
  };

  if (!user) {
    return (
      <section className="max-w-2xl mx-auto w-full min-w-0 px-3 sm:px-6 py-8 sm:py-12">
        <div className="bg-[#FFF8EB] border-2 border-amber-300 rounded-2xl p-8 text-center space-y-4">
          <h1 className="font-display text-2xl font-semibold text-red-950">
            {t.signedOutBookingsTitle}
          </h1>
          <p className="text-sm text-stone-700">{t.signedOutBookingsDesc}</p>
          <button
            type="button"
            onClick={onSignIn}
            className="px-6 py-3 bg-red-800 text-amber-50 text-sm font-semibold rounded-xl hover:bg-red-900 min-h-[46px]"
          >
            {t.signInWithGmail}
          </button>
        </div>
      </section>
    );
  }

  return (
    <section className="max-w-4xl mx-auto w-full min-w-0 px-3 sm:px-6 py-5 sm:py-8 space-y-5 sm:space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-3">
        <div>
          <h1 className="font-display text-2xl sm:text-3xl font-semibold text-stone-900">
            {t.myPujaBookingsTitle}
          </h1>
          <p className="text-sm text-stone-700 mt-1">{t.myPujaBookingsDesc}</p>
        </div>
        <div className="flex flex-wrap items-center gap-2 self-start sm:self-auto">
          <button
            type="button"
            onClick={onExploreMap}
            className="px-4 py-2.5 text-xs font-semibold text-stone-900 bg-amber-400 border border-amber-500 rounded-xl hover:bg-amber-500 min-h-[44px]"
          >
            {t.findNearbyPandits}
          </button>
        </div>
      </div>

      <div className="bg-[#FFF8EB] border-2 border-amber-300 rounded-2xl p-5 space-y-4">
          <div className="border-b border-amber-200 pb-3 flex items-center justify-between gap-3">
            <div>
              <h2 className="font-display text-lg font-semibold text-stone-900">
                {t.myAccountData}
              </h2>
              <p className="text-xs text-stone-600">{user.email}</p>
            </div>
          </div>

          {profileErr && (
            <div className="p-3 bg-red-50 border border-red-300 rounded-xl text-xs text-red-900">
              {profileErr}
            </div>
          )}
          {profileMsg && (
            <div className="p-3 bg-white border border-amber-300 rounded-xl text-xs text-red-950 flex items-center gap-2 font-medium">
              <Check className="w-4 h-4 text-red-800 shrink-0" aria-hidden="true" />
              <span>{profileMsg}</span>
            </div>
          )}

          <form onSubmit={handleSaveUserProfile} className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div className="sm:col-span-2 flex flex-wrap items-center gap-4">
              <PanditAvatar
                src={user?.photoURL || userProfile?.photoURL}
                name={displayName || user.displayName || user.email}
                sizeClass="w-16 h-16 border-2 border-amber-400 shrink-0"
              />
              <div className="flex-1 min-w-[180px] space-y-1.5">
                <p className="text-xs font-semibold text-red-950">
                  {t.profilePhotoLabel}
                </p>
                <p className="text-[11px] text-stone-600">{t.profilePhotoHelp}</p>
              </div>
            </div>

            <div>
              <label className="block text-xs font-semibold text-red-950 mb-1.5">
                {t.displayName}
              </label>
              <input
                type="text"
                required
                maxLength={VALIDATION_LIMITS.DISPLAY_NAME_MAX}
                value={displayName}
                onChange={(e) => setDisplayName(e.target.value)}
                className="w-full px-3.5 py-2.5 bg-white border border-amber-300 rounded-xl text-sm text-stone-900 focus:outline-none focus:border-red-800 min-h-[44px]"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-red-950 mb-1.5">
                {t.defaultPhone}
              </label>
              <input
                type="tel"
                maxLength={VALIDATION_LIMITS.PHONE_MAX}
                placeholder="+977 98... / +91 98..."
                value={phone}
                onChange={(e) => setPhone(e.target.value)}
                className="w-full px-3.5 py-2.5 bg-white border border-amber-300 rounded-xl text-sm text-stone-900 focus:outline-none focus:border-red-800 min-h-[44px]"
              />
            </div>

            <div className="sm:col-span-2 flex flex-wrap items-center justify-between gap-3 pt-1">
              <button
                type="submit"
                disabled={savingProfile}
                className="px-5 py-2.5 bg-red-800 text-amber-50 text-xs font-semibold rounded-xl hover:bg-red-900 min-h-[44px]"
              >
                {savingProfile ? t.saving : t.saveProfileChanges}
              </button>

              {confirmDeleteAccount ? (
                <div className="flex flex-wrap items-center gap-2">
                  <span className="text-xs font-semibold text-red-900">
                    {t.confirmDeleteAllPrompt}
                  </span>
                  <button
                    type="button"
                    disabled={deletingAccount}
                    onClick={() => void handleDeleteUserAccountData()}
                    className="px-3.5 py-2 bg-red-800 text-amber-50 text-xs font-semibold rounded-xl hover:bg-red-900 min-h-[40px]"
                  >
                    {deletingAccount ? t.deleting : t.confirmDeleteAll}
                  </button>
                  <button
                    type="button"
                    onClick={() => setConfirmDeleteAccount(false)}
                    className="px-3 py-2 bg-white border border-amber-300 text-stone-700 text-xs font-medium rounded-xl min-h-[40px]"
                  >
                    {t.keepAccount}
                  </button>
                </div>
              ) : (
                <button
                  type="button"
                  onClick={() => setConfirmDeleteAccount(true)}
                  className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold text-red-800 bg-red-50 border border-red-300 rounded-xl hover:bg-red-100 min-h-[40px]"
                >
                  <Trash2 className="w-3.5 h-3.5" aria-hidden="true" />
                  <span>{t.deleteMyAccountData}</span>
                </button>
              )}
            </div>
          </form>
      </div>

      {loading ? (
        <div className="bg-white border-2 border-amber-300 rounded-2xl p-8 text-center text-sm text-stone-600">
          {t.loadingBookings}
        </div>
      ) : bookings.length === 0 ? (
        <div className="bg-white border-2 border-amber-300 rounded-2xl p-8 text-center space-y-3">
          <Calendar className="w-8 h-8 text-red-800 mx-auto" aria-hidden="true" />
          <h2 className="font-display text-lg font-semibold text-red-950">
            {t.noBookingsTitle}
          </h2>
          <p className="text-sm text-stone-700 max-w-md mx-auto">{t.noBookingsDesc}</p>
          <button
            type="button"
            onClick={onExploreMap}
            className="px-5 py-2.5 bg-red-800 text-amber-50 text-sm font-semibold rounded-xl hover:bg-red-900 min-h-[44px]"
          >
            {t.openLiveMap}
          </button>
        </div>
      ) : (
        <div className="space-y-4">
          {bookings.map((bk) => (
            <article
              key={bk.id}
              className="bg-white border-2 border-amber-300/90 rounded-2xl p-4 sm:p-5 space-y-4"
            >
              <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-3">
                <div>
                  <h2 className="font-display text-lg font-semibold text-red-950">
                    {translateService(bk.serviceType, lang)}
                  </h2>
                  <p className="text-sm text-stone-700 mt-0.5">
                    {t.panditLabel}:{' '}
                    <span className="font-semibold text-red-950">{bk.panditName}</span>
                  </p>
                </div>

                <span
                  className={`inline-block px-3 py-1 text-xs font-semibold border rounded-lg self-start ${
                    STATUS_STYLE[bk.status]
                  }`}
                >
                  {translateBookingStatus(bk.status, lang)}
                </span>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 text-xs text-stone-700">
                <p>
                  {t.dateSlotLabel}:{' '}
                  <span className="font-mono font-semibold text-red-950 tabular-nums">
                    {formatBookingDateDual(bk.scheduledDate, lang)}
                  </span>{' '}
                  · {translateSlot(bk.timeSlot, lang)}
                </p>
                <p className="flex items-start gap-1.5">
                  <MapPin className="w-3.5 h-3.5 text-red-800 shrink-0 mt-0.5" aria-hidden="true" />
                  <span>{bk.ceremonyAddress}</span>
                </p>
              </div>

              {bk.notes && (
                <p className="text-xs text-stone-700 bg-[#FFF8EB] border border-amber-200 rounded-xl px-3 py-2">
                  {t.sankalpNotesLabel}: {bk.notes}
                </p>
              )}

              {bk.status === 'completed' && bk.completedBy !== 'admin' && (
                <div className="bg-[#FFF8EB] border border-amber-300 rounded-xl p-3.5 space-y-3">
                  {(() => {
                    const hasReviewOverride = Object.prototype.hasOwnProperty.call(
                      savedReviews,
                      bk.id
                    );
                    const review = hasReviewOverride
                      ? savedReviews[bk.id]
                      : bk.rating
                        ? { rating: bk.rating, comment: bk.reviewComment || '' }
                        : null;
                    const editingReview = reviewEditingId === bk.id;
                    if (review && !editingReview) {
                      return (
                        <div className="space-y-3">
                          <div className="flex flex-wrap items-center justify-between gap-2">
                            <h3 className="text-xs font-bold text-red-900">
                              {t.reviewSubmitted}
                            </h3>
                            <PanditRatingSummary
                              ratingAverage={review.rating}
                              ratingCount={1}
                            />
                          </div>
                          {review.comment && (
                            <p className="text-xs text-stone-700 whitespace-pre-wrap break-words">
                              {review.comment}
                            </p>
                          )}
                          <div className="flex flex-wrap items-center justify-between gap-2">
                            {reviewErrors[bk.id] ? (
                              <p role="alert" className="text-xs text-red-800">
                                {reviewErrors[bk.id]}
                              </p>
                            ) : (
                              <span />
                            )}
                            <div className="flex flex-wrap items-center gap-2">
                              <button
                                type="button"
                                disabled={reviewSubmittingId === bk.id}
                                onClick={() => {
                                  setReviewDrafts((prev) => ({
                                    ...prev,
                                    [bk.id]: {
                                      rating: review.rating,
                                      comment: review.comment || '',
                                    },
                                  }));
                                  setReviewErrors((prev) => ({ ...prev, [bk.id]: '' }));
                                  setConfirmDeleteReviewId(null);
                                  setReviewEditingId(bk.id);
                                }}
                                className="inline-flex items-center gap-1 px-3 py-2 text-xs font-semibold text-red-950 bg-white border border-amber-300 hover:bg-amber-50 rounded-xl min-h-[38px] disabled:opacity-60"
                              >
                                <Edit3 className="w-3.5 h-3.5" aria-hidden="true" />
                                <span>{t.edit}</span>
                              </button>
                              {confirmDeleteReviewId === bk.id ? (
                                <>
                                  <button
                                    type="button"
                                    disabled={reviewSubmittingId === bk.id}
                                    onClick={() => void handleDeleteReview(bk)}
                                    className="px-3 py-2 text-xs font-semibold text-amber-50 bg-red-800 hover:bg-red-900 rounded-xl min-h-[38px] disabled:opacity-60"
                                  >
                                    {reviewSubmittingId === bk.id
                                      ? t.deleting
                                      : t.confirmDelete}
                                  </button>
                                  <button
                                    type="button"
                                    disabled={reviewSubmittingId === bk.id}
                                    onClick={() => setConfirmDeleteReviewId(null)}
                                    className="px-2.5 py-2 text-xs font-medium text-stone-700 bg-white border border-amber-300 rounded-xl min-h-[38px] disabled:opacity-60"
                                  >
                                    {t.keep}
                                  </button>
                                </>
                              ) : (
                                <button
                                  type="button"
                                  disabled={reviewSubmittingId === bk.id}
                                  onClick={() => setConfirmDeleteReviewId(bk.id)}
                                  className="inline-flex items-center gap-1 px-3 py-2 text-xs font-semibold text-red-800 bg-red-50 hover:bg-red-100 border border-red-300 rounded-xl min-h-[38px] disabled:opacity-60"
                                >
                                  <Trash2 className="w-3.5 h-3.5" aria-hidden="true" />
                                  <span>{t.deleteWord}</span>
                                </button>
                              )}
                            </div>
                          </div>
                        </div>
                      );
                    }

                    const draft = reviewDrafts[bk.id] || {
                      rating: review?.rating || 0,
                      comment: review?.comment || '',
                    };
                    return (
                      <>
                        <h3 className="text-xs font-bold text-red-900">
                          {editingReview ? t.editReview : t.leaveReview}
                        </h3>
                        <div
                          className="flex items-center gap-1"
                          role="group"
                          aria-label={t.leaveReview}
                        >
                          {[1, 2, 3, 4, 5].map((rating) => (
                            <button
                              key={rating}
                              type="button"
                              disabled={reviewSubmittingId === bk.id}
                              onClick={() => {
                                setReviewDrafts((prev) => ({
                                  ...prev,
                                  [bk.id]: { ...draft, rating },
                                }));
                                setReviewErrors((prev) => ({ ...prev, [bk.id]: '' }));
                              }}
                              aria-label={t.rateStarAria.replace(
                                '{rating}',
                                String(rating)
                              )}
                              aria-pressed={draft.rating === rating}
                              className="p-1 text-amber-500 disabled:opacity-60"
                            >
                              <Star
                                className={`w-6 h-6 ${
                                  rating <= draft.rating ? 'fill-amber-400' : ''
                                }`}
                                aria-hidden="true"
                              />
                            </button>
                          ))}
                        </div>
                        <label className="block text-xs font-semibold text-red-950">
                          {t.reviewCommentLabel}
                          <textarea
                            rows={3}
                            maxLength={VALIDATION_LIMITS.REVIEW_COMMENT_MAX}
                            value={draft.comment}
                            onChange={(e) =>
                              setReviewDrafts((prev) => ({
                                ...prev,
                                [bk.id]: { ...draft, comment: e.target.value },
                              }))
                            }
                            placeholder={t.reviewCommentPlaceholder}
                            className="mt-1.5 w-full resize-y px-3 py-2.5 bg-white border border-amber-300 rounded-xl text-xs text-stone-900 focus:outline-none focus:border-red-800"
                          />
                        </label>
                        {reviewErrors[bk.id] && (
                          <p role="alert" className="text-xs text-red-800">
                            {reviewErrors[bk.id]}
                          </p>
                        )}
                        <button
                          type="button"
                          disabled={reviewSubmittingId === bk.id}
                          onClick={() => void handleSubmitReview(bk)}
                          className="px-4 py-2 bg-red-800 text-amber-50 rounded-xl text-xs font-semibold hover:bg-red-900 disabled:opacity-60 min-h-[40px]"
                        >
                          {reviewSubmittingId === bk.id
                            ? editingReview
                              ? t.savingReview
                              : t.submittingReview
                            : editingReview
                              ? t.saveReview
                              : t.submitReview}
                        </button>
                        {editingReview && (
                          <button
                            type="button"
                            disabled={reviewSubmittingId === bk.id}
                            onClick={() => {
                              setReviewEditingId(null);
                              setReviewErrors((prev) => ({ ...prev, [bk.id]: '' }));
                            }}
                            className="ml-2 px-4 py-2 bg-white border border-amber-300 text-stone-700 rounded-xl text-xs font-semibold hover:bg-amber-50 disabled:opacity-60 min-h-[40px]"
                          >
                            {t.cancel}
                          </button>
                        )}
                      </>
                    );
                  })()}
                </div>
              )}

              <div className="pt-3 border-t border-amber-200 flex flex-wrap items-center justify-between gap-2.5">
                <div className="flex flex-wrap items-center gap-2">
                  <a
                    href={`tel:${bk.panditPhone.replace(/[^0-9+]/g, '')}`}
                    className="inline-flex items-center gap-1.5 px-3 py-2 bg-amber-400 border border-amber-500 rounded-xl text-xs font-semibold text-red-950 hover:bg-amber-500 min-h-[40px]"
                  >
                    <Phone className="w-3.5 h-3.5" aria-hidden="true" />
                    <span className="font-mono tabular-nums break-all">
                      {bk.panditPhone}
                    </span>
                  </a>
                </div>

                <div className="flex flex-wrap items-center gap-2">
                  {bk.status === 'pending' && (
                    <button
                      type="button"
                      onClick={() => openEditBooking(bk)}
                      className="inline-flex items-center gap-1 px-3 py-2 text-xs font-semibold text-red-950 bg-white border border-amber-300 hover:bg-amber-50 rounded-xl min-h-[40px]"
                    >
                      <Edit3 className="w-3.5 h-3.5" aria-hidden="true" />
                      <span>{t.edit}</span>
                    </button>
                  )}

                  {(bk.status === 'pending' || bk.status === 'confirmed') && (
                    <button
                      type="button"
                      disabled={updatingId === bk.id}
                      onClick={() => void handleCancelBooking(bk)}
                      className="px-3 py-2 text-xs font-semibold text-amber-950 bg-amber-100 hover:bg-amber-200 border border-amber-300 rounded-xl transition-colors min-h-[40px]"
                    >
                      {updatingId === bk.id ? t.updating : t.cancel}
                    </button>
                  )}

                  {confirmDeleteBookingId === bk.id ? (
                    <div className="flex items-center gap-1.5">
                      <button
                        type="button"
                        disabled={updatingId === bk.id}
                        onClick={() => void handleDeleteBooking(bk.id)}
                        className="px-3 py-2 text-xs font-semibold text-amber-50 bg-red-800 hover:bg-red-900 rounded-xl min-h-[40px]"
                      >
                        {t.confirmDelete}
                      </button>
                      <button
                        type="button"
                        onClick={() => setConfirmDeleteBookingId(null)}
                        className="px-2.5 py-2 text-xs font-medium text-stone-700 bg-white border border-amber-300 rounded-xl min-h-[40px]"
                      >
                        {t.keep}
                      </button>
                    </div>
                  ) : (
                    <button
                      type="button"
                      onClick={() => setConfirmDeleteBookingId(bk.id)}
                      className="inline-flex items-center gap-1 px-3 py-2 text-xs font-semibold text-red-800 bg-red-50 hover:bg-red-100 border border-red-300 rounded-xl transition-colors min-h-[40px]"
                    >
                      <Trash2 className="w-3.5 h-3.5" aria-hidden="true" />
                      <span>{t.deleteWord}</span>
                    </button>
                  )}
                </div>
              </div>
            </article>
          ))}
        </div>
      )}

      {editingBooking && (
        <div
          className="fixed inset-0 z-[70] bg-red-950/55 backdrop-blur-[2px] flex items-end sm:items-center justify-center p-0 sm:p-4"
          onClick={() => setEditingBooking(null)}
        >
          <form
            onSubmit={handleSaveBookingEdit}
            onClick={(e) => e.stopPropagation()}
            className="w-full sm:max-w-lg bg-white rounded-t-3xl sm:rounded-2xl border-2 border-amber-300 shadow-2xl max-h-[90vh] flex flex-col overflow-hidden"
          >
            <div className="px-5 py-4 bg-[#FFF8EB] border-b border-amber-200 flex items-center justify-between">
              <div>
                <h2 className="font-display text-lg font-semibold text-red-950">
                  {t.editPujaRequest}
                </h2>
                <p className="text-xs text-stone-600">
                  {t.withPandit} {editingBooking.panditName}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setEditingBooking(null)}
                aria-label={t.close}
                className="min-w-[40px] min-h-[40px] flex items-center justify-center rounded-xl text-red-900 hover:bg-amber-200/60"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="p-5 space-y-3.5 overflow-y-auto">
              {editError && (
                <div className="p-3 bg-red-50 border border-red-300 rounded-xl text-xs text-red-900">
                  {editError}
                </div>
              )}

              <div>
                <label className="block text-xs font-semibold text-red-950 mb-1">
                  {t.ritualNeeded}
                </label>
                <select
                  value={editForm.serviceType}
                  onChange={(e) => setEditForm({ ...editForm, serviceType: e.target.value })}
                  className="w-full px-3 py-2.5 bg-white border border-amber-300 rounded-xl text-sm min-h-[44px]"
                >
                  {Array.from(new Set([editingBooking.serviceType, ...RITUAL_SERVICES])).map(
                    (svc) => (
                      <option key={svc} value={svc}>
                        {translateService(svc, lang)}
                      </option>
                    )
                  )}
                </select>
              </div>

              <div>
                <label className="block text-xs font-semibold text-red-950 mb-1">
                  {t.pujaDateBs}
                </label>
                <NepaliCalendarPicker
                  selectedAdDate={editForm.scheduledDate}
                  minAdDate={getTodayDateString()}
                  onSelectAdDate={(nextAd) =>
                    setEditForm({ ...editForm, scheduledDate: nextAd })
                  }
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-red-950 mb-1">
                  {t.yourPhone}
                </label>
                <input
                  type="tel"
                  required
                  maxLength={VALIDATION_LIMITS.PHONE_MAX}
                  value={editForm.userPhone}
                  onChange={(e) => setEditForm({ ...editForm, userPhone: e.target.value })}
                  className="w-full px-3 py-2.5 bg-white border border-amber-300 rounded-xl text-sm min-h-[44px]"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-red-950 mb-1">
                  {t.preferredSlot}
                </label>
                <select
                  value={editForm.timeSlot}
                  onChange={(e) => setEditForm({ ...editForm, timeSlot: e.target.value })}
                  className="w-full px-3 py-2.5 bg-white border border-amber-300 rounded-xl text-sm min-h-[44px]"
                >
                  {Array.from(new Set([editingBooking.timeSlot, ...DEFAULT_TIME_SLOTS])).map(
                    (slot) => (
                      <option key={slot} value={slot}>
                        {translateSlot(slot, lang)}
                      </option>
                    )
                  )}
                </select>
              </div>

              <div>
                <label className="block text-xs font-semibold text-red-950 mb-1">
                  {t.ceremonyAddress}
                </label>
                <input
                  type="text"
                  required
                  maxLength={VALIDATION_LIMITS.CEREMONY_ADDRESS_MAX}
                  value={editForm.ceremonyAddress}
                  onChange={(e) =>
                    setEditForm({ ...editForm, ceremonyAddress: e.target.value })
                  }
                  className="w-full px-3 py-2.5 bg-white border border-amber-300 rounded-xl text-sm min-h-[44px]"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-red-950 mb-1">
                  {t.sankalpNotesLabel}
                </label>
                <textarea
                  rows={2}
                  maxLength={VALIDATION_LIMITS.NOTES_MAX}
                  value={editForm.notes}
                  onChange={(e) => setEditForm({ ...editForm, notes: e.target.value })}
                  className="w-full px-3 py-2 bg-white border border-amber-300 rounded-xl text-sm"
                />
              </div>

              <button
                type="submit"
                disabled={savingEdit}
                className="w-full py-3 bg-red-800 text-amber-50 text-sm font-semibold rounded-xl hover:bg-red-900 min-h-[46px]"
              >
                {savingEdit ? t.savingChanges : t.saveUpdatedRequest}
              </button>
            </div>
          </form>
        </div>
      )}
    </section>
  );
}

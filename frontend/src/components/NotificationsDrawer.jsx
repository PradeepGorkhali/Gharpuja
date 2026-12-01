import React, { useState } from 'react';
import {
  Bell,
  BellRing,
  CheckCheck,
  Trash2,
  Volume2,
  VolumeX,
  X,
} from 'lucide-react';
import { apiRequest, triggerDataRefresh } from '../lib/api.js';
import { translateNotificationType, useI18n } from '../lib/i18n.jsx';

function formatTime(notif, justNowLabel) {
  if (!notif.createdAt) return justNowLabel;
  const date = new Date(notif.createdAt);
  if (Number.isNaN(date.getTime())) return justNowLabel;
  return date.toLocaleString(undefined, {
    month: 'short',
    day: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  });
}

export function NotificationsDrawer({
  open,
  notifications,
  soundEnabled,
  onToggleSound,
  pushConfigured,
  pushSupported,
  pushEnabled,
  pushBusy,
  pushError,
  onTogglePush,
  onClose,
  onNavigate,
  isAdmin,
}) {
  const { lang, t } = useI18n();
  const [busyId, setBusyId] = useState(null);
  const [markingAll, setMarkingAll] = useState(false);

  if (!open) return null;

  const unreadList = notifications.filter((n) => !n.isRead);

  const handleMarkRead = async (notif) => {
    if (notif.isRead) return;
    setBusyId(notif.id);
    try {
      await apiRequest(`/api/notifications/${notif.id}/read`, {
        method: 'PATCH',
        authRequired: true,
      });
      triggerDataRefresh('notifications');
    } catch (err) {
      console.error('Mark read failed:', err);
    } finally {
      setBusyId(null);
    }
  };

  const handleMarkAllRead = async () => {
    if (unreadList.length === 0) return;
    setMarkingAll(true);
    try {
      await apiRequest('/api/notifications/read-all', {
        method: 'PATCH',
        authRequired: true,
      });
      triggerDataRefresh('notifications');
    } catch (err) {
      console.error('Mark all read failed:', err);
    } finally {
      setMarkingAll(false);
    }
  };

  const handleDelete = async (notifId) => {
    setBusyId(notifId);
    try {
      await apiRequest(`/api/notifications/${notifId}`, {
        method: 'DELETE',
        authRequired: true,
      });
      triggerDataRefresh('notifications');
    } catch (err) {
      console.error('Delete notification failed:', err);
    } finally {
      setBusyId(null);
    }
  };

  const handleOpenRelated = async (notif) => {
    await handleMarkRead(notif);
    if (
      notif.type === 'booking_request' ||
      notif.type === 'booking_cancelled' ||
      notif.type === 'booking_updated' ||
      notif.type === 'pandit_approved' ||
      notif.type === 'pandit_rejected'
    ) {
      onNavigate('pandit-portal');
    } else if (notif.type === 'pandit_pending_approval' && isAdmin) {
      onNavigate('admin');
    } else if (
      notif.type === 'booking_approved' ||
      notif.type === 'booking_declined' ||
      notif.type === 'booking_completed'
    ) {
      onNavigate('bookings');
    } else if (
      notif.type === 'blog_like' ||
      notif.type === 'blog_comment' ||
      notif.type === 'blog_rating'
    ) {
      const url = new URL(window.location.href);
      url.searchParams.set('view', 'blog');
      url.hash = '';
      window.history.replaceState(window.history.state, '', `${url.pathname}${url.search}`);
      if (/^[0-9a-f]{24}$/i.test(notif.relatedId || '')) {
        window.location.hash = `blog-${notif.relatedId}`;
      }
      onNavigate('blog');
    }
    onClose();
  };

  return (
    <div
      className="fixed inset-0 z-[60] bg-red-950/50 backdrop-blur-[2px] flex justify-end"
      onClick={onClose}
    >
      <aside
        aria-label="Notifications"
        className="w-full max-w-md bg-[#FFFBF2] h-full border-l-2 border-amber-300 shadow-2xl flex flex-col overflow-hidden"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="px-5 py-4 bg-[#FFF8EB] border-b border-amber-200 shrink-0">
          <div className="flex items-center justify-between gap-3">
            <div className="min-w-0">
              <h2 className="font-display text-lg font-semibold text-red-950 flex items-center gap-2">
                <Bell className="w-4 h-4 text-red-800 shrink-0" aria-hidden="true" />
                <span>{t.notificationsTitle}</span>
              </h2>
              <p className="text-xs text-stone-600 mt-0.5 tabular-nums">
                {unreadList.length} {t.unreadWord} · {notifications.length} {t.totalWord}
              </p>
            </div>
            <button
              type="button"
              onClick={onClose}
              aria-label={t.close}
              className="min-w-[44px] min-h-[44px] flex items-center justify-center rounded-xl text-red-900 hover:bg-amber-200/70"
            >
              <X className="w-5 h-5" />
            </button>
          </div>

          <div className="mt-3 flex flex-wrap items-center justify-between gap-2">
            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                onClick={onToggleSound}
                aria-label={soundEnabled ? t.muteNotificationSound : t.enableNotificationSound}
                aria-pressed={soundEnabled}
                title={soundEnabled ? t.muteNotificationSound : t.enableNotificationSound}
                className="min-w-[40px] min-h-[40px] flex items-center justify-center rounded-xl text-red-900 hover:bg-amber-200/70"
              >
                {soundEnabled ? (
                  <Volume2 className="w-4 h-4" aria-hidden="true" />
                ) : (
                  <VolumeX className="w-4 h-4" aria-hidden="true" />
                )}
              </button>
              {pushConfigured && pushSupported === true ? (
                <button
                  type="button"
                  disabled={pushBusy}
                  onClick={onTogglePush}
                  aria-pressed={pushEnabled}
                  className="inline-flex items-center gap-1.5 px-2.5 py-2 text-[11px] font-semibold text-red-950 bg-white border border-amber-300 hover:bg-amber-50 rounded-xl transition-colors min-h-[40px] whitespace-nowrap disabled:opacity-60"
                >
                  <BellRing className="w-3.5 h-3.5 text-red-800" aria-hidden="true" />
                  <span>
                    {pushBusy
                      ? t.loading
                      : pushEnabled
                        ? t.disablePushNotifications
                        : t.enablePushNotifications}
                  </span>
                </button>
              ) : (
                <span className="text-[11px] text-stone-600">
                  {!pushConfigured
                    ? t.pushSetupRequired
                    : pushSupported === false
                      ? t.pushUnsupported
                      : t.checkingPushSupport}
                </span>
              )}
            </div>
            {unreadList.length > 0 && (
              <button
                type="button"
                disabled={markingAll}
                onClick={handleMarkAllRead}
                className="inline-flex items-center gap-1 px-3 py-2 text-xs font-semibold text-red-950 bg-amber-300/80 hover:bg-amber-400 rounded-xl transition-colors min-h-[40px] whitespace-nowrap"
              >
                <CheckCheck className="w-3.5 h-3.5" aria-hidden="true" />
                <span>{t.markAllRead}</span>
              </button>
            )}
          </div>
          {pushError && (
            <p role="alert" className="text-xs text-red-800 mt-2">
              {pushError}
            </p>
          )}
        </div>

        <div className="flex-1 overflow-y-auto p-4 space-y-3">
          {notifications.length === 0 ? (
            <div className="bg-white border-2 border-amber-200 rounded-2xl p-8 text-center space-y-2 mt-4">
              <Bell className="w-8 h-8 text-amber-500 mx-auto" aria-hidden="true" />
              <p className="font-display text-base font-semibold text-red-950">
                {t.noNotificationsYet}
              </p>
              <p className="text-xs text-stone-600">{t.noNotificationsDesc}</p>
            </div>
          ) : (
            notifications.map((notif) => (
              <article
                key={notif.id}
                className={`rounded-2xl p-4 border-2 transition-colors space-y-2 ${
                  notif.isRead
                    ? 'bg-white border-amber-200/80'
                    : 'bg-[#FFF8EB] border-red-700/60 shadow-xs'
                }`}
              >
                <div className="flex items-start justify-between gap-2">
                  <div className="min-w-0">
                    <div className="flex items-center gap-2 text-[11px] font-semibold text-red-800">
                      <span>{translateNotificationType(notif.type, lang)}</span>
                      <span aria-hidden="true">·</span>
                      <span className="font-mono tabular-nums text-stone-600 font-normal">
                        {formatTime(notif, t.justNow)}
                      </span>
                      {!notif.isRead && (
                        <>
                          <span aria-hidden="true">·</span>
                          <span className="text-red-800">{t.unreadBadge}</span>
                        </>
                      )}
                    </div>
                    <h3 className="text-sm font-semibold text-red-950 mt-0.5">
                      {notif.title}
                    </h3>
                  </div>

                  <button
                    type="button"
                    disabled={busyId === notif.id}
                    onClick={() => handleDelete(notif.id)}
                    aria-label={`${t.deleteWord} ${notif.title}`}
                    className="min-w-[36px] min-h-[36px] flex items-center justify-center rounded-lg text-stone-500 hover:text-red-800 hover:bg-red-50 shrink-0"
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>
                </div>

                <p className="text-xs text-stone-700 leading-relaxed">{notif.message}</p>

                <div className="flex flex-wrap items-center gap-2 pt-1">
                  <button
                    type="button"
                    onClick={() => void handleOpenRelated(notif)}
                    className="px-3 py-1.5 text-xs font-semibold text-amber-50 bg-red-800 hover:bg-red-900 rounded-lg min-h-[36px]"
                  >
                    {t.viewDetails}
                  </button>
                  {!notif.isRead && (
                    <button
                      type="button"
                      disabled={busyId === notif.id}
                      onClick={() => void handleMarkRead(notif)}
                      className="px-3 py-1.5 text-xs font-semibold text-red-950 bg-white border border-amber-300 hover:bg-amber-50 rounded-lg min-h-[36px]"
                    >
                      {t.markRead}
                    </button>
                  )}
                </div>
              </article>
            ))
          )}
        </div>
      </aside>
    </div>
  );
}

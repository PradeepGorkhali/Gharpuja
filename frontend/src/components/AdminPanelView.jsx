import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  Check,
  Edit3,
  MapPin,
  Phone,
  Search,
  Send,
  ShieldCheck,
  Trash2,
  UserPlus,
  X,
} from 'lucide-react';
import {
  ADMIN_EMAIL,
  DEFAULT_TIME_SLOTS,
  RITUAL_SERVICES,
  VALIDATION_LIMITS,
} from '../constants.js';
import { apiRequest, DATA_REFRESH_EVENT, triggerDataRefresh } from '../lib/api.js';
import { formatBookingDateDual } from '../lib/bsDate.js';
import { isWithinNepalBounds, validatePhone } from '../lib/geo.js';
import {
  translateApprovalStatus,
  translateBookingStatus,
  translateService,
  translateSlot,
  useI18n,
} from '../lib/i18n.jsx';
import { AdminBlogPanel } from './AdminBlogPanel.jsx';
import { AdminKarmakandaPanel } from './AdminKarmakandaPanel.jsx';
import { AdminAnalyticsPanel } from './AdminAnalyticsPanel.jsx';
import { PanditAvatar } from './PanditAvatar.jsx';

export function AdminPanelView({ user }) {
  const { lang, t } = useI18n();
  const isAdmin = Boolean(
    user && user.email && user.email.toLowerCase() === ADMIN_EMAIL.toLowerCase()
  );

  const [activeTab, setActiveTab] = useState('pandits');
  const [searchTerm, setSearchTerm] = useState('');
  const [panditFilter, setPanditFilter] = useState('all');
  const [bookingFilter, setBookingFilter] = useState('all');

  const [allPandits, setAllPandits] = useState([]);
  const [allUsers, setAllUsers] = useState([]);
  const [allBookings, setAllBookings] = useState([]);
  const [loading, setLoading] = useState(true);
  const [statusMsg, setStatusMsg] = useState(null);
  const [confirmDeleteKey, setConfirmDeleteKey] = useState(null);
  const approvalInFlightRef = useRef(new Set());
  const [approvalBusyUids, setApprovalBusyUids] = useState(new Set());

  const [creatingPandit, setCreatingPandit] = useState(false);
  const [editingPandit, setEditingPandit] = useState(null);
  const [savingPandit, setSavingPandit] = useState(false);
  const [editPanditForm, setEditPanditForm] = useState({
    fullName: '',
    email: '',
    password: '',
    phone: '',
    address: '',
    experienceYears: '0',
    bio: '',
    approvalStatus: 'approved',
    isAvailable: true,
    gpsEnabled: true,
    lat: '',
    lng: '',
    services: [RITUAL_SERVICES[0]],
    availableSlots: [DEFAULT_TIME_SLOTS[0]],
  });

  const [creatingUser, setCreatingUser] = useState(false);
  const [editingUser, setEditingUser] = useState(null);
  const [savingUser, setSavingUser] = useState(false);
  const [editUserForm, setEditUserForm] = useState({
    displayName: '',
    email: '',
    password: '',
    phone: '',
  });

  const [editingBooking, setEditingBooking] = useState(null);
  const [editBookingForm, setEditBookingForm] = useState({
    serviceType: '',
    scheduledDate: '',
    timeSlot: '',
    ceremonyAddress: '',
    userPhone: '',
    notes: '',
    status: 'pending',
  });

  const [noticeRecipient, setNoticeRecipient] = useState('');
  const [noticeTitle, setNoticeTitle] = useState('');
  const [noticeMessage, setNoticeMessage] = useState('');
  const [sendingNotice, setSendingNotice] = useState(false);

  const loadOverview = useCallback(async () => {
    if (!isAdmin) {
      setLoading(false);
      return;
    }
    try {
      const res = await apiRequest('/api/admin/overview', { authRequired: true });
      setAllPandits(res.pandits || []);
      setAllUsers(res.users || []);
      setAllBookings(res.bookings || []);
    } catch (err) {
      setStatusMsg(err instanceof Error ? err.message : 'Could not load admin overview.');
    } finally {
      setLoading(false);
    }
  }, [isAdmin]);

  useEffect(() => {
    setLoading(true);
    void loadOverview();
    const handler = () => void loadOverview();
    window.addEventListener(DATA_REFRESH_EVENT, handler);
    return () => window.removeEventListener(DATA_REFRESH_EVENT, handler);
  }, [loadOverview]);

  const filteredPandits = useMemo(() => {
    const q = searchTerm.trim().toLowerCase();
    return allPandits.filter((p) => {
      const status = p.approvalStatus || 'approved';
      if (panditFilter !== 'all' && status !== panditFilter) return false;
      if (!q) return true;
      return (
        p.fullName.toLowerCase().includes(q) ||
        p.address.toLowerCase().includes(q) ||
        p.phone.toLowerCase().includes(q) ||
        p.services.some((s) => s.toLowerCase().includes(q))
      );
    });
  }, [allPandits, panditFilter, searchTerm]);

  const filteredUsers = useMemo(() => {
    const q = searchTerm.trim().toLowerCase();
    return allUsers.filter((u) => {
      if (!q) return true;
      return (
        u.displayName.toLowerCase().includes(q) ||
        u.email.toLowerCase().includes(q) ||
        (u.phone || '').toLowerCase().includes(q)
      );
    });
  }, [allUsers, searchTerm]);

  const filteredBookings = useMemo(() => {
    const q = searchTerm.trim().toLowerCase();
    return allBookings.filter((b) => {
      if (bookingFilter !== 'all' && b.status !== bookingFilter) return false;
      if (!q) return true;
      return (
        b.serviceType.toLowerCase().includes(q) ||
        b.userName.toLowerCase().includes(q) ||
        b.panditName.toLowerCase().includes(q) ||
        b.ceremonyAddress.toLowerCase().includes(q)
      );
    });
  }, [allBookings, bookingFilter, searchTerm]);

  if (!isAdmin) {
    return (
      <section className="max-w-xl mx-auto w-full min-w-0 px-4 sm:px-6 py-12">
        <div className="bg-[#FFF8EB] border-2 border-amber-300 rounded-2xl p-8 text-center space-y-3">
          <ShieldCheck className="w-10 h-10 text-red-800 mx-auto" aria-hidden="true" />
          <h1 className="font-display text-2xl font-semibold text-red-950">
            {t.adminRestrictedTitle}
          </h1>
          <p className="text-sm text-stone-700">
            {t.adminRestrictedDesc} {ADMIN_EMAIL}.
          </p>
        </div>
      </section>
    );
  }

  const handlePanditApproval = async (pandit, nextStatus) => {
    if (approvalInFlightRef.current.has(pandit.uid)) return;
    approvalInFlightRef.current.add(pandit.uid);
    setApprovalBusyUids(new Set(approvalInFlightRef.current));
    try {
      const result = await apiRequest(`/api/admin/pandits/${pandit.uid}/approval`, {
        method: 'PATCH',
        authRequired: true,
        body: { approvalStatus: nextStatus },
      });
      await loadOverview();
      triggerDataRefresh('pandits');
      setStatusMsg(
        result.unchanged
          ? `${pandit.fullName} was already ${nextStatus}.`
          : `${pandit.fullName} marked as ${nextStatus} and notified.`
      );
    } catch (err) {
      setStatusMsg(err instanceof Error ? err.message : 'Approval update failed.');
    } finally {
      approvalInFlightRef.current.delete(pandit.uid);
      setApprovalBusyUids(new Set(approvalInFlightRef.current));
    }
  };

  const openEditPandit = (p) => {
    setCreatingPandit(false);
    setEditingPandit(p);
    setEditPanditForm({
      fullName: p.fullName,
      email: '',
      password: '',
      phone: p.phone,
      address: p.address,
      experienceYears: String(p.experienceYears ?? 0),
      bio: p.bio || '',
      approvalStatus: p.approvalStatus || 'approved',
      isAvailable: p.isAvailable,
      gpsEnabled: p.gpsEnabled,
      lat: p.lat,
      lng: p.lng,
      services: p.services?.length ? p.services : [RITUAL_SERVICES[0]],
      availableSlots: p.availableSlots?.length
        ? p.availableSlots
        : [DEFAULT_TIME_SLOTS[0]],
    });
  };

  const openCreatePandit = () => {
    setStatusMsg(null);
    setEditingPandit(null);
    setEditPanditForm({
      fullName: '',
      email: '',
      password: '',
      phone: '',
      address: '',
      experienceYears: '0',
      bio: '',
      approvalStatus: 'approved',
      isAvailable: true,
      gpsEnabled: true,
      lat: '',
      lng: '',
      services: [RITUAL_SERVICES[0]],
      availableSlots: [DEFAULT_TIME_SLOTS[0]],
    });
    setCreatingPandit(true);
  };

  const closePanditForm = () => {
    setCreatingPandit(false);
    setEditingPandit(null);
  };

  const validatePanditForm = () => {
    if (!validatePhone(editPanditForm.phone.trim())) {
      setStatusMsg('Please enter a valid 7–20 digit phone number.');
      return false;
    }
    if (!isWithinNepalBounds(Number(editPanditForm.lat), Number(editPanditForm.lng))) {
      setStatusMsg('Enter latitude and longitude within Nepal.');
      return false;
    }
    if (editPanditForm.services.length === 0 || editPanditForm.availableSlots.length === 0) {
      setStatusMsg('Select at least one service and available slot.');
      return false;
    }
    return true;
  };

  const handleSavePanditEdit = async (e) => {
    e.preventDefault();
    if (!editingPandit) return;
    if (!validatePanditForm()) return;
    setSavingPandit(true);
    try {
      await apiRequest(`/api/admin/pandits/${editingPandit.uid}`, {
        method: 'PUT',
        authRequired: true,
        body: {
          fullName: editPanditForm.fullName.trim().slice(0, VALIDATION_LIMITS.FULL_NAME_MAX),
          phone: editPanditForm.phone.trim().slice(0, VALIDATION_LIMITS.PHONE_MAX),
          address: editPanditForm.address.trim().slice(0, VALIDATION_LIMITS.ADDRESS_MAX),
          experienceYears: Math.max(0, Math.min(80, Number(editPanditForm.experienceYears) || 0)),
          bio: editPanditForm.bio.trim().slice(0, VALIDATION_LIMITS.BIO_MAX),
          approvalStatus: editPanditForm.approvalStatus,
          isAvailable: editPanditForm.isAvailable,
          gpsEnabled: editPanditForm.gpsEnabled,
          lat: Number(editPanditForm.lat),
          lng: Number(editPanditForm.lng),
          services: editPanditForm.services,
          availableSlots: editPanditForm.availableSlots,
        },
      });
      setStatusMsg(`Updated Pandit/Purohit profile for ${editPanditForm.fullName}.`);
      closePanditForm();
      await loadOverview();
      triggerDataRefresh('pandits');
    } catch (err) {
      setStatusMsg(err instanceof Error ? err.message : 'Could not update Pandit/Purohit.');
    } finally {
      setSavingPandit(false);
    }
  };

  const handleCreatePandit = async (e) => {
    e.preventDefault();
    if (!validatePanditForm()) return;

    setSavingPandit(true);
    try {
      await apiRequest('/api/admin/pandits', {
        method: 'POST',
        authRequired: true,
        body: {
          fullName: editPanditForm.fullName.trim().slice(0, VALIDATION_LIMITS.FULL_NAME_MAX),
          email: editPanditForm.email.trim().toLowerCase(),
          password: editPanditForm.password,
          phone: editPanditForm.phone.trim().slice(0, VALIDATION_LIMITS.PHONE_MAX),
          address: editPanditForm.address.trim().slice(0, VALIDATION_LIMITS.ADDRESS_MAX),
          experienceYears: Math.max(0, Math.min(80, Number(editPanditForm.experienceYears) || 0)),
          bio: editPanditForm.bio.trim().slice(0, VALIDATION_LIMITS.BIO_MAX),
          approvalStatus: editPanditForm.approvalStatus,
          isAvailable: editPanditForm.isAvailable,
          gpsEnabled: editPanditForm.gpsEnabled,
          lat: Number(editPanditForm.lat),
          lng: Number(editPanditForm.lng),
          services: editPanditForm.services,
          availableSlots: editPanditForm.availableSlots,
        },
      });
      setStatusMsg(`Created account and Pandit/Purohit profile for ${editPanditForm.fullName}.`);
      closePanditForm();
      await loadOverview();
      triggerDataRefresh('pandits');
    } catch (err) {
      setStatusMsg(err instanceof Error ? err.message : 'Could not add Pandit/Purohit.');
    } finally {
      setSavingPandit(false);
    }
  };
  const handleDeletePandit = async (pandit) => {
    try {
      await apiRequest(`/api/admin/pandits/${pandit.uid}`, {
        method: 'DELETE',
        authRequired: true,
      });
      setConfirmDeleteKey(null);
      setStatusMsg(`Deleted Pandit/Purohit profile (${pandit.fullName}).`);
      await loadOverview();
      triggerDataRefresh('pandits');
    } catch (err) {
      setStatusMsg(err instanceof Error ? err.message : 'Could not delete Pandit/Purohit.');
    }
  };

  const openEditUser = (u) => {
    setCreatingUser(false);
    setEditingUser(u);
    setEditUserForm({
      displayName: u.displayName,
      email: u.email,
      password: '',
      phone: u.phone || '',
    });
  };

  const openCreateUser = () => {
    setStatusMsg(null);
    setEditingUser(null);
    setEditUserForm({ displayName: '', email: '', password: '', phone: '' });
    setCreatingUser(true);
  };

  const closeUserForm = () => {
    setCreatingUser(false);
    setEditingUser(null);
  };

  const validateUserForm = () => {
    const cleanPhone = editUserForm.phone.trim();
    if (cleanPhone && !validatePhone(cleanPhone)) {
      setStatusMsg('User phone must be 7–20 valid digits or left empty.');
      return false;
    }
    if (
      editUserForm.password &&
      (editUserForm.password.length < 8 || editUserForm.password.length > 128)
    ) {
      setStatusMsg(t.passwordLengthError);
      return false;
    }
    return true;
  };

  const handleSaveUserEdit = async (e) => {
    e.preventDefault();
    if (!editingUser) return;
    if (!validateUserForm()) return;
    const cleanPhone = editUserForm.phone.trim();
    setSavingUser(true);
    try {
      await apiRequest(`/api/admin/users/${editingUser.uid}`, {
        method: 'PUT',
        authRequired: true,
        body: {
          displayName:
            editUserForm.displayName.trim().slice(0, VALIDATION_LIMITS.DISPLAY_NAME_MAX) ||
            editingUser.displayName,
          phone: cleanPhone.slice(0, VALIDATION_LIMITS.PHONE_MAX),
          ...(editUserForm.password ? { password: editUserForm.password } : {}),
        },
      });
      setStatusMsg(`Updated user ${editUserForm.displayName}.`);
      closeUserForm();
      await loadOverview();
    } catch (err) {
      setStatusMsg(err instanceof Error ? err.message : 'Could not update user.');
    } finally {
      setSavingUser(false);
    }
  };

  const handleCreateUser = async (e) => {
    e.preventDefault();
    if (!validateUserForm()) return;
    const cleanPhone = editUserForm.phone.trim();
    setSavingUser(true);
    try {
      await apiRequest('/api/admin/users', {
        method: 'POST',
        authRequired: true,
        body: {
          displayName: editUserForm.displayName.trim(),
          email: editUserForm.email.trim().toLowerCase(),
          password: editUserForm.password,
          phone: cleanPhone.slice(0, VALIDATION_LIMITS.PHONE_MAX),
        },
      });
      setStatusMsg(`Created user account for ${editUserForm.email}.`);
      closeUserForm();
      await loadOverview();
    } catch (err) {
      setStatusMsg(err instanceof Error ? err.message : 'Could not create user account.');
    } finally {
      setSavingUser(false);
    }
  };

  const handleDeleteUser = async (targetUser) => {
    try {
      await apiRequest(`/api/admin/users/${targetUser.uid}`, {
        method: 'DELETE',
        authRequired: true,
      });
      setConfirmDeleteKey(null);
      setStatusMsg(`Deleted user account and linked records (${targetUser.email}).`);
      await loadOverview();
    } catch (err) {
      setStatusMsg(err instanceof Error ? err.message : 'Could not delete user.');
    }
  };

  const handleAdminBookingStatus = async (bk, nextStatus) => {
    try {
      await apiRequest(`/api/admin/bookings/${bk.id}/status`, {
        method: 'PATCH',
        authRequired: true,
        body: { status: nextStatus },
      });
      setStatusMsg(`Booking updated to ${nextStatus} and user notified.`);
      await loadOverview();
      triggerDataRefresh('bookings');
    } catch (err) {
      setStatusMsg(err instanceof Error ? err.message : 'Could not update booking status.');
    }
  };

  const openEditBooking = (bk) => {
    setEditingBooking(bk);
    setEditBookingForm({
      serviceType: bk.serviceType,
      scheduledDate: bk.scheduledDate,
      timeSlot: bk.timeSlot,
      ceremonyAddress: bk.ceremonyAddress,
      userPhone: bk.userPhone,
      notes: bk.notes,
      status: bk.status,
    });
  };

  const handleSaveBookingEdit = async (e) => {
    e.preventDefault();
    if (!editingBooking) return;
    if (!validatePhone(editBookingForm.userPhone.trim())) {
      setStatusMsg('Booking phone number must be 7–20 digits.');
      return;
    }
    try {
      await apiRequest(`/api/admin/bookings/${editingBooking.id}`, {
        method: 'PUT',
        authRequired: true,
        body: {
          serviceType: editBookingForm.serviceType
            .trim()
            .slice(0, VALIDATION_LIMITS.SERVICE_NAME_MAX),
          scheduledDate: editBookingForm.scheduledDate,
          timeSlot: editBookingForm.timeSlot.trim().slice(0, VALIDATION_LIMITS.SLOT_NAME_MAX),
          ceremonyAddress: editBookingForm.ceremonyAddress
            .trim()
            .slice(0, VALIDATION_LIMITS.CEREMONY_ADDRESS_MAX),
          userPhone: editBookingForm.userPhone.trim().slice(0, VALIDATION_LIMITS.PHONE_MAX),
          notes: editBookingForm.notes.trim().slice(0, VALIDATION_LIMITS.NOTES_MAX),
          status: editBookingForm.status,
        },
      });
      setStatusMsg(`Saved updates to ${editingBooking.serviceType} booking.`);
      setEditingBooking(null);
      await loadOverview();
      triggerDataRefresh('bookings');
    } catch (err) {
      setStatusMsg(err instanceof Error ? err.message : 'Could not update booking.');
    }
  };

  const handleDeleteBooking = async (bkId) => {
    try {
      await apiRequest(`/api/admin/bookings/${bkId}`, {
        method: 'DELETE',
        authRequired: true,
      });
      setConfirmDeleteKey(null);
      setStatusMsg('Booking permanently deleted.');
      await loadOverview();
      triggerDataRefresh('bookings');
    } catch (err) {
      setStatusMsg(err instanceof Error ? err.message : 'Could not delete booking.');
    }
  };

  const handleSendNotice = async (e) => {
    e.preventDefault();
    if (!noticeRecipient || !noticeTitle.trim() || !noticeMessage.trim() || !user) return;
    setSendingNotice(true);
    try {
      const res = await apiRequest('/api/admin/notifications', {
        method: 'POST',
        authRequired: true,
        body: {
          recipient: noticeRecipient,
          title: noticeTitle,
          message: noticeMessage,
        },
      });
      setStatusMsg(`Notification sent (${res.sentCount || 1} recipient).`);
      setNoticeTitle('');
      setNoticeMessage('');
      triggerDataRefresh('notifications');
    } catch (err) {
      setStatusMsg(err instanceof Error ? err.message : 'Could not send notification.');
    } finally {
      setSendingNotice(false);
    }
  };

  const pendingPanditsCount = allPandits.filter(
    (p) => (p.approvalStatus || 'approved') === 'pending'
  ).length;
  const pendingBookingsCount = allBookings.filter((b) => b.status === 'pending').length;

  return (
    <section className="max-w-7xl mx-auto w-full min-w-0 px-3 sm:px-6 py-5 sm:py-8 space-y-5 sm:space-y-6">
      <div className="bg-[#FFF8EB] border-2 border-amber-300 rounded-2xl p-5 sm:p-6 flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div className="min-w-0">
          <p className="text-xs font-semibold text-red-800 break-words">
            {t.adminConsoleTag} · {ADMIN_EMAIL}
          </p>
          <h1 className="font-display text-2xl sm:text-3xl font-semibold text-red-950 mt-0.5">
            {t.adminPanelTitle}
          </h1>
          <p className="text-sm text-stone-700 mt-1">{t.adminPanelSubtitle}</p>
        </div>

        <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 text-left shrink-0">
          <div className="bg-white border border-amber-300 rounded-xl px-3.5 py-2.5">
            <p className="text-[11px] font-semibold text-stone-600">{t.statPandits}</p>
            <p className="text-lg font-mono font-bold text-red-950 tabular-nums">
              {allPandits.length}
            </p>
          </div>
          <div className="bg-white border border-amber-300 rounded-xl px-3.5 py-2.5">
            <p className="text-[11px] font-semibold text-stone-600">{t.statPanditPending}</p>
            <p className="text-lg font-mono font-bold text-red-800 tabular-nums">
              {pendingPanditsCount}
            </p>
          </div>
          <div className="bg-white border border-amber-300 rounded-xl px-3.5 py-2.5">
            <p className="text-[11px] font-semibold text-stone-600">{t.statUsers}</p>
            <p className="text-lg font-mono font-bold text-red-950 tabular-nums">
              {allUsers.length}
            </p>
          </div>
          <div className="bg-white border border-amber-300 rounded-xl px-3.5 py-2.5">
            <p className="text-[11px] font-semibold text-stone-600">{t.statPendingPujas}</p>
            <p className="text-lg font-mono font-bold text-red-800 tabular-nums">
              {pendingBookingsCount}
            </p>
          </div>
        </div>
      </div>

      {statusMsg && (
        <div className="bg-amber-100 border border-amber-400 text-red-950 px-4 py-3 rounded-xl text-xs font-medium flex items-center justify-between gap-3">
          <span>{statusMsg}</span>
          <button
            type="button"
            onClick={() => setStatusMsg(null)}
            className="font-bold underline shrink-0"
          >
            {t.dismiss}
          </button>
        </div>
      )}

      <div className="flex flex-col md:flex-row md:items-center justify-between gap-3">
        <div className="flex items-center gap-1.5 p-1 bg-amber-200/60 border border-amber-300 rounded-xl overflow-x-auto">
          {[
            { id: 'pandits', label: `${t.statPandits} (${allPandits.length})` },
            { id: 'users', label: `${t.statUsers} (${allUsers.length})` },
            { id: 'bookings', label: `${t.navMobileBookings} (${allBookings.length})` },
            { id: 'blogs', label: t.adminBlogs },
            { id: 'karmakanda', label: t.adminKarmakanda },
            { id: 'analytics', label: t.analyticsTab },
            { id: 'broadcast', label: t.tabSendNotice },
          ].map((tab) => (
            <button
              key={tab.id}
              type="button"
              onClick={() => setActiveTab(tab.id)}
              className={`px-3.5 py-2 rounded-lg text-xs font-semibold whitespace-nowrap shrink-0 min-h-[40px] transition-colors ${
                activeTab === tab.id
                  ? 'bg-red-800 text-amber-50 shadow-xs'
                  : 'text-red-950 hover:bg-amber-100'
              }`}
            >
              {tab.label}
            </button>
          ))}
        </div>

        {activeTab !== 'broadcast' &&
          activeTab !== 'blogs' &&
          activeTab !== 'karmakanda' &&
          activeTab !== 'analytics' && (
            <div className="relative w-full md:w-80">
              <Search
                className="w-4 h-4 text-red-800/70 absolute left-3.5 top-1/2 -translate-y-1/2"
                aria-hidden="true"
              />
              <input
                type="text"
                value={searchTerm}
                onChange={(e) => setSearchTerm(e.target.value)}
                placeholder={t.adminSearchPlaceholder}
                className="w-full pl-10 pr-4 py-2.5 bg-white border border-amber-300 rounded-xl text-xs text-stone-900 focus:outline-none focus:border-red-800 min-h-[44px]"
              />
            </div>
          )}
      </div>

      {loading ? (
        <div className="bg-white border-2 border-amber-300 rounded-2xl p-8 text-center text-sm text-stone-600">
          {t.loadingPlatformRecords}
        </div>
      ) : activeTab === 'analytics' ? (
        <AdminAnalyticsPanel />
      ) : activeTab === 'pandits' ? (
        <div className="space-y-4">
          <div className="flex justify-end">
            <button
              type="button"
              onClick={openCreatePandit}
              className="inline-flex items-center gap-1.5 px-4 py-2.5 bg-red-800 text-amber-50 rounded-xl text-xs font-semibold hover:bg-red-900 min-h-[42px]"
            >
              <UserPlus className="w-4 h-4" aria-hidden="true" />
              <span>{t.addPanditProfile}</span>
            </button>
          </div>
          <div className="flex items-center gap-2 overflow-x-auto pb-1">
            {['all', 'pending', 'approved', 'rejected'].map((st) => (
              <button
                key={st}
                type="button"
                onClick={() => setPanditFilter(st)}
                className={`px-3 py-1.5 rounded-lg text-xs font-semibold border whitespace-nowrap min-h-[36px] ${
                  panditFilter === st
                    ? 'bg-red-800 border-red-800 text-amber-50'
                    : 'bg-white border-amber-300 text-red-950 hover:bg-amber-50'
                }`}
              >
                {st === 'all' ? t.allFilter : translateApprovalStatus(st, lang)}
              </button>
            ))}
          </div>

          {filteredPandits.length === 0 ? (
            <div className="bg-white border-2 border-amber-300 rounded-2xl p-8 text-center text-sm text-stone-600">
              No Pandit/Purohit profiles match the current filter.
            </div>
          ) : (
            <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
              {filteredPandits.map((p) => {
                const approval = p.approvalStatus || 'approved';
                const delKey = `pandit:${p.uid}`;
                return (
                  <article
                    key={p.uid}
                    className="bg-white border-2 border-amber-300 rounded-2xl p-5 space-y-3"
                  >
                    <div className="flex items-start justify-between gap-3">
                      <div className="flex items-start gap-3 min-w-0">
                        <PanditAvatar
                          pandit={p}
                          sizeClass="w-11 h-11 border border-amber-300"
                        />
                        <div className="min-w-0">
                          <div className="flex flex-wrap items-center gap-2 text-xs font-semibold">
                            <span
                              className={
                                approval === 'approved'
                                  ? 'text-emerald-800'
                                  : approval === 'pending'
                                  ? 'text-amber-800'
                                  : 'text-red-800'
                              }
                            >
                              {translateApprovalStatus(approval, lang)}
                            </span>
                            <span aria-hidden="true">·</span>
                            <span className="text-stone-600">
                              {p.isAvailable ? t.shubhAvailable : t.listed}
                            </span>
                            <span aria-hidden="true">·</span>
                            <span className="text-stone-600">
                              {p.gpsEnabled ? t.liveGpsOn : 'GPS Off'}
                            </span>
                          </div>
                          <h2 className="font-display text-lg font-semibold text-red-950 truncate mt-0.5">
                            {p.fullName}
                          </h2>
                        </div>
                      </div>
                    </div>

                    <div className="text-xs text-stone-700 space-y-1">
                      <p className="flex items-center gap-1.5 font-mono tabular-nums">
                        <Phone className="w-3.5 h-3.5 text-red-800 shrink-0" aria-hidden="true" />
                        <span>{p.phone}</span>
                      </p>
                      <p className="flex items-start gap-1.5">
                        <MapPin className="w-3.5 h-3.5 text-red-800 shrink-0 mt-0.5" aria-hidden="true" />
                        <span className="break-words">{p.address}</span>
                      </p>
                      <p className="text-stone-600 line-clamp-1">
                        {p.services.map((s) => translateService(s, lang)).join(' · ')}
                      </p>
                    </div>

                    <div className="pt-3 border-t border-amber-200 flex flex-wrap items-center gap-2">
                      {approval !== 'approved' && (
                        <button
                          type="button"
                          disabled={approvalBusyUids.has(p.uid)}
                          onClick={() => void handlePanditApproval(p, 'approved')}
                          className="inline-flex items-center gap-1 px-3 py-2 bg-emerald-700 text-white rounded-xl text-xs font-semibold hover:bg-emerald-800 disabled:opacity-60 disabled:cursor-wait min-h-[40px]"
                        >
                          <Check className="w-3.5 h-3.5" aria-hidden="true" />
                          <span>{approvalBusyUids.has(p.uid) ? t.updating : t.approve}</span>
                        </button>
                      )}
                      {approval !== 'rejected' && (
                        <button
                          type="button"
                          disabled={approvalBusyUids.has(p.uid)}
                          onClick={() => void handlePanditApproval(p, 'rejected')}
                          className="px-3 py-2 bg-amber-100 border border-amber-400 text-red-950 rounded-xl text-xs font-semibold hover:bg-amber-200 disabled:opacity-60 disabled:cursor-wait min-h-[40px]"
                        >
                          {approvalBusyUids.has(p.uid) ? t.updating : t.reject}
                        </button>
                      )}
                      <button
                        type="button"
                        onClick={() => openEditPandit(p)}
                        className="inline-flex items-center gap-1 px-3 py-2 bg-white border border-amber-300 text-red-950 rounded-xl text-xs font-semibold hover:bg-amber-50 min-h-[40px]"
                      >
                        <Edit3 className="w-3.5 h-3.5" aria-hidden="true" />
                        <span>{t.edit}</span>
                      </button>

                      {confirmDeleteKey === delKey ? (
                        <div className="flex items-center gap-1.5 ml-auto">
                          <button
                            type="button"
                            onClick={() => void handleDeletePandit(p)}
                            className="px-3 py-2 bg-red-800 text-amber-50 rounded-xl text-xs font-semibold hover:bg-red-900 min-h-[40px]"
                          >
                            {t.confirmDelete}
                          </button>
                          <button
                            type="button"
                            onClick={() => setConfirmDeleteKey(null)}
                            className="px-2.5 py-2 bg-white border border-amber-300 text-stone-700 rounded-xl text-xs min-h-[40px]"
                          >
                            {t.keep}
                          </button>
                        </div>
                      ) : (
                        <button
                          type="button"
                          onClick={() => setConfirmDeleteKey(delKey)}
                          className="inline-flex items-center gap-1 px-3 py-2 bg-red-50 border border-red-300 text-red-800 rounded-xl text-xs font-semibold hover:bg-red-100 min-h-[40px] ml-auto"
                        >
                          <Trash2 className="w-3.5 h-3.5" aria-hidden="true" />
                          <span>{t.deleteWord}</span>
                        </button>
                      )}
                    </div>
                  </article>
                );
              })}
            </div>
          )}
        </div>
      ) : activeTab === 'users' ? (
        <div className="space-y-4">
          <div className="flex justify-end">
            <button
              type="button"
              onClick={openCreateUser}
              className="inline-flex items-center gap-1.5 px-4 py-2.5 bg-red-800 text-amber-50 rounded-xl text-xs font-semibold hover:bg-red-900 min-h-[42px]"
            >
              <UserPlus className="w-4 h-4" aria-hidden="true" />
              <span>{t.addUser}</span>
            </button>
          </div>
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
            {filteredUsers.map((u) => {
              const delKey = `user:${u.uid}`;
              const isProtectedUser =
                u.uid === user.uid ||
                u.email.toLowerCase() === ADMIN_EMAIL.toLowerCase();
              return (
                <article
                  key={u.uid}
                  className="bg-white border-2 border-amber-300 rounded-2xl p-5 flex flex-col justify-between gap-4"
                >
                  <div className="space-y-1 min-w-0">
                    <h2 className="font-display text-lg font-semibold text-red-950 truncate">
                      {u.displayName}
                    </h2>
                    <p className="text-xs text-stone-700 truncate">{u.email}</p>
                    <p className="text-xs font-mono tabular-nums text-red-900">
                      {u.phone ? `${t.phoneLabel}: ${u.phone}` : '—'}
                    </p>
                  </div>

                  <div className="pt-3 border-t border-amber-200 flex flex-wrap items-center gap-2">
                    <button
                      type="button"
                      onClick={() => openEditUser(u)}
                      className="inline-flex items-center gap-1 px-3 py-2 bg-amber-400 border border-amber-500 text-red-950 rounded-xl text-xs font-semibold hover:bg-amber-500 min-h-[40px]"
                    >
                      <Edit3 className="w-3.5 h-3.5" aria-hidden="true" />
                      <span>{t.edit}</span>
                    </button>

                    {!isProtectedUser &&
                      (confirmDeleteKey === delKey ? (
                        <div className="flex flex-wrap items-center gap-2 ml-auto">
                          <span className="w-full text-xs text-red-800">
                            {t.adminDeleteUserPrompt}
                          </span>
                          <button
                            type="button"
                            onClick={() => void handleDeleteUser(u)}
                            className="px-3 py-2 bg-red-800 text-amber-50 rounded-xl text-xs font-semibold hover:bg-red-900 min-h-[40px]"
                          >
                            {t.confirmDelete}
                          </button>
                          <button
                            type="button"
                            onClick={() => setConfirmDeleteKey(null)}
                            className="px-2.5 py-2 bg-white border border-amber-300 text-stone-700 rounded-xl text-xs min-h-[40px]"
                          >
                            {t.keep}
                          </button>
                        </div>
                      ) : (
                        <button
                          type="button"
                          onClick={() => setConfirmDeleteKey(delKey)}
                          className="inline-flex items-center gap-1 px-3 py-2 bg-red-50 border border-red-300 text-red-800 rounded-xl text-xs font-semibold hover:bg-red-100 min-h-[40px] ml-auto"
                        >
                          <Trash2 className="w-3.5 h-3.5" aria-hidden="true" />
                          <span>{t.deleteWord}</span>
                        </button>
                      ))}
                  </div>
                </article>
              );
            })}
          </div>
        </div>
      ) : activeTab === 'bookings' ? (
        <div className="space-y-4">
          <div className="flex items-center gap-2 overflow-x-auto pb-1">
            {['all', 'pending', 'confirmed', 'completed', 'cancelled'].map((st) => (
              <button
                key={st}
                type="button"
                onClick={() => setBookingFilter(st)}
                className={`px-3 py-1.5 rounded-lg text-xs font-semibold border whitespace-nowrap min-h-[36px] ${
                  bookingFilter === st
                    ? 'bg-red-800 border-red-800 text-amber-50'
                    : 'bg-white border-amber-300 text-red-950 hover:bg-amber-50'
                }`}
              >
                {st === 'all' ? t.allFilter : translateBookingStatus(st, lang)}
              </button>
            ))}
          </div>

          {filteredBookings.length === 0 ? (
            <div className="bg-white border-2 border-amber-300 rounded-2xl p-8 text-center text-sm text-stone-600">
              {t.noBookingsTitle}
            </div>
          ) : (
            <div className="space-y-3">
              {filteredBookings.map((bk) => {
                const delKey = `booking:${bk.id}`;
                return (
                  <article
                    key={bk.id}
                    className="bg-white border-2 border-amber-300 rounded-2xl p-5 space-y-3"
                  >
                    <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-2">
                      <div className="min-w-0">
                        <p className="text-xs font-semibold text-red-800">
                          {translateBookingStatus(bk.status, lang)}
                        </p>
                        <h2 className="font-display text-lg font-semibold text-red-950">
                          {translateService(bk.serviceType, lang)}
                        </h2>
                        <p className="text-xs text-stone-700 mt-0.5 break-words">
                          {t.fromDevotee} <span className="font-semibold">{bk.userName}</span> ({bk.userPhone}) · {t.panditLabel}:{' '}
                          <span className="font-semibold">{bk.panditName}</span>
                        </p>
                      </div>
                      <span className="text-xs font-mono tabular-nums text-red-950 bg-[#FFF8EB] border border-amber-200 px-2.5 py-1 rounded-lg self-start">
                        {formatBookingDateDual(bk.scheduledDate, lang)} · {translateSlot(bk.timeSlot, lang)}
                      </span>
                    </div>

                    <p className="text-xs text-stone-700 break-words">{bk.ceremonyAddress}</p>

                    <div className="pt-3 border-t border-amber-200 flex flex-wrap items-center gap-2">
                      {bk.status === 'pending' && (
                        <button
                          type="button"
                          onClick={() => void handleAdminBookingStatus(bk, 'confirmed')}
                          className="px-3 py-2 bg-emerald-700 text-white rounded-xl text-xs font-semibold hover:bg-emerald-800 min-h-[40px]"
                        >
                          {t.approveBooking}
                        </button>
                      )}
                      {bk.status === 'confirmed' && (
                        <button
                          type="button"
                          onClick={() => void handleAdminBookingStatus(bk, 'completed')}
                          className="px-3 py-2 bg-amber-400 border border-amber-500 text-red-950 rounded-xl text-xs font-semibold hover:bg-amber-500 min-h-[40px]"
                        >
                          {t.markCompleted}
                        </button>
                      )}
                      <button
                        type="button"
                        onClick={() => openEditBooking(bk)}
                        className="inline-flex items-center gap-1 px-3 py-2 bg-white border border-amber-300 text-red-950 rounded-xl text-xs font-semibold hover:bg-amber-50 min-h-[40px]"
                      >
                        <Edit3 className="w-3.5 h-3.5" aria-hidden="true" />
                        <span>{t.edit}</span>
                      </button>

                      {confirmDeleteKey === delKey ? (
                        <div className="flex items-center gap-1.5 ml-auto">
                          <button
                            type="button"
                            onClick={() => void handleDeleteBooking(bk.id)}
                            className="px-3 py-2 bg-red-800 text-amber-50 rounded-xl text-xs font-semibold hover:bg-red-900 min-h-[40px]"
                          >
                            {t.confirmDelete}
                          </button>
                          <button
                            type="button"
                            onClick={() => setConfirmDeleteKey(null)}
                            className="px-2.5 py-2 bg-white border border-amber-300 text-stone-700 rounded-xl text-xs min-h-[40px]"
                          >
                            {t.keep}
                          </button>
                        </div>
                      ) : (
                        <button
                          type="button"
                          onClick={() => setConfirmDeleteKey(delKey)}
                          className="inline-flex items-center gap-1 px-3 py-2 bg-red-50 border border-red-300 text-red-800 rounded-xl text-xs font-semibold hover:bg-red-100 min-h-[40px] ml-auto"
                        >
                          <Trash2 className="w-3.5 h-3.5" aria-hidden="true" />
                          <span>{t.deleteWord}</span>
                        </button>
                      )}
                    </div>
                  </article>
                );
              })}
            </div>
          )}
        </div>
      ) : activeTab === 'blogs' ? (
        <AdminBlogPanel />
      ) : activeTab === 'karmakanda' ? (
        <AdminKarmakandaPanel />
      ) : (
        <form
          onSubmit={handleSendNotice}
          className="max-w-2xl bg-white border-2 border-amber-300 rounded-2xl p-6 space-y-4"
        >
          <h2 className="font-display text-lg font-semibold text-red-950">
            {t.sendNotificationTitle}
          </h2>
          <div>
            <label className="block text-xs font-semibold text-red-950 mb-1.5">
              {t.recipientLabel}
            </label>
            <select
              required
              value={noticeRecipient}
              onChange={(e) => setNoticeRecipient(e.target.value)}
              className="w-full px-3.5 py-2.5 bg-white border border-amber-300 rounded-xl text-sm text-stone-900 min-h-[44px]"
            >
              <option value="">{t.selectRecipient}</option>
              <option value="ALL_PANDITS">
                {t.allPanditsOption} ({allPandits.length})
              </option>
              <option value="ALL_USERS">
                {t.allUsersOption} ({allUsers.length})
              </option>
              {allPandits.map((p) => (
                <option key={`p:${p.uid}`} value={p.uid}>
                  {t.panditLabel}: {p.fullName} ({p.phone})
                </option>
              ))}
              {allUsers.map((u) => (
                <option key={`u:${u.uid}`} value={u.uid}>
                  {u.displayName} ({u.email})
                </option>
              ))}
            </select>
          </div>

          <div>
            <label className="block text-xs font-semibold text-red-950 mb-1.5">
              {t.titleLabel}
            </label>
            <input
              type="text"
              required
              maxLength={VALIDATION_LIMITS.NOTIF_TITLE_MAX}
              value={noticeTitle}
              onChange={(e) => setNoticeTitle(e.target.value)}
              placeholder="e.g., Shubh Muhurat Update or Profile Approved"
              className="w-full px-3.5 py-2.5 bg-white border border-amber-300 rounded-xl text-sm text-stone-900 min-h-[44px]"
            />
          </div>

          <div>
            <label className="block text-xs font-semibold text-red-950 mb-1.5">
              {t.messageLabel}
            </label>
            <textarea
              rows={3}
              required
              maxLength={VALIDATION_LIMITS.NOTIF_MESSAGE_MAX}
              value={noticeMessage}
              onChange={(e) => setNoticeMessage(e.target.value)}
              placeholder="..."
              className="w-full px-3.5 py-2.5 bg-white border border-amber-300 rounded-xl text-sm text-stone-900"
            />
          </div>

          <button
            type="submit"
            disabled={sendingNotice}
            className="inline-flex items-center justify-center gap-2 px-5 py-3 bg-red-800 text-amber-50 text-sm font-semibold rounded-xl hover:bg-red-900 min-h-[46px]"
          >
            <Send className="w-4 h-4" aria-hidden="true" />
            <span>{sendingNotice ? t.sendingWord : t.sendNotificationBtn}</span>
          </button>
        </form>
      )}

      {(creatingPandit || editingPandit) && (
        <div
          className="fixed inset-0 z-[70] bg-red-950/55 backdrop-blur-[2px] flex items-end sm:items-center justify-center p-0 sm:p-4"
          onClick={closePanditForm}
        >
          <form
            onSubmit={creatingPandit ? handleCreatePandit : handleSavePanditEdit}
            onClick={(e) => e.stopPropagation()}
            className="w-full sm:max-w-lg bg-white rounded-t-3xl sm:rounded-2xl border-2 border-amber-300 shadow-2xl max-h-[90vh] flex flex-col overflow-hidden"
          >
            <div className="px-5 py-4 bg-[#FFF8EB] border-b border-amber-200 flex items-center justify-between">
              <h3 className="font-display text-lg font-semibold text-red-950">
                {creatingPandit ? t.addPanditProfile : `${t.edit}: ${editingPandit.fullName}`}
              </h3>
              <button
                type="button"
                onClick={closePanditForm}
                className="min-w-[40px] min-h-[40px] flex items-center justify-center rounded-xl text-red-900 hover:bg-amber-200/60"
                aria-label={t.close}
              >
                <X className="w-5 h-5" aria-hidden="true" />
              </button>
            </div>
            <div className="p-5 space-y-3 overflow-y-auto">
              {creatingPandit && (
                <p className="p-3 bg-amber-50 border border-amber-300 rounded-xl text-xs text-stone-700">
                  {t.panditAccountNotice}
                </p>
              )}
              {creatingPandit && (
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <label className="block">
                    <span className="block text-xs font-semibold text-red-950 mb-1">
                      {t.emailAddress}
                    </span>
                    <input
                      type="email"
                      autoComplete="email"
                      maxLength={120}
                      required
                      value={editPanditForm.email}
                      onChange={(e) =>
                        setEditPanditForm({ ...editPanditForm, email: e.target.value })
                      }
                      className="w-full px-3 py-2 border border-amber-300 rounded-xl text-sm min-h-[42px]"
                    />
                  </label>
                  <label className="block">
                    <span className="block text-xs font-semibold text-red-950 mb-1">
                      {t.passwordLabel}
                    </span>
                    <input
                      type="password"
                      autoComplete="new-password"
                      minLength={8}
                      maxLength={128}
                      required
                      value={editPanditForm.password}
                      onChange={(e) =>
                        setEditPanditForm({ ...editPanditForm, password: e.target.value })
                      }
                      className="w-full px-3 py-2 border border-amber-300 rounded-xl text-sm min-h-[42px]"
                    />
                  </label>
                </div>
              )}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-semibold text-red-950 mb-1">
                    {t.fullNameReq}
                  </label>
                  <input
                    type="text"
                    required
                    value={editPanditForm.fullName}
                    onChange={(e) =>
                      setEditPanditForm({ ...editPanditForm, fullName: e.target.value })
                    }
                    className="w-full px-3 py-2 border border-amber-300 rounded-xl text-sm min-h-[42px]"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-red-950 mb-1">
                    {t.phoneLabel}
                  </label>
                  <input
                    type="tel"
                    required
                    value={editPanditForm.phone}
                    onChange={(e) =>
                      setEditPanditForm({ ...editPanditForm, phone: e.target.value })
                    }
                    className="w-full px-3 py-2 border border-amber-300 rounded-xl text-sm min-h-[42px]"
                  />
                </div>
              </div>
              <div>
                <label className="block text-xs font-semibold text-red-950 mb-1">
                  {t.serviceAddressReq}
                </label>
                <input
                  type="text"
                  required
                  value={editPanditForm.address}
                  onChange={(e) =>
                    setEditPanditForm({ ...editPanditForm, address: e.target.value })
                  }
                  className="w-full px-3 py-2 border border-amber-300 rounded-xl text-sm min-h-[42px]"
                />
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-semibold text-red-950 mb-1">
                    {t.latitude}
                  </label>
                  <input
                    type="number"
                    required
                    min="26.3"
                    max="30.5"
                    step="any"
                    value={editPanditForm.lat}
                    onChange={(e) =>
                      setEditPanditForm({ ...editPanditForm, lat: e.target.value })
                    }
                    className="w-full px-3 py-2 border border-amber-300 rounded-xl text-sm min-h-[42px]"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-red-950 mb-1">
                    {t.longitude}
                  </label>
                  <input
                    type="number"
                    required
                    min="80"
                    max="88.3"
                    step="any"
                    value={editPanditForm.lng}
                    onChange={(e) =>
                      setEditPanditForm({ ...editPanditForm, lng: e.target.value })
                    }
                    className="w-full px-3 py-2 border border-amber-300 rounded-xl text-sm min-h-[42px]"
                  />
                </div>
              </div>
              <div>
                <p className="block text-xs font-semibold text-red-950 mb-1">
                  {t.specializedServicesReq}
                </p>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                  {RITUAL_SERVICES.map((service) => (
                    <label
                      key={service}
                      className="inline-flex items-center gap-2 text-xs text-stone-700"
                    >
                      <input
                        type="checkbox"
                        checked={editPanditForm.services.includes(service)}
                        onChange={(e) =>
                          setEditPanditForm((previous) => ({
                            ...previous,
                            services: e.target.checked
                              ? [...previous.services, service]
                              : previous.services.filter((item) => item !== service),
                          }))
                        }
                      />
                      <span>{translateService(service, lang)}</span>
                    </label>
                  ))}
                </div>
              </div>
              <div>
                <p className="block text-xs font-semibold text-red-950 mb-1">
                  {t.preferredShubhSlotsReq}
                </p>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                  {DEFAULT_TIME_SLOTS.map((slot) => (
                    <label
                      key={slot}
                      className="inline-flex items-center gap-2 text-xs text-stone-700"
                    >
                      <input
                        type="checkbox"
                        checked={editPanditForm.availableSlots.includes(slot)}
                        onChange={(e) =>
                          setEditPanditForm((previous) => ({
                            ...previous,
                            availableSlots: e.target.checked
                              ? [...previous.availableSlots, slot]
                              : previous.availableSlots.filter((item) => item !== slot),
                          }))
                        }
                      />
                      <span>{translateSlot(slot, lang)}</span>
                    </label>
                  ))}
                </div>
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-semibold text-red-950 mb-1">
                    {t.adminVerification}
                  </label>
                  <select
                    value={editPanditForm.approvalStatus}
                    onChange={(e) =>
                      setEditPanditForm({
                        ...editPanditForm,
                        approvalStatus: e.target.value,
                      })
                    }
                    className="w-full px-3 py-2 border border-amber-300 rounded-xl text-sm min-h-[42px]"
                  >
                    <option value="pending">{translateApprovalStatus('pending', lang)}</option>
                    <option value="approved">{translateApprovalStatus('approved', lang)}</option>
                    <option value="rejected">{translateApprovalStatus('rejected', lang)}</option>
                  </select>
                </div>
                <div>
                  <label className="block text-xs font-semibold text-red-950 mb-1">
                    {t.experienceYrs}
                  </label>
                  <input
                    type="number"
                    min={0}
                    max={80}
                    value={editPanditForm.experienceYears}
                    onChange={(e) =>
                      setEditPanditForm({
                        ...editPanditForm,
                        experienceYears: e.target.value,
                      })
                    }
                    className="w-full px-3 py-2 border border-amber-300 rounded-xl text-sm min-h-[42px]"
                  />
                </div>
              </div>
              <div>
                <label className="block text-xs font-semibold text-red-950 mb-1">
                  {t.shortBioLabel}
                </label>
                <textarea
                  rows={2}
                  value={editPanditForm.bio}
                  onChange={(e) =>
                    setEditPanditForm({ ...editPanditForm, bio: e.target.value })
                  }
                  className="w-full px-3 py-2 border border-amber-300 rounded-xl text-sm"
                />
              </div>
              <div className="flex flex-wrap gap-4 pt-1">
                <label className="inline-flex items-center gap-2 text-xs font-semibold text-red-950">
                  <input
                    type="checkbox"
                    checked={editPanditForm.isAvailable}
                    onChange={(e) =>
                      setEditPanditForm({
                        ...editPanditForm,
                        isAvailable: e.target.checked,
                      })
                    }
                  />
                  <span>{t.availableWord}</span>
                </label>
                <label className="inline-flex items-center gap-2 text-xs font-semibold text-red-950">
                  <input
                    type="checkbox"
                    checked={editPanditForm.gpsEnabled}
                    onChange={(e) =>
                      setEditPanditForm({
                        ...editPanditForm,
                        gpsEnabled: e.target.checked,
                      })
                    }
                  />
                  <span>{t.liveGps}</span>
                </label>
              </div>
              <button
                type="submit"
                disabled={savingPandit}
                className="w-full py-3 bg-red-800 text-amber-50 font-semibold text-sm rounded-xl hover:bg-red-900 disabled:opacity-60 min-h-[46px]"
              >
                {savingPandit
                  ? t.savingProfile
                  : creatingPandit
                    ? t.addPanditProfile
                    : t.saveProfileUpdates}
              </button>
            </div>
          </form>
        </div>
      )}

      {(creatingUser || editingUser) && (
        <div
          className="fixed inset-0 z-[70] bg-red-950/55 backdrop-blur-[2px] flex items-end sm:items-center justify-center p-0 sm:p-4"
          onClick={closeUserForm}
        >
          <form
            onSubmit={creatingUser ? handleCreateUser : handleSaveUserEdit}
            onClick={(e) => e.stopPropagation()}
            className="w-full sm:max-w-md bg-white rounded-t-3xl sm:rounded-2xl border-2 border-amber-300 shadow-2xl overflow-hidden"
          >
            <div className="px-5 py-4 bg-[#FFF8EB] border-b border-amber-200 flex items-center justify-between">
              <h3 className="font-display text-lg font-semibold text-red-950">
                {creatingUser ? t.createUser : t.editDeleteProfile}
              </h3>
              <button
                type="button"
                onClick={closeUserForm}
                className="min-w-[40px] min-h-[40px] flex items-center justify-center rounded-xl text-red-900 hover:bg-amber-200/60"
                aria-label={t.close}
              >
                <X className="w-5 h-5" aria-hidden="true" />
              </button>
            </div>
            <div className="p-5 space-y-3">
              <div>
                <label className="block text-xs font-semibold text-red-950 mb-1">
                  {t.displayName}
                </label>
                <input
                  type="text"
                  required
                  value={editUserForm.displayName}
                  onChange={(e) =>
                    setEditUserForm({ ...editUserForm, displayName: e.target.value })
                  }
                  className="w-full px-3 py-2 border border-amber-300 rounded-xl text-sm min-h-[42px]"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-red-950 mb-1">
                  {t.emailAddress}
                </label>
                <input
                  type="email"
                  autoComplete="email"
                  maxLength={120}
                  required
                  readOnly={!creatingUser}
                  value={editUserForm.email}
                  onChange={(e) =>
                    setEditUserForm({ ...editUserForm, email: e.target.value })
                  }
                  className="w-full px-3 py-2 border border-amber-300 rounded-xl text-sm min-h-[42px] read-only:bg-amber-50 read-only:text-stone-600"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-red-950 mb-1">
                  {creatingUser ? t.passwordLabel : t.passwordOptional}
                </label>
                <input
                  type="password"
                  autoComplete="new-password"
                  minLength={8}
                  maxLength={128}
                  required={creatingUser}
                  value={editUserForm.password}
                  onChange={(e) =>
                    setEditUserForm({ ...editUserForm, password: e.target.value })
                  }
                  className="w-full px-3 py-2 border border-amber-300 rounded-xl text-sm min-h-[42px]"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-red-950 mb-1">
                  {t.yourPhone}
                </label>
                <input
                  type="tel"
                  value={editUserForm.phone}
                  onChange={(e) =>
                    setEditUserForm({ ...editUserForm, phone: e.target.value })
                  }
                  placeholder="+977 98..."
                  className="w-full px-3 py-2 border border-amber-300 rounded-xl text-sm min-h-[42px]"
                />
              </div>
              <button
                type="submit"
                disabled={savingUser}
                className="w-full py-3 bg-red-800 text-amber-50 font-semibold text-sm rounded-xl hover:bg-red-900 disabled:opacity-60 min-h-[46px]"
              >
                {savingUser
                  ? t.savingProfile
                  : creatingUser
                    ? t.createUser
                    : t.saveProfileChanges}
              </button>
            </div>
          </form>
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
              <h3 className="font-display text-lg font-semibold text-red-950">
                {t.editPujaRequest}
              </h3>
              <button
                type="button"
                onClick={() => setEditingBooking(null)}
                className="min-w-[40px] min-h-[40px] flex items-center justify-center rounded-xl text-red-900 hover:bg-amber-200/60"
              >
                <X className="w-5 h-5" />
              </button>
            </div>
            <div className="p-5 space-y-3 overflow-y-auto">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-semibold text-red-950 mb-1">
                    {t.ritualNeeded}
                  </label>
                  <input
                    type="text"
                    required
                    value={editBookingForm.serviceType}
                    onChange={(e) =>
                      setEditBookingForm({ ...editBookingForm, serviceType: e.target.value })
                    }
                    className="w-full px-3 py-2 border border-amber-300 rounded-xl text-sm min-h-[42px]"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-red-950 mb-1">
                    Status
                  </label>
                  <select
                    value={editBookingForm.status}
                    onChange={(e) =>
                      setEditBookingForm({
                        ...editBookingForm,
                        status: e.target.value,
                      })
                    }
                    className="w-full px-3 py-2 border border-amber-300 rounded-xl text-sm min-h-[42px]"
                  >
                    <option value="pending">{translateBookingStatus('pending', lang)}</option>
                    <option value="confirmed">{translateBookingStatus('confirmed', lang)}</option>
                    <option value="completed">{translateBookingStatus('completed', lang)}</option>
                    <option value="cancelled">{translateBookingStatus('cancelled', lang)}</option>
                  </select>
                </div>
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-semibold text-red-950 mb-1">
                    {t.pujaDate}
                  </label>
                  <input
                    type="date"
                    required
                    value={editBookingForm.scheduledDate}
                    onChange={(e) =>
                      setEditBookingForm({
                        ...editBookingForm,
                        scheduledDate: e.target.value,
                      })
                    }
                    className="w-full px-3 py-2 border border-amber-300 rounded-xl text-sm min-h-[42px]"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-red-950 mb-1">
                    {t.yourPhone}
                  </label>
                  <input
                    type="tel"
                    required
                    value={editBookingForm.userPhone}
                    onChange={(e) =>
                      setEditBookingForm({ ...editBookingForm, userPhone: e.target.value })
                    }
                    className="w-full px-3 py-2 border border-amber-300 rounded-xl text-sm min-h-[42px]"
                  />
                </div>
              </div>
              <div>
                <label className="block text-xs font-semibold text-red-950 mb-1">
                  {t.preferredSlot}
                </label>
                <input
                  type="text"
                  required
                  value={editBookingForm.timeSlot}
                  onChange={(e) =>
                    setEditBookingForm({ ...editBookingForm, timeSlot: e.target.value })
                  }
                  className="w-full px-3 py-2 border border-amber-300 rounded-xl text-sm min-h-[42px]"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-red-950 mb-1">
                  {t.ceremonyAddress}
                </label>
                <input
                  type="text"
                  required
                  value={editBookingForm.ceremonyAddress}
                  onChange={(e) =>
                    setEditBookingForm({
                      ...editBookingForm,
                      ceremonyAddress: e.target.value,
                    })
                  }
                  className="w-full px-3 py-2 border border-amber-300 rounded-xl text-sm min-h-[42px]"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-red-950 mb-1">
                  {t.sankalpNotesLabel}
                </label>
                <textarea
                  rows={2}
                  value={editBookingForm.notes}
                  onChange={(e) =>
                    setEditBookingForm({ ...editBookingForm, notes: e.target.value })
                  }
                  className="w-full px-3 py-2 border border-amber-300 rounded-xl text-sm"
                />
              </div>
              <button
                type="submit"
                className="w-full py-3 bg-red-800 text-amber-50 font-semibold text-sm rounded-xl hover:bg-red-900 min-h-[46px]"
              >
                {t.saveUpdatedRequest}
              </button>
            </div>
          </form>
        </div>
      )}
    </section>
  );
}

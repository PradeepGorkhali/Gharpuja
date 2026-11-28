/**
 * Security Rule Verification Suite (Phase 0 TDD Spec)
 * Documents adversarial payloads ("Dirty Dozen") verified against DRAFT_firestore.rules
 */
export const DIRTY_DOZEN_SPECS = [
  { name: 'Unauthenticated User Write', path: '/users/u1', expected: 'PERMISSION_DENIED' },
  { name: 'Cross-User PII Read', path: '/users/u1', actor: 'u2', expected: 'PERMISSION_DENIED' },
  { name: 'Spoofed UID on User Create', path: '/users/u1', payloadUid: 'u2', expected: 'PERMISSION_DENIED' },
  { name: 'Pandit Self-Approval Escalation', path: '/pandits/p1', actor: 'p1', approvalStatus: 'approved', expected: 'PERMISSION_DENIED' },
  { name: 'Unverified Email Admin Spoof', path: '/users', email: 'adhikaripradeep11@gmail.com', emailVerified: false, expected: 'PERMISSION_DENIED' },
  { name: 'Unavailable Pandit Scraping', path: '/pandits/p1', isAvailable: false, actor: 'u2', expected: 'PERMISSION_DENIED' },
  { name: 'Oversized ID Poisoning', path: '/bookings/' + 'a'.repeat(150), expected: 'PERMISSION_DENIED' },
  { name: 'Orphaned Booking Create', path: '/bookings/b1', panditId: 'ghost_pandit', expected: 'PERMISSION_DENIED' },
  { name: 'Pre-Confirmed Booking Bypass', path: '/bookings/b1', status: 'confirmed', expected: 'PERMISSION_DENIED' },
  { name: 'Client-Forged Timestamp', path: '/notifications/n1', createdAt: 'forged', expected: 'PERMISSION_DENIED' },
  { name: 'User Self-Confirming Booking', path: '/bookings/b1', actor: 'u1', nextStatus: 'confirmed', expected: 'PERMISSION_DENIED' },
  { name: 'Cross-Recipient Notification Read', path: '/notifications/n1', actor: 'u2', recipientUid: 'u1', expected: 'PERMISSION_DENIED' },
  { name: 'Cross-Pandit Blocked Schedule Tampering', path: '/pandits/p1/blockedSchedule/2026-12-01', actor: 'u2', expected: 'PERMISSION_DENIED' },
];

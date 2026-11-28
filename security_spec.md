# PanditSetu Security Specification (Phase 0)

## 1. Data Invariants
1. **User Identity & Self-Management**: A `/users/{userId}` document can only be read, updated, or deleted by the verified user `request.auth.uid == userId` or the verified Admin (`adhikaripradeep11@gmail.com`). `uid` and `createdAt` remain immutable.
2. **Pandit Ownership, Approval Integrity & Availability Privacy**: A `/pandits/{panditId}` profile can only be created, updated, or deleted by `request.auth.uid == panditId` or Admin. Non-owners/non-admins can only read/list a Pandit profile when `resource.data.isAvailable == true`. Only Admin can set `approvalStatus` to `'approved'` or `'rejected'`.
3. **Ritual Photo Integrity**: `/pandits/{panditId}/ritualPhotos/{photoId}` can only be created, updated (`caption`, `serviceName`, `isPublic`), or deleted by `request.auth.uid == panditId` or Admin, with `imageData <= 250000` chars.
4. **Booking Integrity & Referential Existence**: A `/bookings/{bookingId}` document cannot exist without an existing `/pandits/{panditId}` document, must be created by `request.auth.uid == incoming().userId` with `status == 'pending'`, can be edited by the user while `'pending'`, can be status-transitioned by the Pandit or Admin, and can be deleted by the owner user, assigned Pandit, or Admin.
5. **Notification Integrity**: `/notifications/{notificationId}` documents can only be read or deleted by `recipientUid == request.auth.uid` or Admin, must be created with `isRead == false` and `actorUid == request.auth.uid` (or Admin), and users can only toggle `isRead`.
6. **Bootstrapped Verified Admin**: Admin privileges are granted strictly when `request.auth != null && request.auth.token.email_verified == true && request.auth.token.email == 'adhikaripradeep11@gmail.com'`.
7. **Blocked Schedule Integrity**: `/pandits/{panditId}/blockedSchedule/{dateId}` requires an existing parent `/pandits/{panditId}` doc, a strict `YYYY-MM-DD` document ID matching `incoming().date`, bounded `blockedSlots` (`<= 8`), and owner-only or Admin writes.

## 2. The "Dirty Dozen" Payloads (Expected: PERMISSION_DENIED)
1. **Unauthenticated User Profile Write**: Writing `/users/u1` without `request.auth`.
2. **Cross-User PII Read**: User `u2` reading `/users/u1`.
3. **Spoofed UID on User Create**: User `u1` creating `/users/u1` with `{ uid: "u2", ... }`.
4. **Pandit Self-Approval Escalation**: Pandit `p1` updating `approvalStatus: "approved"` on `/pandits/p1`.
5. **Unverified Email Admin Spoof**: User with `email: "adhikaripradeep11@gmail.com"` and `email_verified: false` reading `/users`.
6. **Unavailable Pandit Scraping**: User `u2` reading or listing `/pandits/p1` when `isAvailable == false`.
7. **Oversized ID Poisoning**: Creating `/bookings/<150-char-invalid-id>` or `/notifications/bad$id`.
8. **Orphaned Booking Create**: User `u1` creating a booking for a non-existent `panditId: "ghost_pandit"`.
9. **Pre-Confirmed Booking Bypass**: User `u1` creating a booking with `status: "confirmed"` instead of `"pending"`.
10. **Client-Forged Timestamp**: Creating a notification with `createdAt: "2020-01-01T00:00:00Z"` instead of `request.time`.
11. **User Self-Confirming Booking**: Devotee `u1` updating their own booking `status` from `"pending"` to `"confirmed"`.
12. **Cross-Recipient Notification Read**: User `u2` reading or deleting `/notifications/n1` where `recipientUid == "u1"`.
13. **Cross-Pandit Blocked Schedule Tampering**: User `u2` writing or deleting `/pandits/p1/blockedSchedule/2026-12-01` or using a malformed non-date ID.

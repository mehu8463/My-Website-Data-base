# Security Specification — ANONYMOUS X | TEMP MEDIA

## 1. Data Invariants
1. **Admin Isolation**: Only the verified bootstrapped administrator account (`anonymousx536@gmail.com` with `email_verified == true`) or an already-registered verified document in `/admins/{uid}` may read or write `/admins`, `/media`, `/sharing_links`, `/access_logs`, or `/simulations`.
2. **No Self-Assigned Privilege Escalation**: Unprivileged users cannot create `/admins/{uid}` documents or grant themselves `role: "admin"`.
3. **Strict Ownership & Immutability**: Every `/media`, `/sharing_links`, `/access_logs`, and `/simulations` document must carry `ownerId == request.auth.uid`, which is immutable after creation.
4. **No Public Collection Enumeration**: Unauthenticated or non-admin users are denied all `get`, `list`, `create`, `update`, and `delete` operations across all Firestore collections.
5. **Strict Schema & Bounds**: All documents reject unknown ("ghost") fields via `hasAll` / `hasOnly` and enforce string length bounds, ID regex (`^[a-zA-Z0-9_\-]+$`), and server timestamps (`request.time`).
6. **Parent Reference Integrity**: `/access_logs/{logId}` must reference an existing `/sharing_links/{linkId}` owned by the same admin.

## 2. The "Dirty Dozen" Attack Payloads
1. **Unverified Admin Email Spoof**: Signed-in token with `email == 'anonymousx536@gmail.com'` and `email_verified == false` attempting to create `/admins/{uid}` -> **PERMISSION_DENIED**.
2. **Privilege Escalation**: Non-admin authenticated user creating `/admins/{uid}` with `{ role: 'admin' }` -> **PERMISSION_DENIED**.
3. **Ghost Field Injection on Media**: Admin creating `/media/{mediaId}` with extra field `isPublic: true` -> **PERMISSION_DENIED**.
4. **ID Poisoning**: Admin creating `/media/../../etc/passwd` or 500-char ID -> **PERMISSION_DENIED**.
5. **OwnerId Spoofing**: Admin creating `/media/{mediaId}` with `ownerId: "other-uid"` -> **PERMISSION_DENIED**.
6. **Timestamp Forgery**: Admin creating `/sharing_links/{linkId}` with backdated client `createdAt` instead of `request.time` -> **PERMISSION_DENIED**.
7. **Unbounded Array Attack**: Admin creating `/sharing_links/{linkId}` with `mediaIds` containing 101 items or non-string first element -> **PERMISSION_DENIED**.
8. **Blanket List Query Scraping**: Anonymous or non-admin user querying `collection('sharing_links')` -> **PERMISSION_DENIED**.
9. **Immutable Field Tampering**: Admin updating `/media/{mediaId}` and attempting to change `uploadedAt` or `ownerId` -> **PERMISSION_DENIED**.
10. **Orphaned Access Log**: Admin creating `/access_logs/{logId}` pointing to non-existent `linkId: "missing-link"` -> **PERMISSION_DENIED**.
11. **Value Poisoning on Update**: Admin updating `/sharing_links/{linkId}` status with a 1MB string or invalid enum `"COMPROMISED"` -> **PERMISSION_DENIED**.
12. **PII / Admin Profile Cross-Read**: Non-admin signed-in user attempting `get(/admins/{adminId})` -> **PERMISSION_DENIED**.

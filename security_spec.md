# Glint Security Specification (Phase 0 — Payload-First TDD)

## 1. Data Invariants
1. **Strict Identity Ownership (PII Isolation)**: A document at `/users/{userId}` can only be read, created, updated, or deleted by the authenticated, email-verified user whose `request.auth.uid == userId`. No blanket `list` is permitted on `/users`.
2. **Master Gate Relational Sync**: A document at `/users/{userId}/radarRecords/{recordId}` can only be created when the parent `/users/{userId}` document exists, and `ownerId` strictly matches both `userId` and `request.auth.uid`.
3. **Immutable Ownership & Creation Timestamps**: `uid`, `ownerId`, and `createdAt` can never be changed after creation. `createdAt == request.time` on create; `updatedAt == request.time` on create and update.
4. **Strict Allowlisted Fields & Array Guarding**: `connectedApps` is bounded to `size() <= 3` and `hasOnly(['linkedin', 'gmail', 'discord'])`. No shadow/ghost fields (e.g., `isAdmin`, `role`, `plan`) are allowed on any document.
5. **Bounded Sizing (Denial-of-Wallet Guard)**: Every document ID matches `^[a-zA-Z0-9_\-]+$` with `size() <= 128`, and every string field enforces explicit `size()` limits matching `firebase-blueprint.json`.
6. **Verified Identity**: All write operations require `request.auth != null && request.auth.token.email_verified == true`.
7. **Secure List Queries**: `allow list` on `/users/{userId}/radarRecords` explicitly enforces `resource.data.ownerId == request.auth.uid`.

## 2. The "Dirty Dozen" Adversarial Payloads (All MUST Return PERMISSION_DENIED)
1. **Cross-User Profile Read**: User B attempts `get /users/userA`.
2. **Users Collection Scrape**: User B attempts `list /users`.
3. **Identity Spoofing on Create**: User A attempts `create /users/userA` with `{ uid: "userB", ... }`.
4. **Ghost Privilege Field (Shadow Write)**: User A attempts `create /users/userA` with extra field `{ isAdmin: true }`.
5. **Unverified Email Spoof**: User A with `email_verified: false` attempts `create /users/userA`.
6. **Fake Client Timestamp**: User A attempts `create /users/userA` with `createdAt: "2020-01-01T00:00:00Z"` instead of `request.time`.
7. **Invalid Connected App Injection**: User A attempts `update /users/userA` with `connectedApps: ["linkedin", "hacked_app"]`.
8. **Connected Apps Array Overflow**: User A attempts `update /users/userA` with 4 items in `connectedApps`.
9. **ID Poisoning**: User A attempts `create /users/userA/radarRecords/<150-char-invalid-id!@#>` with invalid characters.
10. **Orphaned Subcollection Write**: User A attempts `create /users/userA/radarRecords/r1` before `/users/userA` exists.
11. **Priority Out-of-Bounds Poisoning**: User A attempts `create /users/userA/radarRecords/r1` with `priority: 99`.
12. **Immutable Owner Mutation / Cross-Tenant List**: User A attempts `update` changing `ownerId` or User B attempts `list /users/userA/radarRecords`.

## 3. Red Team Audit Matrix
| Collection | Identity Spoofing | Shadow Fields | PII Leak | Value Poisoning | Query Trust |
| --- | --- | --- | --- | --- | --- |
| `/users/{userId}` | Blocked (`uid == request.auth.uid && userId == request.auth.uid`) | Blocked (`hasOnly` + `affectedKeys().hasOnly`) | Blocked (owner-only `get`, no `list`) | Blocked (`isValidUserProfile` on create & update) | N/A (`list: false`) |
| `/users/{userId}/radarRecords/{recordId}` | Blocked (`ownerId == request.auth.uid && ownerId == userId`) | Blocked (`hasOnly` + `affectedKeys().hasOnly`) | Blocked (owner-only `get`/`list`) | Blocked (`isValidRadarScan` on create & update) | Blocked (`resource.data.ownerId == request.auth.uid`) |

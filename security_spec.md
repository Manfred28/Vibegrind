# Winghound Telemetry — Firestore Security Specification (Phase 0 TDD)

## 1. Data Invariants

1. **Global Default-Deny**: Every path outside explicitly matched collections (`/telemetry_events/{eventId}` and `/admins/{adminUid}`) is denied for both read and write.
2. **Write-Only Public Telemetry**: Unauthenticated static GitHub Pages and AI Studio clients may **only** `create` new documents in `/telemetry_events/{eventId}`. They can never `get`, `list`, `update`, or `delete` any telemetry document.
3. **Zero PII**: Telemetry documents contain only a random anonymous `sessionId`, version metadata (`gameVersion`, `balanceVersion`, `buildId`, `channel`), and stage/combat/loot numeric metrics. No emails, names, IP addresses, or arbitrary free-form blobs are allowed.
4. **Strict Schema & Size Enforcement**: Every created `TelemetryEvent` must satisfy `isValidId(eventId)` and `isValidTelemetryEvent(incoming())` enforcing `hasAll(...)`, `hasOnly(...)`, exact `eventId == path`, strict string `.size()` limits, bounded array sizes (`waveEvents <= 4`, `flags <= 10`, `damageByDepth == 4`, `projBreakdown <= 8`, `srcBreakdown <= 8`), numeric range bounds, enum checks, and server-enforced timestamp `createdAt == request.time`.
5. **Immutable Records**: `allow update: if false;` on `/telemetry_events/{eventId}` eliminates all update-gap and post-hoc tampering vectors.
6. **Verified Admin-Only Analytics Reads**: `get`, `list`, and `delete` on `/telemetry_events/{eventId}` require `isAdmin()`, which checks `request.auth != null && request.auth.token.email_verified == true` AND either the bootstrapped owner email (`Whixxy213@gmail.com`) or an existing `/admins/$(request.auth.uid)` document.
7. **Zero Client Privilege Escalation**: `/admins/{adminUid}` denies all `list`, `create`, `update`, and `delete` from client SDKs; only self-`get` is permitted.

## 2. The "Dirty Dozen" Adversarial Payloads (Must Return PERMISSION_DENIED)

1. **Shadow Field Injection (Ghost Key)**: `create` on `/telemetry_events/evt_test_001` with valid required fields plus `isAdmin: true` or `notes: "spam"`. Rejected by `data.keys().hasOnly(...)`.
2. **Path / Payload ID Mismatch**: `create` on `/telemetry_events/evt_aaa` with `eventId: "evt_bbb"`. Rejected by `data.eventId == eventId`.
3. **ID Poisoning (Denial of Wallet)**: `create` on `/telemetry_events/<200-char-junk>` or containing invalid characters (`../` or spaces). Rejected by `isValidId(eventId)`.
4. **Client Timestamp Forgery**: `create` with client-supplied `createdAt: "2026-01-01T00:00:00Z"` or past Timestamp instead of `serverTimestamp()`. Rejected by `data.createdAt == request.time`.
5. **Oversized String Payload**: `create` with 500-character `loadoutSummary` or `stageName`. Rejected by `.size() <= 180` / `.size() <= 64`.
6. **Unbounded Array Injection**: `create` with `flags` containing 15 entries or `waveEvents` containing 10 entries. Rejected by `data.flags.size() <= 10` and `data.waveEvents.size() <= 4`.
7. **Invalid Enum / Value Poisoning**: `create` with `outcome: "hacked"`, `channel: "evil"`, or `actNumber: -5` / `minHullPct: 999`. Rejected by enum and numeric range checks.
8. **Telemetry Mutability / Tampering**: `update` on an existing `/telemetry_events/evt_test_001` by any user (even admin). Rejected by `allow update: if false;`.
9. **Public Scraping / Telemetry Enumeration**: Unauthenticated or non-admin signed-in `get` or `list` on `/telemetry_events`. Rejected by `allow get, list: if isAdmin();`.
10. **Unverified Admin Email Spoofing**: Signed-in user with `email == "Whixxy213@gmail.com"` and `email_verified == false` attempting `list` on `/telemetry_events`. Rejected by `request.auth.token.email_verified == true`.
11. **Self-Assigned Admin Escalation**: Signed-in user attempting `create` or `update` on `/admins/{uid}` with `{ role: "admin" }`. Rejected by `allow create, update, delete: if false;`.
12. **Unmatched Collection Access**: Any read/write on `/users/foo`, `/scores/bar`, or `/test/connection`. Rejected by the global default-deny catch-all `match /{document=**}`.

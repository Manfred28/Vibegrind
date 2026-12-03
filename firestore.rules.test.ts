/**
 * Winghound Telemetry — Firestore Rules Security Test Vectors (Phase 0 TDD)
 *
 * Documents and verifies all 12 "Dirty Dozen" adversarial payloads against
 * the schema and access-control invariants enforced in `firestore.rules`.
 *
 * Run against the Firebase Emulator Suite when testing locally:
 *   firebase emulators:exec --only firestore "npx tsx firestore.rules.test.ts"
 */

export interface DirtyDozenCase {
  id: number;
  name: string;
  operation: 'create' | 'update' | 'get' | 'list' | 'delete';
  path: string;
  auth: { uid?: string; email?: string; email_verified?: boolean } | null;
  payload?: Record<string, unknown>;
  expected: 'PERMISSION_DENIED';
  blockingRule: string;
}

const VALID_BASE_EVENT: Record<string, unknown> = {
  eventId: 'evt_1796300000_ab12cd',
  sessionId: 'sess_ab12cd34ef56',
  gameVersion: '1.7.2',
  balanceVersion: '1.7.2',
  buildId: 'a1b2c3d',
  channel: 'github-pages',
  timestampIso: '2026-12-03T01:30:00.000Z',
  createdAt: '__SERVER_TIMESTAMP__',
  source: 'human',
  stageId: 'act1-1',
  stageCode: '1-1',
  stageName: 'Cloudline Patrol',
  actNumber: 1,
  areaLevel: 1,
  outcome: 'clear',
  durationSec: 42.5,
  combatSec: 38.2,
  waveReached: 3,
  totalWaves: 3,
  kills: 24,
  damageDealt: 2450,
  effectiveDps: 64,
  damageTakenRaw: 18,
  damageTakenHull: 18,
  damageTakenShield: 0,
  hitsTaken: 2,
  evades: 1,
  minHullPct: 82,
  endHullPct: 82,
  waveEvents: [],
  dropsSpawnedTotal: 2,
  dropsCollectedTotal: 2,
  dropsWeapon: 0,
  dropsModule: 2,
  dropsCube: 0,
  dropsRelic: 0,
  maxWeaponDropIlvl: 0,
  maxModuleCubeDropIlvl: 2,
  weaponIlvlViolation: false,
  loadoutSummary: 'Sopwith Rivet (Lv1/3s) · 2mod · 0cube',
  weaponIlvl: 1,
  avgLoadoutIlvl: 1,
  flags: [],
};

export const DIRTY_DOZEN_CASES: DirtyDozenCase[] = [
  {
    id: 1,
    name: 'Shadow Field Injection (Ghost Key)',
    operation: 'create',
    path: '/telemetry_events/evt_1796300000_ab12cd',
    auth: null,
    payload: { ...VALID_BASE_EVENT, isAdmin: true },
    expected: 'PERMISSION_DENIED',
    blockingRule: 'isValidTelemetryEvent -> data.keys().hasOnly(...)',
  },
  {
    id: 2,
    name: 'Path / Payload eventId Mismatch',
    operation: 'create',
    path: '/telemetry_events/evt_different_id',
    auth: null,
    payload: { ...VALID_BASE_EVENT },
    expected: 'PERMISSION_DENIED',
    blockingRule: 'isValidTelemetryEvent -> data.eventId == eventId',
  },
  {
    id: 3,
    name: 'ID Poisoning (Oversized / Invalid Characters)',
    operation: 'create',
    path: `/telemetry_events/${'x'.repeat(200)}`,
    auth: null,
    payload: { ...VALID_BASE_EVENT, eventId: 'x'.repeat(200) },
    expected: 'PERMISSION_DENIED',
    blockingRule: 'isValidId(eventId) -> id.size() <= 64 && regex',
  },
  {
    id: 4,
    name: 'Client Timestamp Forgery',
    operation: 'create',
    path: '/telemetry_events/evt_1796300000_ab12cd',
    auth: null,
    payload: { ...VALID_BASE_EVENT, createdAt: '2020-01-01T00:00:00.000Z' },
    expected: 'PERMISSION_DENIED',
    blockingRule: 'isValidTelemetryEvent -> data.createdAt == request.time',
  },
  {
    id: 5,
    name: 'Oversized String Payload (Denial of Wallet)',
    operation: 'create',
    path: '/telemetry_events/evt_1796300000_ab12cd',
    auth: null,
    payload: { ...VALID_BASE_EVENT, loadoutSummary: 'A'.repeat(500) },
    expected: 'PERMISSION_DENIED',
    blockingRule: 'isValidTelemetryEvent -> data.loadoutSummary.size() <= 180',
  },
  {
    id: 6,
    name: 'Unbounded Array Injection',
    operation: 'create',
    path: '/telemetry_events/evt_1796300000_ab12cd',
    auth: null,
    payload: {
      ...VALID_BASE_EVENT,
      flags: Array.from({ length: 15 }, () => 'LOOT_FLOOD'),
    },
    expected: 'PERMISSION_DENIED',
    blockingRule: 'isValidTelemetryEvent -> data.flags.size() <= 10',
  },
  {
    id: 7,
    name: 'Invalid Enum & Out-of-Range Numeric Poisoning',
    operation: 'create',
    path: '/telemetry_events/evt_1796300000_ab12cd',
    auth: null,
    payload: { ...VALID_BASE_EVENT, outcome: 'godmode', minHullPct: 999 },
    expected: 'PERMISSION_DENIED',
    blockingRule: 'isValidTelemetryEvent -> outcome in [...] && minHullPct <= 100',
  },
  {
    id: 8,
    name: 'Telemetry Record Tampering (Update)',
    operation: 'update',
    path: '/telemetry_events/evt_1796300000_ab12cd',
    auth: { uid: 'admin1', email: 'Whixxy213@gmail.com', email_verified: true },
    payload: { outcome: 'clear' },
    expected: 'PERMISSION_DENIED',
    blockingRule: 'allow update: if false',
  },
  {
    id: 9,
    name: 'Public / Non-Admin Telemetry Scraping',
    operation: 'list',
    path: '/telemetry_events',
    auth: { uid: 'user1', email: 'stranger@example.com', email_verified: true },
    expected: 'PERMISSION_DENIED',
    blockingRule: 'allow get, list: if isAdmin()',
  },
  {
    id: 10,
    name: 'Unverified Admin Email Spoofing',
    operation: 'list',
    path: '/telemetry_events',
    auth: { uid: 'spoof1', email: 'Whixxy213@gmail.com', email_verified: false },
    expected: 'PERMISSION_DENIED',
    blockingRule: 'isAdmin() -> request.auth.token.email_verified == true',
  },
  {
    id: 11,
    name: 'Self-Assigned Admin Privilege Escalation',
    operation: 'create',
    path: '/admins/attacker_uid',
    auth: { uid: 'attacker_uid', email: 'attacker@example.com', email_verified: true },
    payload: { role: 'admin', email: 'attacker@example.com' },
    expected: 'PERMISSION_DENIED',
    blockingRule: '/admins/{adminUid} -> allow create, update, delete: if false',
  },
  {
    id: 12,
    name: 'Unmatched Collection Access',
    operation: 'get',
    path: '/test/connection',
    auth: null,
    expected: 'PERMISSION_DENIED',
    blockingRule: 'Global catch-all match /{document=**} { allow read, write: if false; }',
  },
];

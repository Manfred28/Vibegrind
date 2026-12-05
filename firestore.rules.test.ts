/**
 * Winghound Telemetry — Firestore Rules Security Test Vectors (Phase 0 TDD)
 *
 * Documents and verifies all 12 "Dirty Dozen" adversarial payloads against
 * the compact fixed-shape nested schema and access-control invariants
 * enforced in `firestore.rules`.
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
  gameVersion: '1.9.0',
  balanceVersion: '1.9.0',
  buildId: 'a1b2c3d',
  channel: 'github-pages',
  deviceClass: 'desktop',
  timestampIso: '2026-12-03T01:30:00.000Z',
  createdAt: '__SERVER_TIMESTAMP__',
  stage: {
    id: 'act1-1',
    code: '1-1',
    name: 'Cloudline Patrol',
    actNumber: 1,
    areaLevel: 1,
    outcome: 'clear',
    durationSec: 42.5,
    combatSec: 38.2,
  },
  combat: {
    stats: [3, 3, 24, 2450, 64, 1.05, 11.4, 980, 86],
    defense: [18, 18, 0, 2, 1, 82, 82],
    damageByDepth: [2000, 450, 0, 0],
    damageByCat: [2000, 450, 0],
    topProjectile: 'rivet',
    topDamageSource: 'tabby_scout',
    projBreakdown: ['rivet:2000:120:95', 'arc:450:22:31'],
    srcBreakdown: ['tabby_scout:18'],
  },
  loot: {
    waveEvents: [],
    counts: [2, 2, 0, 2, 0, 0],
    maxWeaponIlvl: 0,
    maxModCubeIlvl: 2,
    weaponIlvlViolation: false,
  },
  loadout: {
    summary: 'Sopwith Rivet (Lv1/3s) [RVT·OH·ARC] · 0cube',
    weaponIlvl: 1,
    avgIlvl: 1,
    flags: [],
    tier: 'B',
    modelDps: 61,
    modelSwarmDps: 118,
  },
};

export const VALID_ENDLESS_DARK_EVENTS: Record<string, unknown>[] = [
  {
    ...VALID_BASE_EVENT,
    eventId: 'evt_1796400001_dark01',
    stage: {
      ...(VALID_BASE_EVENT.stage as Record<string, unknown>),
      id: 'dark-1',
      code: 'D-1',
      name: 'Sable Drift I',
      actNumber: 5,
      areaLevel: 41,
    },
  },
  {
    ...VALID_BASE_EVENT,
    eventId: 'evt_1796400015_dark15',
    stage: {
      ...(VALID_BASE_EVENT.stage as Record<string, unknown>),
      id: 'dark-15',
      code: 'D-15',
      name: 'Hollow Meridian II',
      actNumber: 6,
      areaLevel: 55,
    },
  },
  {
    ...VALID_BASE_EVENT,
    eventId: 'evt_1796400050_dark50',
    stage: {
      ...(VALID_BASE_EVENT.stage as Record<string, unknown>),
      id: 'dark-50',
      code: 'D-50',
      name: 'Crown of the Endless Dark',
      actNumber: 9,
      areaLevel: 90,
    },
  },
];

export const DIRTY_DOZEN_CASES: DirtyDozenCase[] = [
  {
    id: 1,
    name: 'Shadow Field Injection (Ghost Key)',
    operation: 'create',
    path: '/telemetry_events/evt_1796300000_ab12cd',
    auth: null,
    payload: { ...VALID_BASE_EVENT, isAdmin: true },
    expected: 'PERMISSION_DENIED',
    blockingRule: 'isValidTelemetryEvent -> data.size() == 13 && data.keys().hasOnly(...)',
  },
  {
    id: 2,
    name: 'Path / Payload eventId Mismatch',
    operation: 'create',
    path: '/telemetry_events/evt_different_id',
    auth: null,
    payload: { ...VALID_BASE_EVENT },
    expected: 'PERMISSION_DENIED',
    blockingRule: 'isValidTelemetryEvent -> data.eventId == docId',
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
    payload: {
      ...VALID_BASE_EVENT,
      loadout: {
        ...(VALID_BASE_EVENT.loadout as Record<string, unknown>),
        summary: 'A'.repeat(500),
      },
    },
    expected: 'PERMISSION_DENIED',
    blockingRule: 'isValidLoadoutMap -> isStr(lo.summary, 1, 180)',
  },
  {
    id: 6,
    name: 'Unbounded Array Injection',
    operation: 'create',
    path: '/telemetry_events/evt_1796300000_ab12cd',
    auth: null,
    payload: {
      ...VALID_BASE_EVENT,
      loadout: {
        ...(VALID_BASE_EVENT.loadout as Record<string, unknown>),
        flags: Array.from({ length: 15 }, () => 'LOOT_FLOOD'),
      },
    },
    expected: 'PERMISSION_DENIED',
    blockingRule: 'isValidLoadoutMap -> lo.flags.size() <= 10',
  },
  {
    id: 7,
    name: 'Invalid Enum & Nested Shadow Key Injection',
    operation: 'create',
    path: '/telemetry_events/evt_1796300000_ab12cd',
    auth: null,
    payload: {
      ...VALID_BASE_EVENT,
      stage: {
        ...(VALID_BASE_EVENT.stage as Record<string, unknown>),
        outcome: 'godmode',
      },
    },
    expected: 'PERMISSION_DENIED',
    blockingRule: 'isValidStageMap -> s.outcome in [...]',
  },
  {
    id: 8,
    name: 'Telemetry Record Tampering (Update)',
    operation: 'update',
    path: '/telemetry_events/evt_1796300000_ab12cd',
    auth: { uid: 'admin1', email: 'Whixxy213@gmail.com', email_verified: true },
    payload: { deviceClass: 'touch' },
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
    blockingRule: 'allow list: if isBootstrappedAdmin()',
  },
  {
    id: 10,
    name: 'Unverified Admin Email Spoofing',
    operation: 'list',
    path: '/telemetry_events',
    auth: { uid: 'spoof1', email: 'Whixxy213@gmail.com', email_verified: false },
    expected: 'PERMISSION_DENIED',
    blockingRule: 'isBootstrappedAdmin() -> request.auth.token.email_verified == true',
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
  {
    id: 13,
    name: 'Out-of-Range Endless Dark Stage ID (dark-0)',
    operation: 'create',
    path: '/telemetry_events/evt_1796300000_ab12cd',
    auth: null,
    payload: {
      ...VALID_BASE_EVENT,
      stage: {
        ...(VALID_BASE_EVENT.stage as Record<string, unknown>),
        id: 'dark-0',
        code: 'D-0',
      },
    },
    expected: 'PERMISSION_DENIED',
    blockingRule: 'isValidStageMap -> s.id.matches(^(act[0-9]+-[1-4]|dark-([1-9]|[1-4][0-9]|50))$)',
  },
  {
    id: 14,
    name: 'Over-Cap Endless Dark Stage ID (dark-51)',
    operation: 'create',
    path: '/telemetry_events/evt_1796300000_ab12cd',
    auth: null,
    payload: {
      ...VALID_BASE_EVENT,
      stage: {
        ...(VALID_BASE_EVENT.stage as Record<string, unknown>),
        id: 'dark-51',
        code: 'D-51',
      },
    },
    expected: 'PERMISSION_DENIED',
    blockingRule: 'isValidStageMap -> s.id.matches(^(act[0-9]+-[1-4]|dark-([1-9]|[1-4][0-9]|50))$)',
  },
  {
    id: 15,
    name: 'Unbounded projBreakdown Array Injection',
    operation: 'create',
    path: '/telemetry_events/evt_1796300000_ab12cd',
    auth: null,
    payload: {
      ...VALID_BASE_EVENT,
      combat: {
        ...(VALID_BASE_EVENT.combat as Record<string, unknown>),
        projBreakdown: Array.from({ length: 12 }, () => 'rivet:100:10:10'),
      },
    },
    expected: 'PERMISSION_DENIED',
    blockingRule: 'isValidCombatMap -> c.projBreakdown.size() <= 8',
  },
  {
    id: 16,
    name: 'Oversized srcBreakdown Entry (Denial of Wallet)',
    operation: 'create',
    path: '/telemetry_events/evt_1796300000_ab12cd',
    auth: null,
    payload: {
      ...VALID_BASE_EVENT,
      combat: {
        ...(VALID_BASE_EVENT.combat as Record<string, unknown>),
        srcBreakdown: [`${'x'.repeat(120)}:100`],
      },
    },
    expected: 'PERMISSION_DENIED',
    blockingRule: 'isValidCombatMap -> isStr(c.srcBreakdown[0], 3, 56)',
  },
];

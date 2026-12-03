import {
  onAuthStateChanged,
  signInWithPopup,
  signOut,
  User,
} from 'firebase/auth';
import {
  collection,
  doc,
  getDocs,
  limit,
  orderBy,
  query,
  serverTimestamp,
  setDoc,
  where,
} from 'firebase/firestore';
import {
  auth,
  buildFirestoreErrorInfo,
  db,
  googleAuthProvider,
  handleFirestoreError,
  OperationType,
} from './firebase';
import type {
  PlaytestAnomalyFlag,
  PlaytestStageRecord,
  TelemetryDeviceClass,
} from './playtestTypes';
import type { ProjectileArchetype, WaveModifierId } from './types';
import {
  BALANCE_VERSION,
  BUILD_ID,
  detectBuildChannel,
  GAME_VERSION,
  TelemetryChannel,
} from './version';

export const TELEMETRY_COLLECTION = 'telemetry_events';
export const TELEMETRY_ADMIN_EMAIL = 'Whixxy213@gmail.com';
const SESSION_STORAGE_KEY = 'winghound_anon_session_v1';

export interface TelemetryEventDoc {
  eventId: string;
  sessionId: string;
  gameVersion: string;
  balanceVersion: string;
  buildId: string;
  channel: TelemetryChannel;
  deviceClass?: TelemetryDeviceClass;
  timestampIso: string;
  createdAt?: unknown;
  source: 'human';
  stageId: string;
  stageCode: string;
  stageName: string;
  actNumber: number;
  areaLevel: number;
  outcome: 'clear' | 'death' | 'retreat' | 'timeout';
  durationSec: number;
  combatSec: number;
  waveReached: number;
  totalWaves: number;
  kills: number;
  damageDealt: number;
  effectiveDps: number;
  dpsVsModelRatio?: number;
  damageTakenRaw: number;
  damageTakenHull: number;
  damageTakenShield: number;
  hitsTaken: number;
  evades: number;
  minHullPct: number;
  endHullPct: number;
  waveEvents: string[];
  dropsSpawnedTotal: number;
  dropsCollectedTotal: number;
  dropsWeapon: number;
  dropsModule: number;
  dropsCube: number;
  dropsRelic: number;
  maxWeaponDropIlvl: number;
  maxModuleCubeDropIlvl: number;
  weaponIlvlViolation: boolean;
  loadoutSummary: string;
  weaponIlvl: number;
  avgLoadoutIlvl: number;
  buildTier?: string;
  buildDps?: number;
  damageByDepth?: [number, number, number, number];
  damageDirect?: number;
  damageSecondary?: number;
  damageDotZone?: number;
  topProjectile?: string;
  topDamageSource?: string;
  flags: string[];
}

export interface TelemetrySendResult {
  sent: boolean;
  reason?: 'opted_out' | 'offline' | 'error';
  eventId?: string;
}

function generateSafeId(prefix: string): string {
  const bytes = new Uint8Array(8);
  if (typeof crypto !== 'undefined' && typeof crypto.getRandomValues === 'function') {
    crypto.getRandomValues(bytes);
  } else {
    for (let i = 0; i < bytes.length; i += 1) {
      bytes[i] = Math.floor(Math.random() * 256);
    }
  }
  const hex = Array.from(bytes, (b) => b.toString(16).padStart(2, '0')).join('');
  return `${prefix}_${Date.now().toString(36)}_${hex}`.slice(0, 64);
}

/**
 * Returns a random, zero-PII anonymous session ID scoped to the current browser session.
 */
export function getAnonymousSessionId(): string {
  if (typeof window === 'undefined') return generateSafeId('sess');
  try {
    const existing = window.sessionStorage.getItem(SESSION_STORAGE_KEY);
    if (existing && /^[a-zA-Z0-9_-]{8,64}$/.test(existing)) {
      return existing;
    }
    const created = generateSafeId('sess');
    window.sessionStorage.setItem(SESSION_STORAGE_KEY, created);
    return created;
  } catch {
    return generateSafeId('sess');
  }
}

function clampInt(val: unknown, min: number, max: number): number {
  const n = typeof val === 'number' && Number.isFinite(val) ? Math.round(val) : min;
  return Math.max(min, Math.min(max, n));
}

function clampNum(val: unknown, min: number, max: number, decimals = 2): number {
  const n = typeof val === 'number' && Number.isFinite(val) ? val : min;
  const clamped = Math.max(min, Math.min(max, n));
  return Number(clamped.toFixed(decimals));
}

function clampStr(val: unknown, maxLen: number, fallback: string): string {
  const raw = typeof val === 'string' ? val.trim() : '';
  const cleaned = raw.length > 0 ? raw : fallback;
  return cleaned.slice(0, maxLen);
}

function pickTopKey(map: Record<string, number> | undefined, maxLen: number): string | undefined {
  if (!map) return undefined;
  let bestKey: string | undefined;
  let bestVal = 0;
  for (const [key, val] of Object.entries(map)) {
    if (typeof val === 'number' && val > bestVal) {
      bestVal = val;
      bestKey = key;
    }
  }
  return bestKey ? bestKey.slice(0, maxLen) : undefined;
}

function detectDeviceClass(): TelemetryDeviceClass {
  if (typeof window === 'undefined') return 'desktop';
  const coarse =
    typeof window.matchMedia === 'function' &&
    window.matchMedia('(pointer: coarse)').matches;
  const hasTouch =
    coarse ||
    'ontouchstart' in window ||
    (typeof navigator !== 'undefined' && navigator.maxTouchPoints > 0);
  return hasTouch ? 'touch' : 'desktop';
}

/**
 * Sanitizes and clamps a PlaytestStageRecord strictly to the volumetric and structural
 * schema declared in `firebase-blueprint.json` and enforced by `firestore.rules`.
 */
export function buildTelemetryPayload(
  record: PlaytestStageRecord,
  eventId: string,
  sessionId: string
): TelemetryEventDoc {
  const gameVersion = clampStr(record.gameVersion ?? GAME_VERSION, 32, GAME_VERSION);
  const balanceVersion = clampStr(
    record.balanceVersion ?? BALANCE_VERSION,
    32,
    BALANCE_VERSION
  );
  const buildId = clampStr(record.buildId ?? BUILD_ID, 40, BUILD_ID).replace(
    /[^a-zA-Z0-9_.-]/g,
    ''
  ) || 'dev';
  const channel: TelemetryChannel = record.channel ?? detectBuildChannel();
  const deviceClass: TelemetryDeviceClass =
    record.deviceClass === 'touch' || record.deviceClass === 'desktop'
      ? record.deviceClass
      : detectDeviceClass();
  const stageId = /^act\d+-[1-4]$/.test(record.stageId) ? record.stageId : 'act1-1';

  const waveEvents = (Array.isArray(record.waveEvents) ? record.waveEvents : [])
    .slice(0, 4)
    .map((e) => clampStr(e, 32, 'event'));
  const flags = (Array.isArray(record.flags) ? record.flags : [])
    .slice(0, 10)
    .map((f) => clampStr(f, 32, 'FLAG'));

  const payload: TelemetryEventDoc = {
    eventId,
    sessionId,
    gameVersion,
    balanceVersion,
    buildId,
    channel,
    deviceClass,
    timestampIso: clampStr(record.timestampIso, 40, new Date().toISOString()),
    createdAt: serverTimestamp(),
    source: 'human',
    stageId,
    stageCode: clampStr(record.stageCode, 12, '1-1'),
    stageName: clampStr(record.stageName, 64, 'Stage'),
    actNumber: clampInt(record.actNumber, 1, 99),
    areaLevel: clampInt(record.areaLevel, 1, 999),
    outcome:
      record.outcome === 'clear' ||
      record.outcome === 'death' ||
      record.outcome === 'retreat' ||
      record.outcome === 'timeout'
        ? record.outcome
        : 'retreat',
    durationSec: clampNum(record.durationSec, 0, 7200, 1),
    combatSec: clampNum(record.combatSec ?? record.durationSec, 0, 7200, 1),
    waveReached: clampInt(record.waveReached, 0, 50),
    totalWaves: clampInt(record.totalWaves, 1, 50),
    kills: clampInt(record.kills, 0, 100000),
    damageDealt: clampNum(record.damageDealt ?? 0, 0, 1000000000, 0),
    effectiveDps: clampNum(record.effectiveDps ?? 0, 0, 100000000, 0),
    damageTakenRaw: clampNum(record.damageTakenRaw ?? 0, 0, 100000000, 0),
    damageTakenHull: clampNum(record.damageTakenHull ?? 0, 0, 100000000, 0),
    damageTakenShield: clampNum(record.damageTakenShield ?? 0, 0, 100000000, 0),
    hitsTaken: clampInt(record.hitsTaken, 0, 100000),
    evades: clampInt(record.evades, 0, 100000),
    minHullPct: clampNum(record.minHullPct, 0, 100, 1),
    endHullPct: clampNum(record.endHullPct, 0, 100, 1),
    waveEvents,
    dropsSpawnedTotal: clampInt(record.dropsSpawnedTotal, 0, 200),
    dropsCollectedTotal: clampInt(record.dropsCollectedTotal, 0, 200),
    dropsWeapon: clampInt(record.dropsByKind?.weapon ?? 0, 0, 200),
    dropsModule: clampInt(record.dropsByKind?.module ?? 0, 0, 200),
    dropsCube: clampInt(record.dropsByKind?.cube ?? 0, 0, 200),
    dropsRelic: clampInt(record.dropsByKind?.relic ?? 0, 0, 200),
    maxWeaponDropIlvl: clampInt(record.maxWeaponDropIlvl, 0, 999),
    maxModuleCubeDropIlvl: clampInt(record.maxModuleCubeDropIlvl, 0, 999),
    weaponIlvlViolation: Boolean(record.weaponIlvlViolation),
    loadoutSummary: clampStr(record.loadoutSummary, 180, 'Loadout'),
    weaponIlvl: clampInt(record.weaponIlvl, 1, 999),
    avgLoadoutIlvl: clampNum(record.avgLoadoutIlvl, 0, 999, 2),
    flags,
  };

  if (
    typeof record.dpsVsModelRatio === 'number' &&
    Number.isFinite(record.dpsVsModelRatio)
  ) {
    payload.dpsVsModelRatio = clampNum(record.dpsVsModelRatio, 0, 1000, 2);
  }
  if (record.buildTier && record.buildTier.trim().length > 0) {
    payload.buildTier = clampStr(record.buildTier, 16, 'B');
  }
  if (typeof record.buildDps === 'number' && Number.isFinite(record.buildDps)) {
    payload.buildDps = clampNum(record.buildDps, 0, 100000000, 0);
  }
  if (Array.isArray(record.damageByDepth) && record.damageByDepth.length === 4) {
    payload.damageByDepth = [
      clampNum(record.damageByDepth[0], 0, 1000000000, 0),
      clampNum(record.damageByDepth[1], 0, 1000000000, 0),
      clampNum(record.damageByDepth[2], 0, 1000000000, 0),
      clampNum(record.damageByDepth[3], 0, 1000000000, 0),
    ];
  }
  if (record.damageByCategory) {
    payload.damageDirect = clampNum(record.damageByCategory.direct, 0, 1000000000, 0);
    payload.damageSecondary = clampNum(
      record.damageByCategory.secondary,
      0,
      1000000000,
      0
    );
    payload.damageDotZone = clampNum(record.damageByCategory.dotZone, 0, 1000000000, 0);
  }

  const topProj = pickTopKey(
    record.damageByProjectile as Record<string, number> | undefined,
    24
  );
  if (topProj) payload.topProjectile = topProj;

  const topSrc = pickTopKey(record.damageTakenBySource, 48);
  if (topSrc) payload.topDamageSource = topSrc;

  return payload;
}

function getOptionalWebhookEndpoint(): string | null {
  try {
    const raw = (import.meta as { env?: Record<string, string | undefined> }).env
      ?.VITE_TELEMETRY_ENDPOINT;
    if (typeof raw === 'string' && /^https?:\/\//i.test(raw.trim())) {
      return raw.trim();
    }
  } catch {
    // Ignore
  }
  return null;
}

/**
 * Fire-and-forget stage telemetry dispatch.
 * Never throws or blocks gameplay; silently degrades when offline or opted out.
 */
export async function sendStageTelemetry(
  record: PlaytestStageRecord,
  enabled: boolean
): Promise<TelemetrySendResult> {
  if (!enabled) return { sent: false, reason: 'opted_out' };
  if (typeof navigator !== 'undefined' && navigator.onLine === false) {
    return { sent: false, reason: 'offline' };
  }

  const eventId = generateSafeId('evt');
  const sessionId = record.sessionId ?? getAnonymousSessionId();
  const payload = buildTelemetryPayload(record, eventId, sessionId);

  // Optional external webhook mirror via keepalive fetch (e.g. Cloudflare Worker)
  const webhookUrl = getOptionalWebhookEndpoint();
  if (webhookUrl && typeof fetch === 'function') {
    const { createdAt: _ignored, ...jsonSafe } = payload;
    void fetch(webhookUrl, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(jsonSafe),
      keepalive: true,
    }).catch(() => {
      // Silent fallback
    });
  }

  const docPath = `${TELEMETRY_COLLECTION}/${eventId}`;
  try {
    await setDoc(doc(db, TELEMETRY_COLLECTION, eventId), payload);
    return { sent: true, eventId };
  } catch (error) {
    // Log structured Firestore diagnostic info silently without crashing gameplay
    const errInfo = buildFirestoreErrorInfo(error, OperationType.CREATE, docPath);
    console.warn('Telemetry upload skipped:', JSON.stringify(errInfo));
    return { sent: false, reason: 'error' };
  }
}

// ==================== ADMIN LIVE TELEMETRY ACCESS ====================

export function isTelemetryAdminUser(user: User | null): boolean {
  if (!user || !user.emailVerified || !user.email) return false;
  return user.email.toLowerCase() === TELEMETRY_ADMIN_EMAIL.toLowerCase();
}

export function subscribeTelemetryAuth(
  callback: (user: User | null) => void
): () => void {
  return onAuthStateChanged(auth, callback);
}

export async function signInTelemetryAdmin(): Promise<User> {
  const cred = await signInWithPopup(auth, googleAuthProvider);
  return cred.user;
}

export async function signOutTelemetryAdmin(): Promise<void> {
  await signOut(auth);
}

export async function fetchLiveTelemetryEvents(options?: {
  balanceVersion?: string;
  maxEvents?: number;
}): Promise<TelemetryEventDoc[]> {
  const maxEvents = Math.max(10, Math.min(500, options?.maxEvents ?? 250));
  const colRef = collection(db, TELEMETRY_COLLECTION);

  try {
    const q =
      options?.balanceVersion && options.balanceVersion !== 'all'
        ? query(
            colRef,
            where('balanceVersion', '==', options.balanceVersion),
            limit(maxEvents)
          )
        : query(colRef, orderBy('createdAt', 'desc'), limit(maxEvents));

    const snap = await getDocs(q);
    const docs = snap.docs.map((d) => d.data() as TelemetryEventDoc);
    // Keep newest-first ordering even when filtering without a composite index
    docs.sort((a, b) => (b.timestampIso || '').localeCompare(a.timestampIso || ''));
    return docs;
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, TELEMETRY_COLLECTION);
  }
}

export function convertTelemetryDocsToPlaytestRecords(
  docs: TelemetryEventDoc[]
): PlaytestStageRecord[] {
  return docs.map((d) => {
    const damageByProjectile: Partial<Record<ProjectileArchetype, number>> | undefined =
      d.topProjectile
        ? ({ [d.topProjectile as ProjectileArchetype]: d.damageDealt } as Partial<
            Record<ProjectileArchetype, number>
          >)
        : undefined;
    const damageTakenBySource: Record<string, number> | undefined = d.topDamageSource
      ? { [d.topDamageSource]: d.damageTakenRaw }
      : undefined;

    return {
      timestampIso: d.timestampIso,
      source: 'human',
      gameVersion: d.gameVersion,
      balanceVersion: d.balanceVersion,
      buildId: d.buildId,
      sessionId: d.sessionId,
      channel: d.channel,
      deviceClass: d.deviceClass,
      stageId: d.stageId,
      stageCode: d.stageCode,
      stageName: d.stageName,
      actNumber: d.actNumber,
      areaLevel: d.areaLevel,
      outcome: d.outcome,
      durationSec: d.durationSec,
      combatSec: d.combatSec,
      waveReached: d.waveReached,
      totalWaves: d.totalWaves,
      kills: d.kills,
      damageDealt: d.damageDealt,
      effectiveDps: d.effectiveDps,
      dpsVsModelRatio: d.dpsVsModelRatio,
      damageByProjectile,
      damageByDepth: d.damageByDepth,
      damageByCategory:
        d.damageDirect !== undefined
          ? {
              direct: d.damageDirect ?? 0,
              secondary: d.damageSecondary ?? 0,
              dotZone: d.damageDotZone ?? 0,
            }
          : undefined,
      damageTakenRaw: d.damageTakenRaw,
      damageTakenHull: d.damageTakenHull,
      damageTakenShield: d.damageTakenShield,
      damageTakenBySource,
      hitsTaken: d.hitsTaken,
      evades: d.evades,
      minHullPct: d.minHullPct,
      endHullPct: d.endHullPct,
      waveEvents: (d.waveEvents ?? []) as WaveModifierId[],
      dropsSpawnedTotal: d.dropsSpawnedTotal,
      dropsCollectedTotal: d.dropsCollectedTotal,
      dropsByKind: {
        weapon: d.dropsWeapon ?? 0,
        module: d.dropsModule ?? 0,
        cube: d.dropsCube ?? 0,
        relic: d.dropsRelic ?? 0,
      },
      maxWeaponDropIlvl: d.maxWeaponDropIlvl,
      maxModuleCubeDropIlvl: d.maxModuleCubeDropIlvl,
      weaponIlvlViolation: Boolean(d.weaponIlvlViolation),
      loadoutSummary: d.loadoutSummary,
      weaponIlvl: d.weaponIlvl,
      avgLoadoutIlvl: d.avgLoadoutIlvl,
      buildTier: d.buildTier,
      buildDps: d.buildDps,
      flags: (d.flags ?? []) as PlaytestAnomalyFlag[],
    };
  });
}

import {
  onAuthStateChanged,
  signInWithPopup,
  signOut,
  User,
} from 'firebase/auth';
import {
  collection,
  doc,
  documentId,
  getDocs,
  limit,
  orderBy,
  query,
  serverTimestamp,
  setDoc,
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
  isTelemetryVersionEligible,
  MIN_VALID_TELEMETRY_VERSION,
  TelemetryChannel,
} from './version';

export const TELEMETRY_COLLECTION = 'telemetry_events';
export const TELEMETRY_ADMIN_EMAIL = 'Whixxy213@gmail.com';
const SESSION_STORAGE_KEY = 'winghound_anon_session_v1';

export interface TelemetryStageMap {
  id: string;
  code: string;
  name: string;
  actNumber: number;
  areaLevel: number;
  outcome: 'clear' | 'death' | 'retreat' | 'timeout';
  durationSec: number;
  combatSec: number;
}

export interface TelemetryCombatMap {
  /**
   * [waveReached, totalWaves, kills, damageDealt, effectiveDps, dpsVsModelRatio,
   *  bossCombatSec, bossDamageDealt, bossEffectiveDps]
   * Legacy docs may contain only the first 6 entries.
   */
  stats: number[];
  /** [damageTakenRaw, damageTakenHull, damageTakenShield, hitsTaken, evades, minHullPct, endHullPct] */
  defense: [number, number, number, number, number, number, number];
  /** [depth0, depth1, depth2, depth3] */
  damageByDepth: [number, number, number, number];
  /** [direct, secondary, dotZone] */
  damageByCat: [number, number, number];
  topProjectile: string;
  topDamageSource: string;
  /** Up to 8 active projectiles formatted as "arch:dmg:shots:hits" sorted by damage desc. */
  projBreakdown?: string[];
  /** Up to 8 incoming damage sources formatted as "source:dmg" sorted by damage desc. */
  srcBreakdown?: string[];
}

export interface TelemetryLootMap {
  waveEvents: string[];
  /** [spawned, collected, weapon, module, cube, relic] */
  counts: [number, number, number, number, number, number];
  maxWeaponIlvl: number;
  maxModCubeIlvl: number;
  weaponIlvlViolation: boolean;
}

export interface TelemetryLoadoutMap {
  summary: string;
  weaponIlvl: number;
  avgIlvl: number;
  flags: string[];
  tier: string;
  modelDps: number;
  modelSwarmDps?: number;
}

export interface TelemetryEventDoc {
  eventId: string;
  sessionId: string;
  gameVersion: string;
  balanceVersion: string;
  buildId: string;
  channel: TelemetryChannel;
  deviceClass: TelemetryDeviceClass;
  timestampIso: string;
  createdAt?: unknown;
  stage: TelemetryStageMap;
  combat: TelemetryCombatMap;
  loot: TelemetryLootMap;
  loadout: TelemetryLoadoutMap;
}

export interface TelemetrySendResult {
  sent: boolean;
  reason?: 'opted_out' | 'offline' | 'error';
  eventId?: string;
  errorMessage?: string;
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

function clampOptionalStr(val: unknown, maxLen: number): string {
  const raw = typeof val === 'string' ? val.trim() : '';
  return raw.slice(0, maxLen);
}

function pickTopKey(map: Record<string, number> | undefined, maxLen: number): string {
  if (!map) return '';
  let bestKey = '';
  let bestVal = 0;
  for (const [key, val] of Object.entries(map)) {
    if (typeof val === 'number' && val > bestVal) {
      bestVal = val;
      bestKey = key;
    }
  }
  return bestKey.slice(0, maxLen);
}

function encodeProjBreakdown(
  dmgMap: Partial<Record<ProjectileArchetype, number>> | undefined,
  shotsMap: Partial<Record<ProjectileArchetype, number>> | undefined,
  hitsMap: Partial<Record<ProjectileArchetype, number>> | undefined
): string[] {
  const keys = new Set<string>([
    ...Object.keys(dmgMap ?? {}),
    ...Object.keys(shotsMap ?? {}),
    ...Object.keys(hitsMap ?? {}),
  ]);
  const rows: Array<{ key: string; dmg: number; shots: number; hits: number }> = [];
  for (const rawKey of keys) {
    const key = rawKey.replace(/[^a-zA-Z0-9_-]/g, '').slice(0, 16);
    if (!key) continue;
    const dmg = clampInt(dmgMap?.[rawKey as ProjectileArchetype] ?? 0, 0, 1000000000);
    const shots = clampInt(shotsMap?.[rawKey as ProjectileArchetype] ?? 0, 0, 10000000);
    const hits = clampInt(hitsMap?.[rawKey as ProjectileArchetype] ?? 0, 0, 10000000);
    if (dmg > 0 || shots > 0 || hits > 0) {
      rows.push({ key, dmg, shots, hits });
    }
  }
  rows.sort((a, b) => b.dmg - a.dmg || b.shots - a.shots);
  return rows.slice(0, 8).map((r) => `${r.key}:${r.dmg}:${r.shots}:${r.hits}`.slice(0, 40));
}

function encodeSrcBreakdown(map: Record<string, number> | undefined): string[] {
  if (!map) return [];
  const rows: Array<{ key: string; dmg: number }> = [];
  for (const [rawKey, val] of Object.entries(map)) {
    const key = rawKey.replace(/[^a-zA-Z0-9_.-]/g, '').slice(0, 40);
    const dmg = clampInt(val, 0, 100000000);
    if (key && dmg > 0) {
      rows.push({ key, dmg });
    }
  }
  rows.sort((a, b) => b.dmg - a.dmg);
  return rows.slice(0, 8).map((r) => `${r.key}:${r.dmg}`.slice(0, 56));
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
 * Sanitizes and clamps a PlaytestStageRecord strictly to the fixed-shape nested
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
  const buildId =
    clampStr(record.buildId ?? BUILD_ID, 40, BUILD_ID).replace(/[^a-zA-Z0-9_.-]/g, '') ||
    'dev';
  const channel: TelemetryChannel = record.channel ?? detectBuildChannel();
  const deviceClass: TelemetryDeviceClass =
    record.deviceClass === 'touch' || record.deviceClass === 'desktop'
      ? record.deviceClass
      : detectDeviceClass();
  const stageId = /^(act\d+-[1-4]|dark-([1-9]|[1-4]\d|50))$/.test(record.stageId)
    ? record.stageId
    : 'act1-1';
  const outcome: TelemetryStageMap['outcome'] =
    record.outcome === 'clear' ||
    record.outcome === 'death' ||
    record.outcome === 'retreat' ||
    record.outcome === 'timeout'
      ? record.outcome
      : 'retreat';

  const waveEvents = (Array.isArray(record.waveEvents) ? record.waveEvents : [])
    .slice(0, 4)
    .map((e) => clampStr(e, 32, 'event'));
  const flags = (Array.isArray(record.flags) ? record.flags : [])
    .slice(0, 10)
    .map((f) => clampStr(f, 32, 'FLAG'));

  const depthRaw =
    Array.isArray(record.damageByDepth) && record.damageByDepth.length === 4
      ? record.damageByDepth
      : [0, 0, 0, 0];

  const damageByDepth: [number, number, number, number] = [
    clampNum(depthRaw[0], 0, 1000000000, 0),
    clampNum(depthRaw[1], 0, 1000000000, 0),
    clampNum(depthRaw[2], 0, 1000000000, 0),
    clampNum(depthRaw[3], 0, 1000000000, 0),
  ];

  const damageByCat: [number, number, number] = [
    clampNum(record.damageByCategory?.direct ?? 0, 0, 1000000000, 0),
    clampNum(record.damageByCategory?.secondary ?? 0, 0, 1000000000, 0),
    clampNum(record.damageByCategory?.dotZone ?? 0, 0, 1000000000, 0),
  ];

  return {
    eventId,
    sessionId,
    gameVersion,
    balanceVersion,
    buildId,
    channel,
    deviceClass,
    timestampIso: clampStr(record.timestampIso, 40, new Date().toISOString()),
    createdAt: serverTimestamp(),
    stage: {
      id: stageId,
      code: clampStr(record.stageCode, 12, '1-1'),
      name: clampStr(record.stageName, 64, 'Stage'),
      actNumber: clampInt(record.actNumber, 1, 99),
      areaLevel: clampInt(record.areaLevel, 1, 999),
      outcome,
      durationSec: clampNum(record.durationSec, 0, 7200, 1),
      combatSec: clampNum(record.combatSec ?? record.durationSec, 0, 7200, 1),
    },
    combat: {
      stats: [
        clampInt(record.waveReached, 0, 50),
        clampInt(record.totalWaves, 1, 50),
        clampInt(record.kills, 0, 100000),
        clampNum(record.damageDealt ?? 0, 0, 1000000000, 0),
        clampNum(record.effectiveDps ?? 0, 0, 100000000, 0),
        clampNum(record.dpsVsModelRatio ?? 0, 0, 1000, 2),
        clampNum(record.bossCombatSec ?? 0, 0, 7200, 1),
        clampNum(record.bossDamageDealt ?? 0, 0, 1000000000, 0),
        clampNum(record.bossEffectiveDps ?? 0, 0, 100000000, 0),
      ],
      defense: [
        clampNum(record.damageTakenRaw ?? 0, 0, 100000000, 0),
        clampNum(record.damageTakenHull ?? 0, 0, 100000000, 0),
        clampNum(record.damageTakenShield ?? 0, 0, 100000000, 0),
        clampInt(record.hitsTaken, 0, 100000),
        clampInt(record.evades, 0, 100000),
        clampNum(record.minHullPct, 0, 100, 1),
        clampNum(record.endHullPct, 0, 100, 1),
      ],
      damageByDepth,
      damageByCat,
      topProjectile: pickTopKey(
        record.damageByProjectile as Record<string, number> | undefined,
        24
      ),
      topDamageSource: pickTopKey(record.damageTakenBySource, 48),
      projBreakdown: encodeProjBreakdown(
        record.damageByProjectile,
        record.shotsByProjectile,
        record.hitsByProjectile
      ),
      srcBreakdown: encodeSrcBreakdown(record.damageTakenBySource),
    },
    loot: {
      waveEvents,
      counts: [
        clampInt(record.dropsSpawnedTotal, 0, 200),
        clampInt(record.dropsCollectedTotal, 0, 200),
        clampInt(record.dropsByKind?.weapon ?? 0, 0, 200),
        clampInt(record.dropsByKind?.module ?? 0, 0, 200),
        clampInt(record.dropsByKind?.cube ?? 0, 0, 200),
        clampInt(record.dropsByKind?.relic ?? 0, 0, 200),
      ],
      maxWeaponIlvl: clampInt(record.maxWeaponDropIlvl, 0, 999),
      maxModCubeIlvl: clampInt(record.maxModuleCubeDropIlvl, 0, 999),
      weaponIlvlViolation: Boolean(record.weaponIlvlViolation),
    },
    loadout: {
      summary: clampStr(record.loadoutSummary, 180, 'Loadout'),
      weaponIlvl: clampInt(record.weaponIlvl, 1, 999),
      avgIlvl: clampNum(record.avgLoadoutIlvl, 0, 999, 2),
      flags,
      tier: clampOptionalStr(record.buildTier, 16),
      modelDps: clampNum(record.buildDps ?? 0, 0, 100000000, 0),
      modelSwarmDps: clampNum(record.buildSwarmDps ?? 0, 0, 100000000, 0),
    },
  };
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
    return { sent: false, reason: 'error', errorMessage: errInfo.error };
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

function isValidStoredTelemetryDoc(
  raw: unknown,
  minBalanceVersion: string
): raw is TelemetryEventDoc {
  if (!raw || typeof raw !== 'object') return false;
  const d = raw as Partial<TelemetryEventDoc>;
  return (
    isTelemetryVersionEligible(d.balanceVersion, minBalanceVersion) &&
    Boolean(d.stage && typeof d.stage.id === 'string' && typeof d.stage.outcome === 'string') &&
    Boolean(d.combat && Array.isArray(d.combat.stats) && Array.isArray(d.combat.defense)) &&
    Boolean(d.loot && Array.isArray(d.loot.counts)) &&
    Boolean(d.loadout && typeof d.loadout.summary === 'string')
  );
}

export interface LiveTelemetryFetchResult {
  events: TelemetryEventDoc[];
  disregardedLegacyCount: number;
  minBalanceVersion: string;
}

export async function fetchLiveTelemetryEvents(options?: {
  balanceVersion?: string;
  minBalanceVersion?: string;
  maxEvents?: number;
}): Promise<LiveTelemetryFetchResult> {
  const maxEvents = Math.max(10, Math.min(1000, options?.maxEvents ?? 500));
  const minBalanceVersion = options?.minBalanceVersion ?? MIN_VALID_TELEMETRY_VERSION;
  const colRef = collection(db, TELEMETRY_COLLECTION);

  try {
    // Document IDs are `evt_${Date.now().toString(36)}_${hex}` (fixed 8-char base-36 epoch prefix
    // through 2059), so ordering by primary key `__name__ DESC` fetches the newest runs first
    // using Firestore's built-in primary key index without needing any custom indexes.
    let snap;
    try {
      const q = query(colRef, orderBy(documentId(), 'desc'), limit(maxEvents));
      snap = await getDocs(q);
    } catch {
      const fallbackQ = query(colRef, limit(maxEvents));
      snap = await getDocs(fallbackQ);
    }
    let disregardedLegacyCount = 0;
    let docs: TelemetryEventDoc[] = [];
    for (const snapDoc of snap.docs) {
      const raw = snapDoc.data();
      const rawBal = (raw as Partial<TelemetryEventDoc>)?.balanceVersion;
      if (isValidStoredTelemetryDoc(raw, minBalanceVersion)) {
        docs.push(raw);
      } else if (typeof rawBal === 'string' && !rawBal.endsWith('-diag')) {
        disregardedLegacyCount += 1;
      }
    }
    docs.sort((a, b) => (b.timestampIso || '').localeCompare(a.timestampIso || ''));
    if (options?.balanceVersion && options.balanceVersion !== 'all') {
      docs = docs.filter((d) => d.balanceVersion === options.balanceVersion);
    }
    return {
      events: docs,
      disregardedLegacyCount,
      minBalanceVersion,
    };
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, TELEMETRY_COLLECTION);
  }
}

export function convertTelemetryDocsToPlaytestRecords(
  docs: TelemetryEventDoc[]
): PlaytestStageRecord[] {
  return docs.map((d) => {
    const [
      waveReached,
      totalWaves,
      kills,
      damageDealt,
      effectiveDps,
      dpsVsModelRatio,
      rawBossCombatSec,
      rawBossDamageDealt,
      rawBossEffectiveDps,
    ] = d.combat.stats;
    const [
      damageTakenRaw,
      damageTakenHull,
      damageTakenShield,
      hitsTaken,
      evades,
      minHullPct,
      endHullPct,
    ] = d.combat.defense;
    const [
      dropsSpawnedTotal,
      dropsCollectedTotal,
      dropsWeapon,
      dropsModule,
      dropsCube,
      dropsRelic,
    ] = d.loot.counts;
    const [direct, secondary, dotZone] = d.combat.damageByCat;

    let damageByProjectile: Partial<Record<ProjectileArchetype, number>> | undefined;
    let shotsByProjectile: Partial<Record<ProjectileArchetype, number>> | undefined;
    let hitsByProjectile: Partial<Record<ProjectileArchetype, number>> | undefined;

    if (Array.isArray(d.combat.projBreakdown) && d.combat.projBreakdown.length > 0) {
      const dmgAcc: Partial<Record<ProjectileArchetype, number>> = {};
      const shotsAcc: Partial<Record<ProjectileArchetype, number>> = {};
      const hitsAcc: Partial<Record<ProjectileArchetype, number>> = {};
      for (const entry of d.combat.projBreakdown) {
        if (typeof entry !== 'string') continue;
        const [arch, dmgStr, shotsStr, hitsStr] = entry.split(':');
        if (!arch) continue;
        const dmg = Number(dmgStr);
        const shots = Number(shotsStr);
        const hits = Number(hitsStr);
        const key = arch as ProjectileArchetype;
        if (Number.isFinite(dmg) && dmg > 0) dmgAcc[key] = dmg;
        if (Number.isFinite(shots) && shots > 0) shotsAcc[key] = shots;
        if (Number.isFinite(hits) && hits > 0) hitsAcc[key] = hits;
      }
      if (Object.keys(dmgAcc).length > 0) damageByProjectile = dmgAcc;
      if (Object.keys(shotsAcc).length > 0) shotsByProjectile = shotsAcc;
      if (Object.keys(hitsAcc).length > 0) hitsByProjectile = hitsAcc;
    } else if (d.combat.topProjectile) {
      damageByProjectile = {
        [d.combat.topProjectile as ProjectileArchetype]: damageDealt,
      } as Partial<Record<ProjectileArchetype, number>>;
    }

    let damageTakenBySource: Record<string, number> | undefined;
    if (Array.isArray(d.combat.srcBreakdown) && d.combat.srcBreakdown.length > 0) {
      const srcAcc: Record<string, number> = {};
      for (const entry of d.combat.srcBreakdown) {
        if (typeof entry !== 'string') continue;
        const sepIdx = entry.lastIndexOf(':');
        if (sepIdx <= 0) continue;
        const src = entry.slice(0, sepIdx);
        const dmg = Number(entry.slice(sepIdx + 1));
        if (src && Number.isFinite(dmg) && dmg > 0) {
          srcAcc[src] = dmg;
        }
      }
      if (Object.keys(srcAcc).length > 0) damageTakenBySource = srcAcc;
    } else if (d.combat.topDamageSource) {
      damageTakenBySource = { [d.combat.topDamageSource]: damageTakenRaw };
    }

    const bossCombatSec =
      typeof rawBossCombatSec === 'number' && rawBossCombatSec > 0
        ? rawBossCombatSec
        : undefined;
    const bossDamageDealt =
      typeof rawBossDamageDealt === 'number' && rawBossDamageDealt > 0
        ? rawBossDamageDealt
        : undefined;
    const bossEffectiveDps =
      typeof rawBossEffectiveDps === 'number' && rawBossEffectiveDps > 0
        ? rawBossEffectiveDps
        : undefined;
    const bossDpsVsModelRatio =
      bossEffectiveDps !== undefined &&
      bossCombatSec !== undefined &&
      bossCombatSec >= 2 &&
      d.loadout.modelDps > 0
        ? Number((bossEffectiveDps / d.loadout.modelDps).toFixed(2))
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
      stageId: d.stage.id,
      stageCode: d.stage.code,
      stageName: d.stage.name,
      actNumber: d.stage.actNumber,
      areaLevel: d.stage.areaLevel,
      outcome: d.stage.outcome,
      durationSec: d.stage.durationSec,
      combatSec: d.stage.combatSec,
      waveReached,
      totalWaves,
      kills,
      damageDealt,
      effectiveDps,
      dpsVsModelRatio: dpsVsModelRatio > 0 ? dpsVsModelRatio : undefined,
      bossCombatSec,
      bossDamageDealt,
      bossEffectiveDps,
      bossDpsVsModelRatio,
      damageByProjectile,
      shotsByProjectile,
      hitsByProjectile,
      damageByDepth: d.combat.damageByDepth,
      damageByCategory:
        direct + secondary + dotZone > 0
          ? { direct, secondary, dotZone }
          : undefined,
      damageTakenRaw,
      damageTakenHull,
      damageTakenShield,
      damageTakenBySource,
      hitsTaken,
      evades,
      minHullPct,
      endHullPct,
      waveEvents: (d.loot.waveEvents ?? []) as WaveModifierId[],
      dropsSpawnedTotal,
      dropsCollectedTotal,
      dropsByKind: {
        weapon: dropsWeapon ?? 0,
        module: dropsModule ?? 0,
        cube: dropsCube ?? 0,
        relic: dropsRelic ?? 0,
      },
      maxWeaponDropIlvl: d.loot.maxWeaponIlvl,
      maxModuleCubeDropIlvl: d.loot.maxModCubeIlvl,
      weaponIlvlViolation: (() => {
        const rawFlags = (d.loadout.flags ?? []) as PlaytestAnomalyFlag[];
        const isBounty = rawFlags.includes('BOUNTY');
        const legalCap =
          d.stage.actNumber >= 5 || d.stage.areaLevel >= 41
            ? Math.min(90, d.stage.areaLevel + 2)
            : d.stage.areaLevel;
        return !isBounty && d.loot.maxWeaponIlvl > legalCap;
      })(),
      loadoutSummary: d.loadout.summary,
      weaponIlvl: d.loadout.weaponIlvl,
      avgLoadoutIlvl: d.loadout.avgIlvl,
      buildTier: d.loadout.tier || undefined,
      buildDps: d.loadout.modelDps > 0 ? d.loadout.modelDps : undefined,
      buildSwarmDps:
        typeof d.loadout.modelSwarmDps === 'number' && d.loadout.modelSwarmDps > 0
          ? d.loadout.modelSwarmDps
          : undefined,
      flags: (() => {
        const rawFlags = (d.loadout.flags ?? []) as PlaytestAnomalyFlag[];
        const isBounty = rawFlags.includes('BOUNTY');
        const legalCap =
          d.stage.actNumber >= 5 || d.stage.areaLevel >= 41
            ? Math.min(90, d.stage.areaLevel + 2)
            : d.stage.areaLevel;
        return rawFlags.filter(
          (f) => !(f === 'WEAPON_ILVL_VIOLATION' && (isBounty || d.loot.maxWeaponIlvl <= legalCap))
        );
      })(),
    };
  });
}

// ==================== WARRANT BOARD EVENTS (BOUNTY_FORGE_WORKSHOP.md §4.8) ====================

export type WarrantTelemetryEvent =
  | 'writ_granted'
  | 'writ_unsealed'
  | 'contract_accepted'
  | 'contract_burned'
  | 'contract_result'
  | 'rank_up'
  /** Phase 5: an authored Case File step cleared (file, step, fileCompleted, note). */
  | 'case_step_cleared';

export interface WarrantTelemetryRecord {
  kind: 'warrant_event';
  event: WarrantTelemetryEvent;
  props: Record<string, unknown>;
  gameVersion: string;
  balanceVersion: string;
  sessionId: string;
  timestampIso: string;
}

const WARRANT_EVENT_BUFFER_CAP = 200;
const warrantEventBuffer: WarrantTelemetryRecord[] = [];
let warrantTelemetryEnabled = false;

/** Mirrors the player's `telemetryEnabled` setting (App syncs it on change). */
export function setWarrantTelemetryEnabled(enabled: boolean): void {
  warrantTelemetryEnabled = enabled;
}

/** Events recorded this session (newest last), for the playtest export and tests. */
export function getRecentWarrantEvents(): readonly WarrantTelemetryRecord[] {
  return warrantEventBuffer;
}

export function clearRecentWarrantEvents(): void {
  warrantEventBuffer.length = 0;
}

/**
 * Warrant Board telemetry (writ_unsealed, contract_accepted, contract_burned, contract_result,
 * rank_up). Gated by `telemetryEnabled`. Events go to the session buffer and the optional
 * `VITE_TELEMETRY_ENDPOINT` mirror; Firestore stage docs are not touched (its rules accept
 * stage records only; a dedicated collection is tracked in BACKLOG.md).
 */
export function trackWarrantEvent(
  event: WarrantTelemetryEvent,
  props: Record<string, unknown>,
  enabled: boolean = warrantTelemetryEnabled
): WarrantTelemetryRecord | null {
  if (!enabled) return null;
  const record: WarrantTelemetryRecord = {
    kind: 'warrant_event',
    event,
    props,
    gameVersion: GAME_VERSION,
    balanceVersion: BALANCE_VERSION,
    sessionId: getAnonymousSessionId(),
    timestampIso: new Date().toISOString(),
  };
  warrantEventBuffer.push(record);
  if (warrantEventBuffer.length > WARRANT_EVENT_BUFFER_CAP) warrantEventBuffer.shift();
  const webhookUrl = getOptionalWebhookEndpoint();
  if (webhookUrl && typeof fetch === 'function') {
    void fetch(webhookUrl, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(record),
      keepalive: true,
    }).catch(() => {
      // Silent fallback
    });
  }
  return record;
}

// ==================== FORGE V2 TELEMETRY (BOUNTY_FORGE_WORKSHOP.md §6.7) ====================

export type ForgeTelemetryEvent =
  | 'forge_craft'
  | 'forge_swap'
  | 'forge_note_recovered'
  | 'masterwork_applied';

export interface ForgeTelemetryRecord {
  kind: 'forge_event';
  event: ForgeTelemetryEvent;
  props: Record<string, unknown>;
  gameVersion: string;
  balanceVersion: string;
  sessionId: string;
  timestampIso: string;
}

const FORGE_EVENT_BUFFER_CAP = 200;
const forgeEventBuffer: ForgeTelemetryRecord[] = [];

export function getRecentForgeEvents(): readonly ForgeTelemetryRecord[] {
  return forgeEventBuffer;
}

export function clearRecentForgeEvents(): void {
  forgeEventBuffer.length = 0;
}

// ==================== TUTORIAL & ONBOARDING TELEMETRY ====================

export type TutorialTelemetryEvent =
  | 'tutorial_shown'
  | 'tutorial_step_completed'
  | 'tutorial_skipped'
  | 'tutorial_completed'
  | 'tutorial_hint_revealed';

export interface TutorialTelemetryProps {
  tutorialId: string;
  stepId: string;
  durationMs?: number;
  [key: string]: string | number | boolean | null | undefined;
}

export interface TutorialTelemetryRecord {
  kind: 'tutorial_event';
  event: TutorialTelemetryEvent;
  props: TutorialTelemetryProps;
  gameVersion: string;
  balanceVersion: string;
  sessionId: string;
  timestampIso: string;
}

const tutorialEventBuffer: TutorialTelemetryRecord[] = [];
const MAX_TUTORIAL_BUFFER = 200;

export function trackTutorialEvent(
  event: TutorialTelemetryEvent,
  props: TutorialTelemetryProps,
  enabled: boolean = warrantTelemetryEnabled
): TutorialTelemetryRecord | null {
  if (!enabled) return null;
  const record: TutorialTelemetryRecord = {
    kind: 'tutorial_event',
    event,
    props,
    gameVersion: GAME_VERSION,
    balanceVersion: BALANCE_VERSION,
    sessionId: getAnonymousSessionId(),
    timestampIso: new Date().toISOString(),
  };
  tutorialEventBuffer.push(record);
  if (tutorialEventBuffer.length > MAX_TUTORIAL_BUFFER) {
    tutorialEventBuffer.splice(0, tutorialEventBuffer.length - MAX_TUTORIAL_BUFFER);
  }
  const webhookUrl = getOptionalWebhookEndpoint();
  if (webhookUrl && typeof fetch === 'function') {
    void fetch(webhookUrl, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(record),
      keepalive: true,
    }).catch(() => {
      // Silent fallback
    });
  }
  return record;
}

export function getRecentTutorialEvents(): readonly TutorialTelemetryRecord[] {
  return tutorialEventBuffer;
}

export function clearRecentTutorialEvents(): void {
  tutorialEventBuffer.length = 0;
}

/**
 * Forge telemetry: `forge_craft` (tool, target category, rarity, iLvl, choice: candidate index /
 * kept current / hold used), `forge_swap` (given, received), `forge_note_recovered`,
 * `masterwork_applied` (category, affix or weapon stat). Gated by `telemetryEnabled` (the same
 * switch App syncs through `setWarrantTelemetryEnabled`); same buffer + optional endpoint
 * mirror as the Warrant Board events.
 */
export function trackForgeEvent(
  event: ForgeTelemetryEvent,
  props: Record<string, unknown>,
  enabled: boolean = warrantTelemetryEnabled
): ForgeTelemetryRecord | null {
  if (!enabled) return null;
  const record: ForgeTelemetryRecord = {
    kind: 'forge_event',
    event,
    props,
    gameVersion: GAME_VERSION,
    balanceVersion: BALANCE_VERSION,
    sessionId: getAnonymousSessionId(),
    timestampIso: new Date().toISOString(),
  };
  forgeEventBuffer.push(record);
  if (forgeEventBuffer.length > FORGE_EVENT_BUFFER_CAP) forgeEventBuffer.shift();
  const webhookUrl = getOptionalWebhookEndpoint();
  if (webhookUrl && typeof fetch === 'function') {
    void fetch(webhookUrl, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(record),
      keepalive: true,
    }).catch(() => {
      // Silent fallback
    });
  }
  return record;
}

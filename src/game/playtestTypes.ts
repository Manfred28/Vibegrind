import type { ProjectileArchetype, Rarity, WaveModifierId } from './types';
import type { TelemetryChannel } from './version';

export type PilotProfileId = 'human_casual' | 'human_avg' | 'human_ace';
export type TelemetryDeviceClass = 'desktop' | 'touch';

export type PlaytestAnomalyFlag =
  | 'UNDERGEARED_PASS'
  | 'PROGRESSION_WALL'
  | 'LOOT_FLOOD'
  | 'LOOT_DROUGHT'
  | 'WEAPON_ILVL_VIOLATION'
  | 'WAVE_EVENT_OVERFLOW'
  | 'DPS_MODEL_DRIFT'
  | 'BOUNTY'
  | 'BOUNTY_DOUBLE_BOSS';

export interface StageDropTelemetry {
  id: number;
  kind: 'weapon' | 'module' | 'cube' | 'relic';
  itemLevel: number;
  rarity: Rarity;
  label: string;
  collected: boolean;
}

export interface DamageCategoryBreakdown {
  direct: number;
  secondary: number;
  dotZone: number;
}

export interface PlaytestStageRecord {
  timestampIso: string;
  source: 'bot' | 'human';
  gameVersion?: string;
  balanceVersion?: string;
  buildId?: string;
  sessionId?: string;
  channel?: TelemetryChannel;
  deviceClass?: TelemetryDeviceClass;
  profile?: PilotProfileId;
  gearPreset?: string;
  stageId: string;
  stageCode: string;
  stageName: string;
  actNumber: number;
  areaLevel: number;
  outcome: 'clear' | 'death' | 'retreat' | 'timeout';
  durationSec: number;
  combatSec?: number;
  waveReached: number;
  totalWaves: number;
  kills: number;
  damageDealt?: number;
  effectiveDps?: number;
  dpsVsModelRatio?: number;
  bossCombatSec?: number;
  bossDamageDealt?: number;
  bossEffectiveDps?: number;
  bossDpsVsModelRatio?: number;
  armorBreaks?: number;
  damageByProjectile?: Partial<Record<ProjectileArchetype, number>>;
  shotsByProjectile?: Partial<Record<ProjectileArchetype, number>>;
  hitsByProjectile?: Partial<Record<ProjectileArchetype, number>>;
  damageByDepth?: [number, number, number, number];
  damageByCategory?: DamageCategoryBreakdown;
  damageTakenRaw?: number;
  damageTakenHull?: number;
  damageTakenShield?: number;
  damageTakenBySource?: Record<string, number>;
  hitsTaken: number;
  evades: number;
  minHullPct: number;
  endHullPct: number;
  waveEvents: WaveModifierId[];
  dropsSpawnedTotal: number;
  dropsCollectedTotal: number;
  dropsByKind: {
    weapon: number;
    module: number;
    cube: number;
    relic: number;
  };
  drops?: StageDropTelemetry[];
  maxWeaponDropIlvl: number;
  maxModuleCubeDropIlvl: number;
  weaponIlvlViolation: boolean;
  loadoutSummary: string;
  weaponIlvl: number;
  avgLoadoutIlvl: number;
  buildTier?: string;
  buildDps?: number;
  buildSwarmDps?: number;
  flags: PlaytestAnomalyFlag[];
}

const PROJECTILE_LABELS: Record<ProjectileArchetype, string> = {
  rivet: 'Rivet Bolt (RVT)',
  flak: 'Flak Canister (FLK)',
  flare: 'Incendiary Flare (FLR)',
  arc: 'Arc Spark (ARC)',
  sawtooth: 'Sawtooth Disc (SAW)',
  napalm: 'Napalm Canister (NAP)',
  glaive: 'Gyro-Glaive (GLV)',
  mine: 'Clockwork Sky-Mine (MNE)',
  vortex: 'Magneto-Snare (VTX)',
  mortar: 'Magma Mortar (MGM)',
  soul_lance: 'Soul-Shard Lance (SOL)',
  hoarfrost: 'Hoarfrost Needle (ICE)',
  cryo_spire: 'Cryo-Spire Pylon (SPR)',
  glacial_pincer: 'Glacial Pincers (PNC)',
  vitriol: 'Vitriol Ampoule (VTR)',
  caustic_bellows: 'Caustic Bellows (CST)',
  blight_wasp: 'Blight-Wasp Hive (WSP)',
  beam: 'Carbon-Arc Searchlight (RAY)',
  orbital: 'Clockwork Escort (ORB)',
  siren: 'Dive-Siren Shell (SRN)',
  chaff: 'Propwash Chaff Wave (CHF)',
  ball_lightning: 'Ball Lightning (BLT)',
};

/** Boss fight length (s) after which realised boss DPS is a fair sample of sustained output. */
const DRIFT_SUSTAINED_BOSS_SEC = 12;

export function computeStageAnomalyFlags(
  rec: Omit<PlaytestStageRecord, 'flags'>,
  isBounty = false
): PlaytestAnomalyFlag[] {
  const flags: PlaytestAnomalyFlag[] = [];

  const legalWeaponCap =
    rec.actNumber >= 5 || rec.areaLevel >= 41
      ? Math.min(90, rec.areaLevel + 2)
      : rec.areaLevel;
  if (rec.weaponIlvlViolation || (!isBounty && rec.maxWeaponDropIlvl > legalWeaponCap)) {
    flags.push('WEAPON_ILVL_VIOLATION');
  }
  if (rec.waveEvents.length > 1 || (rec.actNumber <= 1 && rec.waveEvents.length > 0)) {
    flags.push('WAVE_EVENT_OVERFLOW');
  }
  // Rare Sky Event stages naturally stack an event bonus cache + finale spoil.
  // 5-wave Endless Dark stages target up to ~3.0 drops/stage (clean flood > 5, Baron > 6); Campaign 3–4 wave stages (> 4 clean, > 5 event).
  const isEndlessFiveWave = rec.totalWaves >= 5 || rec.actNumber >= 5 || rec.areaLevel >= 41;
  const baseFlood = isEndlessFiveWave ? 5 : 4;
  const lootFloodThreshold = rec.waveEvents.length > 0 ? baseFlood + 1 : baseFlood;
  if (rec.dropsSpawnedTotal > lootFloodThreshold) {
    flags.push('LOOT_FLOOD');
  }
  if (rec.outcome === 'clear' && rec.dropsSpawnedTotal === 0) {
    flags.push('LOOT_DROUGHT');
  }
  if (
    rec.outcome === 'clear' &&
    rec.actNumber >= 3 &&
    rec.avgLoadoutIlvl <= rec.areaLevel - 12
  ) {
    flags.push('UNDERGEARED_PASS');
  }
  if (
    (rec.outcome === 'death' || rec.outcome === 'timeout') &&
    rec.avgLoadoutIlvl >= rec.areaLevel - 5 &&
    rec.waveReached <= Math.max(1, rec.totalWaves - 1)
  ) {
    flags.push('PROGRESSION_WALL');
  }
  // Low realised DPS only disproves the build model when the fight was damage-limited. A strong build
  // that melts the boss or clears waves faster than they spawn runs out of targets, and overkill is
  // not counted, so a clear without a sustained boss fight says nothing about the low side.
  const lowSideMeaningful =
    rec.outcome !== 'clear' || (rec.bossCombatSec ?? 0) >= DRIFT_SUSTAINED_BOSS_SEC;
  if (
    rec.bossCombatSec !== undefined &&
    rec.bossCombatSec >= 5 &&
    rec.buildDps !== undefined &&
    rec.buildDps >= 50 &&
    rec.bossDpsVsModelRatio !== undefined
  ) {
    if (rec.bossDpsVsModelRatio >= 2.2 || (lowSideMeaningful && rec.bossDpsVsModelRatio <= 0.18)) {
      flags.push('DPS_MODEL_DRIFT');
    }
  } else if (
    rec.combatSec !== undefined &&
    rec.combatSec >= 15 &&
    rec.buildDps !== undefined &&
    rec.buildDps >= 50 &&
    rec.dpsVsModelRatio !== undefined
  ) {
    const upperRef = Math.max(rec.buildDps, rec.buildSwarmDps ?? rec.buildDps);
    const upperRatio =
      rec.effectiveDps !== undefined && upperRef > 0
        ? rec.effectiveDps / upperRef
        : rec.dpsVsModelRatio;
    if (upperRatio >= 2.4 || (lowSideMeaningful && rec.dpsVsModelRatio <= 0.18)) {
      flags.push('DPS_MODEL_DRIFT');
    }
  }

  return flags;
}

export interface PlaytestSummaryMeta {
  title: string;
  runId?: string;
  status?: 'IN_PROGRESS' | 'COMPLETED' | 'CUTOFF_REACHED';
  cutoffReason?: string;
  gameVersion?: string;
  balanceVersion?: string;
  buildId?: string;
  profile?: PilotProfileId;
  gearPreset?: string;
  seed?: number;
}

export function formatPlaytestSummaryMarkdown(
  records: PlaytestStageRecord[],
  meta: PlaytestSummaryMeta
): string {
  const lines: string[] = [];
  lines.push(`# ${meta.title}`);
  lines.push('');
  lines.push(`- **Generated**: ${new Date().toISOString()}`);
  if (meta.gameVersion || meta.balanceVersion || meta.buildId) {
    const parts = [
      meta.gameVersion ? `v${meta.gameVersion}` : null,
      meta.balanceVersion ? `balance ${meta.balanceVersion}` : null,
      meta.buildId ? `build \`${meta.buildId}\`` : null,
    ].filter(Boolean);
    lines.push(`- **Version**: ${parts.join(' · ')}`);
  }
  if (meta.runId) lines.push(`- **Run ID**: \`${meta.runId}\``);
  if (meta.status) lines.push(`- **Status**: ${meta.status}${meta.cutoffReason ? ` (${meta.cutoffReason})` : ''}`);
  if (meta.profile) lines.push(`- **Pilot Profile**: \`${meta.profile}\``);
  if (meta.gearPreset) lines.push(`- **Gear Preset**: \`${meta.gearPreset}\``);
  if (meta.seed !== undefined) lines.push(`- **RNG Seed**: ${meta.seed}`);
  lines.push(`- **Stages Recorded**: ${records.length}`);
  lines.push('');

  if (records.length === 0) {
    lines.push('_No completed or attempted stages recorded yet._');
    lines.push('');
  } else {
    const clears = records.filter((r) => r.outcome === 'clear').length;
    const deaths = records.filter((r) => r.outcome === 'death').length;
    const timeouts = records.filter((r) => r.outcome === 'timeout').length;
    const retreats = records.filter((r) => r.outcome === 'retreat').length;
    const avgDrops =
      records.reduce((s, r) => s + r.dropsSpawnedTotal, 0) / records.length;
    const avgDuration =
      records.reduce((s, r) => s + r.durationSec, 0) / records.length;
    const totalCombatSec = records.reduce((s, r) => s + (r.combatSec ?? r.durationSec), 0);
    const totalDamageDealt = records.reduce((s, r) => s + (r.damageDealt ?? 0), 0);
    const totalDamageTakenHull = records.reduce((s, r) => s + (r.damageTakenHull ?? 0), 0);
    const totalDamageTakenShield = records.reduce((s, r) => s + (r.damageTakenShield ?? 0), 0);
    const stagesWithEvents = records.filter((r) => r.waveEvents.length > 0).length;
    const maxWeaponExcess = records.reduce((m, r) => {
      if (r.flags.includes('BOUNTY')) return m;
      const legalCap =
        r.actNumber >= 5 || r.areaLevel >= 41
          ? Math.min(90, r.areaLevel + 2)
          : r.areaLevel;
      return Math.max(m, r.maxWeaponDropIlvl - legalCap);
    }, 0);

    const totalArmorBreaks = records.reduce((s, r) => s + (r.armorBreaks ?? 0), 0);
    const getEffectiveFlags = (r: PlaytestStageRecord): PlaytestAnomalyFlag[] => {
      const legalCap =
        r.actNumber >= 5 || r.areaLevel >= 41
          ? Math.min(90, r.areaLevel + 2)
          : r.areaLevel;
      const isBounty = r.flags.includes('BOUNTY');
      return r.flags.filter((f) => {
        if (f === 'WEAPON_ILVL_VIOLATION' && (isBounty || r.maxWeaponDropIlvl <= legalCap)) {
          return false;
        }
        return true;
      });
    };

    const flagCounts = new Map<PlaytestAnomalyFlag, number>();
    for (const r of records) {
      for (const f of getEffectiveFlags(r)) {
        flagCounts.set(f, (flagCounts.get(f) ?? 0) + 1);
      }
    }

    const avgLiveDps =
      totalCombatSec > 0 ? Math.round(totalDamageDealt / totalCombatSec) : 0;
    const totalBossCombatSec = records.reduce((s, r) => s + (r.bossCombatSec ?? 0), 0);
    const totalBossDamageDealt = records.reduce((s, r) => s + (r.bossDamageDealt ?? 0), 0);
    const avgBossLiveDps =
      totalBossCombatSec > 0 ? Math.round(totalBossDamageDealt / totalBossCombatSec) : 0;

    const validTimestamps = records
      .map((r) => r.timestampIso)
      .filter((t): t is string => typeof t === 'string' && t.length >= 10)
      .sort();
    const fmtShortUtc = (iso: string | undefined): string => {
      if (!iso || iso.length < 10) return '-';
      return iso.replace('T', ' ').slice(0, 16);
    };

    lines.push('## Aggregate Metrics');
    lines.push('');
    if (validTimestamps.length > 0) {
      lines.push(
        `- **Date Range (UTC)**: ${fmtShortUtc(validTimestamps[0])} → ${fmtShortUtc(validTimestamps[validTimestamps.length - 1])}`
      );
    }
    lines.push(`- **Outcomes**: ${clears} clear / ${deaths} death / ${retreats} retreat / ${timeouts} timeout (${Math.round((clears / records.length) * 100)}% clear rate)`);
    const desktopRuns = records.filter((r) => r.deviceClass === 'desktop');
    const touchRuns = records.filter((r) => r.deviceClass === 'touch');
    if (desktopRuns.length > 0 || touchRuns.length > 0) {
      const fmtSplit = (label: string, list: PlaytestStageRecord[]) => {
        if (list.length === 0) return `${label}: 0`;
        const w = list.filter((r) => r.outcome === 'clear').length;
        return `${label}: ${list.length} (${Math.round((w / list.length) * 100)}% clear)`;
      };
      lines.push(`- **Input Split**: ${fmtSplit('Desktop', desktopRuns)} · ${fmtSplit('Touch/Mobile', touchRuns)}`);
    }
    lines.push(`- **Avg Drops Spawned / Stage**: ${avgDrops.toFixed(2)} (target ~1.8–2.4)`);
    lines.push(`- **Avg Stage Duration**: ${avgDuration.toFixed(1)}s (Active Combat: ${(totalCombatSec / records.length).toFixed(1)}s/stage)`);
    const bossDpsSummary =
      totalBossCombatSec > 0
        ? ` · Boss/Miniboss Live DPS: **${avgBossLiveDps.toLocaleString()}**`
        : '';
    lines.push(`- **Total Damage Dealt**: ${totalDamageDealt.toLocaleString()} (Avg Live Combat DPS: **${avgLiveDps.toLocaleString()}**${bossDpsSummary})`);
    lines.push(`- **Total Damage Taken**: ${totalDamageTakenHull.toLocaleString()} Hull · ${totalDamageTakenShield.toLocaleString()} Shield`);
    if (totalArmorBreaks > 0) {
      lines.push(`- **Enemy Armor Shells Shattered**: ${totalArmorBreaks.toLocaleString()}`);
    }
    lines.push(`- **Stages With Wave Events**: ${stagesWithEvents}/${records.length} (${Math.round((stagesWithEvents / records.length) * 100)}%)`);
    lines.push(`- **Max Weapon Drop Excess Over Area Lv**: ${maxWeaponExcess > 0 ? `+${maxWeaponExcess} (VIOLATION)` : '0 (strict cap held)'}`);
    lines.push('');

    lines.push('## Automated Balance Flags');
    lines.push('');
    if (flagCounts.size === 0) {
      lines.push('- None detected across recorded stages.');
    } else {
      for (const [flag, count] of flagCounts.entries()) {
        lines.push(`- **${flag}**: ${count} stage(s)`);
      }
    }
    lines.push('');

    lines.push('## Stage-by-Stage Log');
    lines.push('');
    lines.push('| Date (UTC) | Stage | Lv | Outcome | Time | Dmg Dealt | Live DPS (vs Model) | Boss DPS (vs ST) | Dmg Taken (H/ES) | Hits | Min HP | Drops (W/M/C/R) | Build Tier | Loadout | Flags |');
    lines.push('| --- | --- | ---: | --- | ---: | ---: | --- | --- | --- | ---: | ---: | --- | --- | --- | --- |');
    for (const r of records) {
      const d = r.dropsByKind;
      const dropStr = `${r.dropsSpawnedTotal} (${d.weapon}/${d.module}/${d.cube}/${d.relic})`;
      const effectiveFlags = getEffectiveFlags(r);
      const flagStr = effectiveFlags.length > 0 ? effectiveFlags.join(', ') : '-';
      const dealtStr = r.damageDealt !== undefined ? r.damageDealt.toLocaleString() : '-';
      const swRatio =
        r.effectiveDps !== undefined && r.buildSwarmDps && r.buildSwarmDps > 0
          ? (r.effectiveDps / r.buildSwarmDps).toFixed(2)
          : null;
      const liveDpsStr =
        r.effectiveDps !== undefined
          ? r.dpsVsModelRatio !== undefined
            ? swRatio
              ? `${r.effectiveDps.toLocaleString()} (${r.dpsVsModelRatio.toFixed(2)}× ST / ${swRatio}× SW)`
              : `${r.effectiveDps.toLocaleString()} (${r.dpsVsModelRatio.toFixed(2)}×)`
            : `${r.effectiveDps.toLocaleString()}`
          : '-';
      const bossDpsStr =
        r.bossEffectiveDps !== undefined && (r.bossCombatSec ?? 0) >= 0.5
          ? r.bossDpsVsModelRatio !== undefined
            ? `${r.bossEffectiveDps.toLocaleString()} (${r.bossDpsVsModelRatio.toFixed(2)}×)`
            : `${r.bossEffectiveDps.toLocaleString()}`
          : '-';
      const takenStr =
        r.damageTakenHull !== undefined || r.damageTakenShield !== undefined
          ? `${r.damageTakenHull ?? 0}H / ${r.damageTakenShield ?? 0}ES`
          : '-';
      const tierStr = r.buildTier
        ? r.buildDps
          ? r.buildSwarmDps
            ? `${r.buildTier} (${r.buildDps} ST / ${r.buildSwarmDps} SW)`
            : `${r.buildTier} (${r.buildDps} DPS)`
          : r.buildTier
        : '-';
      lines.push(
        `| ${fmtShortUtc(r.timestampIso)} | ${r.stageCode} ${r.stageName} | ${r.areaLevel} | ${r.outcome} | ${r.durationSec.toFixed(1)}s | ${dealtStr} | ${liveDpsStr} | ${bossDpsStr} | ${takenStr} | ${r.hitsTaken} | ${r.minHullPct}% | ${dropStr} | ${tierStr} | ${r.loadoutSummary} | ${flagStr} |`
      );
    }
    lines.push('');

    // Aggregate per-projectile DPS breakdown across the session
    const dmgByProj = new Map<ProjectileArchetype, number>();
    const shotsByProj = new Map<ProjectileArchetype, number>();
    const hitsByProj = new Map<ProjectileArchetype, number>();
    const depthTotals: [number, number, number, number] = [0, 0, 0, 0];
    const catTotals: DamageCategoryBreakdown = { direct: 0, secondary: 0, dotZone: 0 };

    for (const r of records) {
      if (r.damageByProjectile) {
        for (const [k, v] of Object.entries(r.damageByProjectile) as Array<[ProjectileArchetype, number]>) {
          if (v > 0) dmgByProj.set(k, (dmgByProj.get(k) ?? 0) + v);
        }
      }
      if (r.shotsByProjectile) {
        for (const [k, v] of Object.entries(r.shotsByProjectile) as Array<[ProjectileArchetype, number]>) {
          if (v > 0) shotsByProj.set(k, (shotsByProj.get(k) ?? 0) + v);
        }
      }
      if (r.hitsByProjectile) {
        for (const [k, v] of Object.entries(r.hitsByProjectile) as Array<[ProjectileArchetype, number]>) {
          if (v > 0) hitsByProj.set(k, (hitsByProj.get(k) ?? 0) + v);
        }
      }
      if (r.damageByDepth) {
        for (let i = 0; i < 4; i += 1) depthTotals[i] += r.damageByDepth[i] ?? 0;
      }
      if (r.damageByCategory) {
        catTotals.direct += r.damageByCategory.direct ?? 0;
        catTotals.secondary += r.damageByCategory.secondary ?? 0;
        catTotals.dotZone += r.damageByCategory.dotZone ?? 0;
      }
    }

    if (dmgByProj.size > 0) {
      const projTotalDmg = Array.from(dmgByProj.values()).reduce((s, v) => s + v, 0) || 1;
      const sortedProjs = Array.from(dmgByProj.entries()).sort((a, b) => b[1] - a[1]);

      lines.push('## Ordnance DPS Breakdown (Live Combat Telemetry)');
      lines.push('');
      lines.push('| Projectile Archetype | Total Dmg | Share | Shots Fired | Hits | Hits/Shot | Live DPS |');
      lines.push('| --- | ---: | ---: | ---: | ---: | ---: | ---: |');
      for (const [arch, dmg] of sortedProjs) {
        const shots = shotsByProj.get(arch) ?? 0;
        const hits = hitsByProj.get(arch) ?? 0;
        const hitsPerShot = shots > 0 ? (hits / shots).toFixed(2) : '-';
        const sharePct = ((dmg / projTotalDmg) * 100).toFixed(1);
        const dps = totalCombatSec > 0 ? Math.round(dmg / totalCombatSec) : 0;
        lines.push(
          `| ${PROJECTILE_LABELS[arch] ?? arch} | ${Math.round(dmg).toLocaleString()} | ${sharePct}% | ${shots.toLocaleString()} | ${hits.toLocaleString()} | ${hitsPerShot} | ${dps.toLocaleString()} |`
        );
      }
      lines.push('');

      const depthSum = depthTotals[0] + depthTotals[1] + depthTotals[2] + depthTotals[3];
      if (depthSum > 0) {
        const dPct = (v: number) => `${((v / depthSum) * 100).toFixed(1)}%`;
        lines.push(
          `- **Trigger Depth Split**: Primary (D0) **${dPct(depthTotals[0])}** · Triggered D1 **${dPct(depthTotals[1])}** · D2 **${dPct(depthTotals[2])}** · D3 **${dPct(depthTotals[3])}**`
        );
      }
      const catSum = catTotals.direct + catTotals.secondary + catTotals.dotZone;
      if (catSum > 0) {
        const cPct = (v: number) => `${((v / catSum) * 100).toFixed(1)}%`;
        lines.push(
          `- **Damage Category Split**: Direct Hits **${cPct(catTotals.direct)}** · Secondary (Splash/Shrapnel/Chain/Wisps) **${cPct(catTotals.secondary)}** · DoT & Ground Zones **${cPct(catTotals.dotZone)}**`
        );
      }
      const legacyUnbrokenProjCount = records.filter(
        (r) =>
          r.damageByProjectile &&
          Object.keys(r.damageByProjectile).length > 0 &&
          (!r.shotsByProjectile || Object.keys(r.shotsByProjectile).length === 0) &&
          (!r.hitsByProjectile || Object.keys(r.hitsByProjectile).length === 0)
      ).length;
      if (legacyUnbrokenProjCount > 0) {
        lines.push(
          `_Note: ${legacyUnbrokenProjCount} pre-upgrade record(s) only stored \`topProjectile\` (so their shots/hits show as 0 and full stage damage is attributed to their top projectile)._`
        );
      }
      lines.push('');
    }

    // Aggregate incoming damage taken by hazard / attack source
    const dmgTakenBySrc = new Map<string, number>();
    for (const r of records) {
      if (r.damageTakenBySource) {
        for (const [src, v] of Object.entries(r.damageTakenBySource)) {
          if (v > 0) dmgTakenBySrc.set(src, (dmgTakenBySrc.get(src) ?? 0) + v);
        }
      }
    }
    if (dmgTakenBySrc.size > 0) {
      const totalTakenSrc = Array.from(dmgTakenBySrc.values()).reduce((s, v) => s + v, 0) || 1;
      const sortedSrcs = Array.from(dmgTakenBySrc.entries()).sort((a, b) => b[1] - a[1]);
      lines.push('## Incoming Damage Breakdown (By Source / Hazard)');
      lines.push('');
      lines.push('| Damage Source | Raw Incoming Dmg | Share |');
      lines.push('| --- | ---: | ---: |');
      for (const [src, dmg] of sortedSrcs) {
        lines.push(`| \`${src}\` | ${Math.round(dmg).toLocaleString()} | ${((dmg / totalTakenSrc) * 100).toFixed(1)}% |`);
      }
      lines.push('');

      // Roll up per-enemy attribution (`ownerKind.channel`) with presence-normalized damage share
      // to directly corroborate ENEMY_ROSTER_AUDIT.md D-S difficulty ratings.
      const enemyAgg = new Map<
        string,
        { dmg: number; runsPresent: number; stageDmgTotal: number; deathRuns: number; topChannel: string; topChannelDmg: number }
      >();
      for (const r of records) {
        if (!r.damageTakenBySource) continue;
        const stageTotal = Object.values(r.damageTakenBySource).reduce(
          (s, v) => s + (v > 0 ? v : 0),
          0
        );
        if (stageTotal <= 0) continue;
        const seenInRun = new Set<string>();
        for (const [src, v] of Object.entries(r.damageTakenBySource)) {
          if (v <= 0) continue;
          const dotIdx = src.indexOf('.');
          if (dotIdx <= 0) continue;
          const enemyKey = src.slice(0, dotIdx);
          const channel = src.slice(dotIdx + 1);
          const cur = enemyAgg.get(enemyKey) ?? {
            dmg: 0,
            runsPresent: 0,
            stageDmgTotal: 0,
            deathRuns: 0,
            topChannel: channel,
            topChannelDmg: 0,
          };
          cur.dmg += v;
          if (!seenInRun.has(enemyKey)) {
            seenInRun.add(enemyKey);
            cur.runsPresent += 1;
            cur.stageDmgTotal += stageTotal;
            if (r.outcome === 'death') cur.deathRuns += 1;
          }
          if (v > cur.topChannelDmg) {
            cur.topChannelDmg = v;
            cur.topChannel = channel;
          }
          enemyAgg.set(enemyKey, cur);
        }
      }
      if (enemyAgg.size > 0) {
        const toObservedTier = (normSharePct: number, isBoss: boolean): string => {
          if (isBoss) {
            if (normSharePct >= 52) return 'S';
            if (normSharePct >= 34) return 'A';
            if (normSharePct >= 18) return 'B';
            return 'C';
          }
          if (normSharePct >= 42) return 'A';
          if (normSharePct >= 24) return 'B';
          if (normSharePct >= 10) return 'C';
          return 'D';
        };
        const sortedEnemies = Array.from(enemyAgg.entries()).sort((a, b) => b[1].dmg - a[1].dmg);
        lines.push('## Per-Enemy Threat Rollup (Telemetry Difficulty Corroboration)');
        lines.push('');
        lines.push(
          '_Presence-normalized share = enemy damage divided by total incoming damage on runs where this enemy dealt damage. Compare Observed Tier (`D`–`S`) against `ENEMY_ROSTER_AUDIT.md` Target Difficulty._'
        );
        lines.push('');
        lines.push('| Enemy Archetype | Attributed Dmg | Presence-Norm Share | Runs / Death Runs | Top Channel | Observed Tier |');
        lines.push('| --- | ---: | ---: | ---: | --- | :---: |');
        for (const [enemyKey, info] of sortedEnemies) {
          const normSharePct = info.stageDmgTotal > 0 ? (info.dmg / info.stageDmgTotal) * 100 : 0;
          const tier = toObservedTier(normSharePct, enemyKey.startsWith('boss_'));
          lines.push(
            `| \`${enemyKey}\` | ${Math.round(info.dmg).toLocaleString()} | ${normSharePct.toFixed(1)}% | ${info.runsPresent} / ${info.deathRuns} | \`${info.topChannel}\` | **${tier}** |`
          );
        }
        lines.push('');
      }
    }

    const stagesWithDropLists = records.filter((r) => r.drops && r.drops.length > 0);
    if (stagesWithDropLists.length > 0) {
      lines.push('## Detailed Stage Drops');
      lines.push('');
      for (const r of stagesWithDropLists) {
        const items = (r.drops ?? [])
          .map(
            (d) =>
              `${d.collected ? '[Scooped]' : '[Missed]'} ${d.kind} · ${d.label} (iLvl ${d.itemLevel} ${d.rarity})`
          )
          .join('; ');
        lines.push(`- **${r.stageCode} ${r.stageName}** (${r.outcome}): ${items}`);
      }
      lines.push('');
    }
  }

  lines.push('---');
  lines.push(
    '> **AI Tool Maintenance Note**: Whenever combat mechanics, enemies, loot economy, or progression rules change, check whether `scripts/playtest.ts`, `scripts/balance.ts`, and `PlaytestStageRecord` should be revised or extended to keep automated feedback accurate.'
  );
  lines.push('');

  return lines.join('\n');
}

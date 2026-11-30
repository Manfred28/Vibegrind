import type { Rarity, WaveModifierId } from './types';

export type PilotProfileId = 'human_casual' | 'human_avg' | 'human_ace';

export type PlaytestAnomalyFlag =
  | 'UNDERGEARED_PASS'
  | 'PROGRESSION_WALL'
  | 'LOOT_FLOOD'
  | 'LOOT_DROUGHT'
  | 'WEAPON_ILVL_VIOLATION'
  | 'WAVE_EVENT_OVERFLOW';

export interface StageDropTelemetry {
  id: number;
  kind: 'weapon' | 'module' | 'cube' | 'relic';
  itemLevel: number;
  rarity: Rarity;
  label: string;
  collected: boolean;
}

export interface PlaytestStageRecord {
  timestampIso: string;
  source: 'bot' | 'human';
  profile?: PilotProfileId;
  gearPreset?: string;
  stageId: string;
  stageCode: string;
  stageName: string;
  actNumber: number;
  areaLevel: number;
  outcome: 'clear' | 'death' | 'retreat' | 'timeout';
  durationSec: number;
  waveReached: number;
  totalWaves: number;
  kills: number;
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
  maxWeaponDropIlvl: number;
  maxModuleCubeDropIlvl: number;
  weaponIlvlViolation: boolean;
  loadoutSummary: string;
  weaponIlvl: number;
  avgLoadoutIlvl: number;
  flags: PlaytestAnomalyFlag[];
}

export function computeStageAnomalyFlags(
  rec: Omit<PlaytestStageRecord, 'flags'>
): PlaytestAnomalyFlag[] {
  const flags: PlaytestAnomalyFlag[] = [];

  if (rec.weaponIlvlViolation || rec.maxWeaponDropIlvl > rec.areaLevel) {
    flags.push('WEAPON_ILVL_VIOLATION');
  }
  if (rec.waveEvents.length > 1 || (rec.actNumber <= 1 && rec.waveEvents.length > 0)) {
    flags.push('WAVE_EVENT_OVERFLOW');
  }
  // Rare Sky Event stages naturally stack an event bonus cache + finale spoil (allow up to 4 drops)
  const lootFloodThreshold = rec.waveEvents.length > 0 ? 4 : 3;
  if (rec.dropsSpawnedTotal > lootFloodThreshold) {
    flags.push('LOOT_FLOOD');
  }
  if (rec.outcome === 'clear' && rec.dropsSpawnedTotal === 0) {
    flags.push('LOOT_DROUGHT');
  }
  if (
    rec.outcome === 'clear' &&
    rec.actNumber >= 3 &&
    rec.avgLoadoutIlvl <= rec.areaLevel - 1.5
  ) {
    flags.push('UNDERGEARED_PASS');
  }
  if (
    (rec.outcome === 'death' || rec.outcome === 'timeout') &&
    rec.avgLoadoutIlvl >= rec.areaLevel - 0.25 &&
    rec.waveReached <= Math.max(1, rec.totalWaves - 1)
  ) {
    flags.push('PROGRESSION_WALL');
  }

  return flags;
}

export interface PlaytestSummaryMeta {
  title: string;
  runId?: string;
  status?: 'IN_PROGRESS' | 'COMPLETED' | 'CUTOFF_REACHED';
  cutoffReason?: string;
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
    const stagesWithEvents = records.filter((r) => r.waveEvents.length > 0).length;
    const maxWeaponExcess = records.reduce(
      (m, r) => Math.max(m, r.maxWeaponDropIlvl - r.areaLevel),
      0
    );

    const flagCounts = new Map<PlaytestAnomalyFlag, number>();
    for (const r of records) {
      for (const f of r.flags) {
        flagCounts.set(f, (flagCounts.get(f) ?? 0) + 1);
      }
    }

    lines.push('## Aggregate Metrics');
    lines.push('');
    lines.push(`- **Outcomes**: ${clears} clear / ${deaths} death / ${retreats} retreat / ${timeouts} timeout (${Math.round((clears / records.length) * 100)}% clear rate)`);
    lines.push(`- **Avg Drops Spawned / Stage**: ${avgDrops.toFixed(2)} (target ~1.0–2.0)`);
    lines.push(`- **Avg Stage Duration**: ${avgDuration.toFixed(1)}s`);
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
    lines.push('| Stage | Lv | Outcome | Time | Wave | Hits | Min HP | Drops (W/M/C/R) | Max Wpn iLvl | Events | Loadout | Flags |');
    lines.push('| --- | ---: | --- | ---: | --- | ---: | ---: | --- | ---: | --- | --- | --- |');
    for (const r of records) {
      const d = r.dropsByKind;
      const dropStr = `${r.dropsSpawnedTotal} (${d.weapon}/${d.module}/${d.cube}/${d.relic})`;
      const evStr = r.waveEvents.length > 0 ? r.waveEvents.join(', ') : '-';
      const flagStr = r.flags.length > 0 ? r.flags.join(', ') : '-';
      const maxWpn = r.maxWeaponDropIlvl > 0 ? `Lv ${r.maxWeaponDropIlvl}` : '-';
      lines.push(
        `| ${r.stageCode} ${r.stageName} | ${r.areaLevel} | ${r.outcome} | ${r.durationSec.toFixed(1)}s | ${r.waveReached}/${r.totalWaves} | ${r.hitsTaken} | ${r.minHullPct}% | ${dropStr} | ${maxWpn} | ${evStr} | ${r.loadoutSummary} | ${flagStr} |`
      );
    }
    lines.push('');
  }

  lines.push('---');
  lines.push(
    '> **AI Tool Maintenance Note**: Whenever combat mechanics, enemies, loot economy, or progression rules change, check whether `scripts/playtest.ts`, `scripts/balance.ts`, and `PlaytestStageRecord` should be revised or extended to keep automated feedback accurate.'
  );
  lines.push('');

  return lines.join('\n');
}

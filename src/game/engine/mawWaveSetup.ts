/**
 * Final Maw waves and boss depths.
 */
import { soundEngine } from '../audio';
import type { StageConfig } from '../campaign';
import { EnemyKind, computeArenaBounds } from '../engineState';
import {
  MAW_EVENT_SPECS,
  SUNKEN_APEX_SPECS,
  compileActiveMawBargains,
  pickMawEventForDepth,
  rollSunkenApexHijack,
} from '../mawDeepEvents';
import {
  MAW_TAUNT_TIERS,
  compileActiveMawCatalysts,
  getMawAreaLevel,
  getMawDepthWaveShardPool,
  isMawBossDepth,
} from '../mawUpgrades';
import { getCanonicalEnemyHp } from '../progression';
import { spawnEnemy } from './enemySpawner';
import type { EngineRuntime } from './runtime';

/** Dedicated brisk Final Maw wave / boss cadence (zero Sky Events, pure Shard waves or solo Charybdis / Sunken Apex!) */
export function setupMawWave(rt: EngineRuntime, stage: StageConfig, waveNum: number): void {
  const w = rt.world;
  w.activeWaveModifier = null;
  w.arenaBounds = computeArenaBounds(w);
  const ab = w.arenaBounds;
  const centerX = (ab.minX + ab.maxX) * 0.5;
  const centerY = (ab.minY + ab.maxY) * 0.5;
  const mawLv = getMawAreaLevel(w.mawDepth);
  const compiledBargains = compileActiveMawBargains(w.mawActiveBargains);

  if (isMawBossDepth(w.mawDepth)) {
    setupMawBossWave(rt, mawLv, centerX);
    return;
  }

  if (waveNum === 1) {
    w.mawActiveEvent = pickMawEventForDepth(w.mawDepth, w.mawLegEventOffset);
    w.mawSirenTriggered = false;
    w.mawSonarTimer = 0;
    w.mawSonarPulseRadius = 0;
  }

  // Spawn dedicated M-11+ Maw Event hazards
  if (w.mawActiveEvent === 'siren_beacon' && waveNum === 1) {
    w.sirenBeacons.push({
      x: centerX + (Math.random() < 0.5 ? -160 : 160),
      y: centerY - 25,
      vx: (Math.random() < 0.5 ? 1 : -1) * 26,
      vy: 14,
      radius: 56,
      age: 0,
      maxAge: 34,
      chargeSec: 0,
      triggerRadius: 68,
      state: 'drifting',
    });
  } else if (w.mawActiveEvent === 'vortex_drift') {
    const vx = centerX + (waveNum % 2 === 1 ? -140 : 140);
    const vy = centerY + 15;
    w.mawVortexes.push({
      x: Math.max(ab.minX + 165, Math.min(ab.maxX - 165, vx)),
      y: Math.max(ab.minY + 175, Math.min(ab.maxY - 155, vy)),
      radius: 210,
      pullStrength: 58,
      swirlStrength: 78,
      age: 0,
      duration: 75,
      dir: waveNum % 2 === 1 ? 1 : -1,
    });
  }

  const compiledCat = compileActiveMawCatalysts(
    w.mawActiveCatalysts,
    w.mawBonuses?.catalystPotencyMult ?? 1
  );
  const eventShardMult = w.mawActiveEvent === 'blackout_trench' ? 1.15 : 1.0;
  const totalDepthShards = Math.round(
    getMawDepthWaveShardPool(
      w.mawDepth,
      (w.mawBonuses?.shardYieldMult ?? 1) *
        compiledBargains.shardMult *
        compiledCat.shardMult,
      w.mawTauntTier
    ) * eventShardMult
  );
  const wave1Share = Math.max(4, Math.floor(totalDepthShards * 0.45));
  w.mawWaveShardsRemaining =
    waveNum === 1 ? wave1Share : Math.max(4, totalDepthShards - wave1Share);
  const eventLabel = w.mawActiveEvent
    ? ` · ${MAW_EVENT_SPECS[w.mawActiveEvent].name.toUpperCase()}`
    : '';
  w.waveBannerText =
    waveNum === 1
      ? `FINAL MAW · M-${w.mawDepth}${eventLabel} · Lv ${mawLv}`
      : null;
  w.waveBannerTimer = waveNum === 1 ? (w.mawActiveEvent ? 2.4 : 1.5) : 0;
  w.waveClearGraceSec = 0.75;

  const count = Math.min(11, 7 + Math.floor(w.mawDepth / 8) + (waveNum === 2 ? 2 : 0));
  const delay = Math.max(0.24, 0.5 - Math.min(0.24, w.mawDepth * 0.01));
  const voidPool: EnemyKind[] = [
    'void_sphynx',
    'void_maine_coon',
    'void_tuxedo',
    'eldritch_mawcat',
    'eldritch_ocular',
  ];
  const t2Pool: EnemyKind[] = stage.tier2PackKinds ?? [
    'magma_caracal',
    'hell_gargoyle',
    'siamese_sniper',
  ];

  for (let i = 0; i < count; i += 1) {
    const useT2 = i % 3 === 1 && t2Pool.length > 0;
    const kind = useT2
      ? t2Pool[(i + w.mawDepth + waveNum) % t2Pool.length]
      : voidPool[(i * 2 + w.mawDepth + waveNum) % voidPool.length];
    const isElite = i === count - 1 || (waveNum === 2 && i === Math.floor(count * 0.5));
    w.waveSpawnQueue.push({
      kind,
      delay: i === 0 ? 0.25 : delay,
      isElite,
      isTier2: useT2,
    });
  }

  // Predator Scent Abyssal Bargain: append Void-Touched elite ambush pair(s)
  if (compiledBargains.predatorScentStacks > 0) {
    const pairCount = compiledBargains.predatorScentStacks * 2;
    for (let pi = 0; pi < pairCount; pi += 1) {
      w.waveSpawnQueue.push({
        kind: pi % 2 === 0 ? 'eldritch_mawcat' : 'void_sphynx',
        delay: 0.45,
        isElite: true,
        isTier2: false,
        edge: pi % 2 === 0 ? 'left' : 'right',
      });
    }
  }
}

function setupMawBossWave(rt: EngineRuntime, mawLv: number, centerX: number): void {
  const w = rt.world;
  w.mawActiveEvent = null;
  w.mawSirenTriggered = false;
  soundEngine.playBossHorn();
  soundEngine.playMawSonarPing();

  const hijackKind = rollSunkenApexHijack(w.mawDepth);
  if (hijackKind) {
    const spec = SUNKEN_APEX_SPECS[hijackKind];
    w.mawSunkenApexName = spec.displayName;
    w.waveBannerText = `SUNKEN APEX · M-${w.mawDepth} · ${spec.displayName.toUpperCase()} (Lv ${mawLv})`;
    w.waveBannerTimer = 2.8;
    spawnEnemy(
      rt,
      hijackKind,
      false,
      'top',
      { x: centerX, y: -115 },
      false,
      spec.displayName,
      true,
      hijackKind === 'boss_nyx_void' ? 2 : undefined
    );
    const apex = w.enemies[w.enemies.length - 1];
    if (apex) {
      const mawBossHp = Math.max(
        1,
        Math.round(
          getCanonicalEnemyHp('boss_maw_leviathan', mawLv, false, false, false) *
            MAW_TAUNT_TIERS[w.mawTauntTier].enemyHpMult
        )
      );
      apex.hp = mawBossHp;
      apex.maxHp = mawBossHp;
      apex.sunkenApex = true;
      apex.sunkenApexAbilityTimer = 5.0;
    }
    return;
  }

  w.mawSunkenApexName = null;
  w.waveBannerText = `FINAL MAW · M-${w.mawDepth} · LEVIATHAN-CAT CHARYBDIS (Lv ${mawLv})`;
  w.waveBannerTimer = 2.4;
  w.waveSpawnQueue.push({
    kind: 'boss_maw_leviathan',
    delay: 0.55,
  });
}

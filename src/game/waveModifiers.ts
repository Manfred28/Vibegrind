import { soundEngine } from './audio';
import { getScaledEnemyAttack } from './defenseCompiler';
import {
  EnemyKind,
  EngineWorldState,
  PLAYER_HITBOX_RADIUS,
  SpawnEdge,
  spawnBlastRing,
  spawnExplosionParticles,
  spawnFloatingText,
  WaveSpawnEntry,
  WORLD_H,
  WORLD_W,
} from './engineState';
import { getEnemyLevel } from './progression';
import { WaveModifierHudInfo, WaveModifierId } from './types';

export interface WaveModifierSpec {
  id: WaveModifierId;
  name: string;
  shortRule: string;
  bannerSubtitle: string;
  lootSummary: string;
  /** Multiplier applied to regular/elite enemy physical drop chance during this wave. */
  dropChanceMult: number;
  /** 0..1 rarity luck boost shifting Standard rolls upward into Brass/Ace. */
  rarityLuckBoost: number;
  /** Whether clearing the wave/objective drops 1 guaranteed Brass+ bonus crate. */
  guaranteedClearCrate: boolean;
  /** Multiplier applied to wave enemy count (1.0 = baseline). */
  enemyCountMult: number;
  /** Multiplier applied to spawn delay (<1.0 = brisker cadence). */
  spawnDelayMult: number;
  accentHex: string;
}

export const WAVE_MODIFIERS: Record<WaveModifierId, WaveModifierSpec> = {
  hold_the_line: {
    id: 'hold_the_line',
    name: 'Hold the Line',
    shortRule: 'Stay inside beacon to charge',
    bannerSubtitle: 'Hold airspace beacon while waves intensify',
    lootSummary: '+50% Drops · Lucky · Cache',
    dropChanceMult: 1.5,
    rarityLuckBoost: 0.32,
    guaranteedClearCrate: true,
    enemyCountMult: 1.0,
    spawnDelayMult: 0.92,
    accentHex: '#34D399',
  },
  treasure_cat: {
    id: 'treasure_cat',
    name: 'Treasure Cat',
    shortRule: 'Down the Gilded Persian before escape',
    bannerSubtitle: 'Intercept the crossing Gilded Persian for boss spoils',
    lootSummary: 'Boss-Tier Spoils',
    dropChanceMult: 1.0,
    rarityLuckBoost: 0,
    guaranteedClearCrate: false,
    enemyCountMult: 1.25,
    spawnDelayMult: 0.9,
    accentHex: '#F5B041',
  },
  swarm: {
    id: 'swarm',
    name: '360° Swarm',
    shortRule: 'Hostiles flanking from all edges',
    bannerSubtitle: 'Squadrons converging from every bearing',
    lootSummary: '+65% Drops · Lucky · Cache',
    dropChanceMult: 1.65,
    rarityLuckBoost: 0.35,
    guaranteedClearCrate: true,
    enemyCountMult: 1.3,
    spawnDelayMult: 0.82,
    accentHex: '#FB7185',
  },
  ace_squadron: {
    id: 'ace_squadron',
    name: 'Ace Squadron',
    shortRule: 'Multiple Elite Aces incoming',
    bannerSubtitle: 'Veteran feline aces hunting in formation',
    lootSummary: 'Extra Elites · +35% Drops · Lucky',
    dropChanceMult: 1.35,
    rarityLuckBoost: 0.3,
    guaranteedClearCrate: false,
    enemyCountMult: 0.95,
    spawnDelayMult: 0.95,
    accentHex: '#F59E0B',
  },
  flak_barrage: {
    id: 'flak_barrage',
    name: 'Flak Barrage',
    shortRule: 'Evade telegraphed sky blasts',
    bannerSubtitle: 'Anti-air artillery bracketing the airspace',
    lootSummary: '+75% Drops · Lucky · Cache',
    dropChanceMult: 1.75,
    rarityLuckBoost: 0.4,
    guaranteedClearCrate: true,
    enemyCountMult: 1.15,
    spawnDelayMult: 0.92,
    accentHex: '#F97316',
  },
};

export const ALL_WAVE_MODIFIER_IDS: WaveModifierId[] = [
  'hold_the_line',
  'treasure_cat',
  'swarm',
  'ace_squadron',
  'flak_barrage',
];

/**
 * Selects a random wave modifier for non-boss Waves 2+.
 * - Wave 1: always clean baseline onboarding.
 * - Boss waves (multiples of 5): always pure Boss Dreadnought encounters.
 * - Waves 2–4: 65% base roll with a pity guarantee so at least 2 of the 3 campaign
 *   middle waves trigger a Sky Event.
 * - Never repeats the immediately preceding modifier back-to-back.
 */
export function rollWaveModifier(
  waveNum: number,
  lastModifierId: WaveModifierId | null,
  campaignModCount: number
): WaveModifierSpec | null {
  if (waveNum <= 1 || waveNum % 5 === 0) {
    return null;
  }

  let shouldTrigger = Math.random() < 0.65;

  // Guarantee at least 2 distinct Sky Events across Waves 2–4 of the opening campaign
  if (waveNum === 3 && campaignModCount === 0) {
    shouldTrigger = true;
  } else if (waveNum === 4 && campaignModCount < 2) {
    shouldTrigger = true;
  }

  if (!shouldTrigger) {
    return null;
  }

  const candidates = ALL_WAVE_MODIFIER_IDS.filter((id) => id !== lastModifierId);
  const picked = candidates[Math.floor(Math.random() * candidates.length)];
  return WAVE_MODIFIERS[picked];
}

export interface WaveModifierContext {
  world: EngineWorldState;
  spawnEnemy: (
    kind: EnemyKind,
    isElite?: boolean,
    edge?: SpawnEdge,
    forcedPos?: { x: number; y: number }
  ) => void;
  spawnModifierBonusCrate: (x: number, y: number, label?: string) => void;
  damagePlayer: (
    rawDamage: number,
    enemyAccuracy: number,
    isHeavy: boolean,
    isBoss: boolean
  ) => void;
}

/**
 * Self-contained Sky Event / Wave Modifier lifecycle handler.
 * Adding a new Sky Event requires only registering its metadata in WAVE_MODIFIERS
 * and adding one handler entry to WAVE_MODIFIER_HANDLERS.
 */
export interface WaveModifierHandler {
  spec: WaveModifierSpec;
  alertTone: 'event' | 'treasure' | 'swarm';
  /**
   * Initializes modifier-specific runtime state at wave start.
   * Return true if the handler fully populated `world.waveSpawnQueue` (e.g., Hold the Line);
   * return false to use the standard scaled wave queue.
   */
  setupWave: (ctx: WaveModifierContext, waveNum: number) => boolean;
  /** Optional custom elite index selection for standard scaled queues. */
  selectEliteIndices?: (waveNum: number, scaledCount: number) => Set<number>;
  /** Optional spawn edge picker for standard scaled queues. */
  pickSpawnEdge?: () => SpawnEdge;
  /**
   * Optional intercept when popping a queued spawn entry.
   * Return true if the handler deferred/replaced the spawn (e.g., Swarm edge telegraph).
   */
  onQueuePop?: (ctx: WaveModifierContext, entry: WaveSpawnEntry) => boolean;
  /** Per-frame update for modifier hazards, beacons, or delayed spawns. */
  update: (ctx: WaveModifierContext, dt: number) => void;
  /** Whether the modifier still has an unresolved objective/telegraph blocking wave clear. */
  isBlockingWaveClear: (world: EngineWorldState) => boolean;
  /** Builds the live HUD badge/progress snapshot for HudOverlay. */
  getHudInfo: (world: EngineWorldState) => WaveModifierHudInfo;
  /** Renders modifier ground/sky-plane telegraphs strictly beneath enemies & bullets. */
  renderUnderLayer?: (world: EngineWorldState, ctx: CanvasRenderingContext2D) => void;
}

function pickSafeSwarmSpawnPoint(
  world: EngineWorldState,
  edge: SpawnEdge
): { x: number; y: number } {
  const p = world.player;
  let best = { x: WORLD_W * 0.5, y: -38 };
  let bestDistSq = -1;

  // Sample candidate edge positions and enforce a fair >=220px buffer from Barnaby
  for (let attempt = 0; attempt < 8; attempt += 1) {
    let cx = 0;
    let cy = 0;
    if (edge === 'top') {
      cx = 120 + Math.random() * (WORLD_W - 240);
      cy = -38;
    } else if (edge === 'left') {
      cx = -38;
      cy = 96 + Math.random() * (WORLD_H - 200);
    } else if (edge === 'right') {
      cx = WORLD_W + 38;
      cy = 96 + Math.random() * (WORLD_H - 200);
    } else {
      cx = 120 + Math.random() * (WORLD_W - 240);
      cy = WORLD_H + 38;
    }
    const dSq = (cx - p.x) * (cx - p.x) + (cy - p.y) * (cy - p.y);
    if (dSq >= 220 * 220) {
      return { x: cx, y: cy };
    }
    if (dSq > bestDistSq) {
      bestDistSq = dSq;
      best = { x: cx, y: cy };
    }
  }
  return best;
}

const holdTheLineHandler: WaveModifierHandler = {
  spec: WAVE_MODIFIERS.hold_the_line,
  alertTone: 'event',

  setupWave({ world }, waveNum) {
    // Anchor Airspace Beacon in the lower-middle dodgeable sky pocket
    world.holdZone = {
      x: WORLD_W * 0.5 + (Math.random() - 0.5) * 180,
      y: WORLD_H * 0.58 + (Math.random() - 0.5) * 44,
      radius: 158,
      progress: 0,
      isPlayerInside: false,
      completed: false,
      intensityTier: 1,
      reinforceTimer: 2.3,
      eliteSpawnedForTier3: false,
    };
    // Small opening skirmish; reinforcement director escalates while beacon < 100%
    const introCount = 4;
    for (let i = 0; i < introCount; i += 1) {
      world.waveSpawnQueue.push({
        kind: i === introCount - 1 && waveNum >= 2 ? 'calico_bomber' : 'tabby_scout',
        delay: i === 0 ? 0.5 : 0.75,
        isElite: false,
      });
    }
    return true;
  },

  update(ctx, dt) {
    const { world } = ctx;
    const hz = world.holdZone;
    if (!hz) return;

    const dx = world.player.x - hz.x;
    const dy = world.player.y - hz.y;
    hz.isPlayerInside = dx * dx + dy * dy <= hz.radius * hz.radius;

    if (!hz.completed) {
      if (hz.isPlayerInside) {
        // 18 seconds cumulative hold time to reach 100%; pauses cleanly when outside
        hz.progress = Math.min(1, hz.progress + dt / 18.0);
      }

      const nextTier: 1 | 2 | 3 =
        hz.progress >= 0.67 ? 3 : hz.progress >= 0.34 ? 2 : 1;
      if (nextTier !== hz.intensityTier) {
        hz.intensityTier = nextTier;
        spawnFloatingText(
          world,
          hz.x,
          hz.y - hz.radius - 14,
          `INTENSITY TIER ${nextTier}`,
          nextTier === 3 ? '#FB7185' : '#F5B041',
          1.15
        );
      }

      // Escalating reinforcement trickle capped so combat stays intense and fair
      hz.reinforceTimer -= dt;
      const maxActive = 5 + hz.intensityTier * 2;
      if (hz.reinforceTimer <= 0) {
        if (world.enemies.length < maxActive) {
          const burst = hz.intensityTier === 3 ? 2 : 1;
          for (let b = 0; b < burst; b += 1) {
            const r = Math.random();
            let kind: EnemyKind = 'tabby_scout';
            if (world.wave >= 3 && r > 0.78) kind = 'siamese_sniper';
            else if (world.wave >= 2 && r > 0.56) kind = 'calico_bomber';

            let spawnElite = false;
            if (hz.intensityTier === 3 && !hz.eliteSpawnedForTier3) {
              spawnElite = true;
              hz.eliteSpawnedForTier3 = true;
            } else if (hz.intensityTier >= 2 && Math.random() < 0.14) {
              spawnElite = true;
            }
            ctx.spawnEnemy(kind, spawnElite, 'top');
          }
        }
        hz.reinforceTimer =
          hz.intensityTier === 1 ? 2.45 : hz.intensityTier === 2 ? 1.8 : 1.3;
      }

      if (hz.progress >= 1) {
        hz.completed = true;
        world.waveSpawnQueue = [];
        spawnBlastRing(world, hz.x, hz.y, hz.radius * 1.15, '#34D399', true);
        soundEngine.playBeaconSecured();
        world.modifierClearCrateAwarded = true;
        ctx.spawnModifierBonusCrate(hz.x, hz.y, 'LINE HELD — CACHE DROPPED!');
        world.waveClearGraceSec = Math.max(world.waveClearGraceSec, 3.2);
      }
    }
  },

  isBlockingWaveClear(world) {
    return Boolean(world.holdZone && !world.holdZone.completed);
  },

  getHudInfo(world) {
    const mod = this.spec;
    const hz = world.holdZone;
    if (!hz) {
      return {
        id: mod.id,
        name: mod.name,
        shortRule: mod.shortRule,
        lootSummary: mod.lootSummary,
        accentHex: mod.accentHex,
      };
    }
    return {
      id: mod.id,
      name: mod.name,
      shortRule: mod.shortRule,
      lootSummary: mod.lootSummary,
      accentHex: mod.accentHex,
      progress: hz.progress,
      statusLabel: hz.completed
        ? 'SECURED'
        : hz.isPlayerInside
          ? 'HOLDING'
          : 'PAUSED',
      intensityTier: hz.intensityTier,
    };
  },

  renderUnderLayer(world, ctx) {
    const hz = world.holdZone;
    if (!hz) return;

    const activeColor = hz.completed
      ? '#34D399'
      : hz.isPlayerInside
        ? '#34D399'
        : '#F59E0B';

    ctx.save();
    ctx.translate(hz.x, hz.y);

    // Subtle tinted floor wash inside the zone
    const wash = ctx.createRadialGradient(0, 0, 12, 0, 0, hz.radius);
    wash.addColorStop(
      0,
      hz.isPlayerInside || hz.completed
        ? 'rgba(52, 211, 153, 0.14)'
        : 'rgba(245, 158, 11, 0.08)'
    );
    wash.addColorStop(1, 'rgba(13, 21, 38, 0.02)');
    ctx.fillStyle = wash;
    ctx.beginPath();
    ctx.arc(0, 0, hz.radius, 0, Math.PI * 2);
    ctx.fill();

    // Outer antique brass compass ring
    ctx.strokeStyle =
      hz.isPlayerInside || hz.completed
        ? 'rgba(52, 211, 153, 0.55)'
        : 'rgba(212, 160, 72, 0.45)';
    ctx.lineWidth = 2;
    ctx.setLineDash(hz.isPlayerInside || hz.completed ? [] : [10, 8]);
    ctx.beginPath();
    ctx.arc(0, 0, hz.radius, 0, Math.PI * 2);
    ctx.stroke();
    ctx.setLineDash([]);

    // Radial progress arc (top 12 o'clock clockwise)
    if (hz.progress > 0) {
      ctx.strokeStyle = activeColor;
      ctx.lineWidth = 5;
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.arc(
        0,
        0,
        hz.radius - 6,
        -Math.PI / 2,
        -Math.PI / 2 + Math.PI * 2 * Math.min(1, hz.progress)
      );
      ctx.stroke();
    }

    // Rotating brass compass ticks
    ctx.save();
    ctx.rotate(world.totalTime * (hz.isPlayerInside ? 0.55 : 0.14));
    ctx.strokeStyle = 'rgba(212, 160, 72, 0.35)';
    ctx.lineWidth = 1.4;
    for (let t = 0; t < 8; t += 1) {
      const a = (t / 8) * Math.PI * 2;
      ctx.beginPath();
      ctx.moveTo(Math.cos(a) * (hz.radius - 16), Math.sin(a) * (hz.radius - 16));
      ctx.lineTo(Math.cos(a) * (hz.radius - 24), Math.sin(a) * (hz.radius - 24));
      ctx.stroke();
    }
    ctx.restore();

    // Non-color-only zone status label at bottom of compass ring
    ctx.font = '600 11px "JetBrains Mono", monospace';
    ctx.textAlign = 'center';
    ctx.fillStyle = activeColor;
    const pct = Math.round(hz.progress * 100);
    const statusText = hz.completed
      ? 'BEACON SECURED · 100%'
      : hz.isPlayerInside
        ? `HOLDING · ${pct}%`
        : `ENTER BEACON · ${pct}%`;
    ctx.fillText(statusText, 0, hz.radius - 20);

    ctx.restore();
  },
};

const treasureCatModifierHandler: WaveModifierHandler = {
  spec: WAVE_MODIFIERS.treasure_cat,
  alertTone: 'treasure',

  setupWave({ world }) {
    world.treasureTracker = {
      spawned: false,
      spawnDelay: 2.1,
      dir: Math.random() < 0.5 ? 1 : -1,
      status: 'incoming',
    };
    return false;
  },

  update(ctx, dt) {
    const { world } = ctx;
    if (world.treasureTracker && !world.treasureTracker.spawned) {
      world.treasureTracker.spawnDelay -= dt;
      if (world.treasureTracker.spawnDelay <= 0) {
        world.treasureTracker.spawned = true;
        world.treasureTracker.status = 'active';
        ctx.spawnEnemy('treasure_cat', false, 'top');
        soundEngine.playWaveModifierAlert('treasure');
        spawnFloatingText(
          world,
          WORLD_W * 0.5,
          122,
          world.treasureTracker.dir > 0
            ? 'GILDED PERSIAN ENTERING LEFT →'
            : '← GILDED PERSIAN ENTERING RIGHT',
          '#FDE047',
          1.22
        );
      }
    }
  },

  isBlockingWaveClear(world) {
    return Boolean(world.treasureTracker && !world.treasureTracker.spawned);
  },

  getHudInfo(world) {
    const mod = this.spec;
    const tracker = world.treasureTracker;
    if (!tracker) {
      return {
        id: mod.id,
        name: mod.name,
        shortRule: mod.shortRule,
        lootSummary: mod.lootSummary,
        accentHex: mod.accentHex,
      };
    }

    const tcat = world.enemies.find((e) => e.kind === 'treasure_cat');
    const status = tracker.status;
    let etaSec: number | undefined;
    if (tcat) {
      const dir = tcat.treasureDir ?? 1;
      const distLeft =
        dir > 0 ? Math.max(0, WORLD_W + 64 - tcat.x) : Math.max(0, tcat.x + 64);
      etaSec = Math.max(1, Math.ceil(distLeft / 54));
    }

    return {
      id: mod.id,
      name: mod.name,
      shortRule: mod.shortRule,
      lootSummary: mod.lootSummary,
      accentHex: mod.accentHex,
      statusLabel:
        status === 'incoming'
          ? 'INCOMING'
          : status === 'active'
            ? 'INTERCEPT'
            : status === 'defeated'
              ? 'SPOILS DROPPED'
              : 'ESCAPED',
      treasureCatHpPct: tcat
        ? Math.max(0, Math.ceil((tcat.hp / tcat.maxHp) * 100))
        : undefined,
      treasureCatDir: tracker.dir,
      treasureCatEtaSec: etaSec,
    };
  },
};

const swarmModifierHandler: WaveModifierHandler = {
  spec: WAVE_MODIFIERS.swarm,
  alertTone: 'swarm',

  setupWave() {
    return false;
  },

  pickSpawnEdge(): SpawnEdge {
    const r = Math.random();
    if (r < 0.3) return 'top';
    if (r < 0.58) return 'left';
    if (r < 0.86) return 'right';
    return 'bottom';
  },

  onQueuePop({ world }, entry) {
    const edge = entry.edge ?? 'top';
    const pos = pickSafeSwarmSpawnPoint(world, edge);
    world.swarmWarnings.push({
      edge,
      x: pos.x,
      y: pos.y,
      kind: entry.kind,
      isElite: Boolean(entry.isElite),
      timer: 0.9,
      maxTimer: 0.9,
    });
    return true;
  },

  update(ctx, dt) {
    const { world } = ctx;
    for (let i = world.swarmWarnings.length - 1; i >= 0; i -= 1) {
      const w = world.swarmWarnings[i];
      w.timer -= dt;
      if (w.timer <= 0) {
        ctx.spawnEnemy(w.kind, w.isElite, w.edge, { x: w.x, y: w.y });
        world.swarmWarnings.splice(i, 1);
      }
    }
  },

  isBlockingWaveClear(world) {
    return world.swarmWarnings.length > 0;
  },

  getHudInfo() {
    const mod = this.spec;
    return {
      id: mod.id,
      name: mod.name,
      shortRule: mod.shortRule,
      lootSummary: mod.lootSummary,
      accentHex: mod.accentHex,
    };
  },

  renderUnderLayer(world, ctx) {
    for (const w of world.swarmWarnings) {
      const pulse = 0.5 + 0.5 * Math.sin(world.totalTime * 18);
      let wx = Math.max(24, Math.min(WORLD_W - 24, w.x));
      let wy = Math.max(24, Math.min(WORLD_H - 24, w.y));
      let rot = Math.PI / 2;
      if (w.edge === 'top') {
        wy = 22;
        rot = Math.PI / 2;
      } else if (w.edge === 'bottom') {
        wy = WORLD_H - 22;
        rot = -Math.PI / 2;
      } else if (w.edge === 'left') {
        wx = 22;
        rot = 0;
      } else {
        wx = WORLD_W - 22;
        rot = Math.PI;
      }

      ctx.save();
      ctx.translate(wx, wy);
      ctx.rotate(rot);
      ctx.fillStyle = w.isElite
        ? `rgba(245, 158, 11, ${0.55 + pulse * 0.4})`
        : `rgba(251, 113, 133, ${0.5 + pulse * 0.42})`;
      ctx.strokeStyle = '#FFFBEB';
      ctx.lineWidth = 1.4;
      ctx.beginPath();
      ctx.moveTo(11, 0);
      ctx.lineTo(-7, -9);
      ctx.lineTo(-3, 0);
      ctx.lineTo(-7, 9);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      ctx.restore();
    }
  },
};

const aceSquadronModifierHandler: WaveModifierHandler = {
  spec: WAVE_MODIFIERS.ace_squadron,
  alertTone: 'event',

  setupWave() {
    return false;
  },

  selectEliteIndices(waveNum, scaledCount) {
    const eliteIndices = new Set<number>();
    const targetElites = waveNum >= 4 ? 3 : 2;
    for (let eIdx = 0; eIdx < targetElites; eIdx += 1) {
      const slot = Math.min(
        scaledCount - 1,
        Math.max(1, Math.round(((eIdx + 1) / (targetElites + 1)) * scaledCount))
      );
      eliteIndices.add(slot);
    }
    return eliteIndices;
  },

  update() {
    // No ongoing timer hazards; Ace Squadron operates through extra Elite spawns
  },

  isBlockingWaveClear() {
    return false;
  },

  getHudInfo(world) {
    const mod = this.spec;
    const elitesLeft =
      world.enemies.filter((e) => e.isElite).length +
      world.waveSpawnQueue.filter((q) => q.isElite).length;
    return {
      id: mod.id,
      name: mod.name,
      shortRule: mod.shortRule,
      lootSummary: mod.lootSummary,
      accentHex: mod.accentHex,
      statusLabel: elitesLeft > 0 ? `${elitesLeft} Elites Left` : 'Elites Cleared',
    };
  },
};

const flakBarrageModifierHandler: WaveModifierHandler = {
  spec: WAVE_MODIFIERS.flak_barrage,
  alertTone: 'event',

  setupWave({ world }) {
    world.flakCooldown = 2.3;
    return false;
  },

  update(ctx, dt) {
    const { world } = ctx;
    const combatActive = world.enemies.length > 0 || world.waveSpawnQueue.length > 0;
    if (combatActive) {
      world.flakCooldown -= dt;
      if (world.flakCooldown <= 0) {
        const ringCount = world.wave >= 4 ? 3 : 2;
        const placed: Array<{ x: number; y: number }> = [];
        for (let r = 0; r < ringCount; r += 1) {
          let fx = 120 + Math.random() * (WORLD_W - 240);
          let fy = 120 + Math.random() * (WORLD_H - 220);
          if (r === 0) {
            // First ring loosely brackets Barnaby's area with generous dodge margin
            const ang = Math.random() * Math.PI * 2;
            const dist = 36 + Math.random() * 64;
            fx = Math.max(
              100,
              Math.min(WORLD_W - 100, world.player.x + Math.cos(ang) * dist)
            );
            fy = Math.max(
              100,
              Math.min(WORLD_H - 96, world.player.y + Math.sin(ang) * dist)
            );
          } else {
            for (let tries = 0; tries < 6; tries += 1) {
              const tx = 110 + Math.random() * (WORLD_W - 220);
              const ty = 120 + Math.random() * (WORLD_H - 210);
              const farEnough = placed.every(
                (pt) => Math.hypot(tx - pt.x, ty - pt.y) >= 165
              );
              if (farEnough) {
                fx = tx;
                fy = ty;
                break;
              }
            }
          }
          placed.push({ x: fx, y: fy });
          world.flakZones.push({
            x: fx,
            y: fy,
            radius: 74,
            age: 0,
            duration: 1.55,
          });
        }
        world.flakCooldown = Math.max(2.75, 3.5 - world.wave * 0.06);
      }
    }

    for (let i = world.flakZones.length - 1; i >= 0; i -= 1) {
      const z = world.flakZones[i];
      z.age += dt;
      if (z.age >= z.duration) {
        world.flakZones.splice(i, 1);
        spawnBlastRing(world, z.x, z.y, z.radius, '#F97316', false);
        spawnExplosionParticles(world, z.x, z.y, '#FB923C', 16);
        soundEngine.playFlakDetonate();
        world.shakeMagnitude = Math.max(world.shakeMagnitude, 3.6);

        if (world.player.invulnTimer <= 0) {
          const dist = Math.hypot(world.player.x - z.x, world.player.y - z.y);
          if (dist <= z.radius + PLAYER_HITBOX_RADIUS * 0.6) {
            const waveLv = getEnemyLevel(world.wave, false, false);
            const atk = getScaledEnemyAttack('calico_bomb', waveLv, false);
            ctx.damagePlayer(atk.damage, atk.accuracy, atk.isHeavy, false);
          }
        }
      }
    }
  },

  isBlockingWaveClear() {
    return false;
  },

  getHudInfo(world) {
    const mod = this.spec;
    return {
      id: mod.id,
      name: mod.name,
      shortRule: mod.shortRule,
      lootSummary: mod.lootSummary,
      accentHex: mod.accentHex,
      statusLabel:
        world.flakZones.length > 0 ? `${world.flakZones.length} Incoming` : undefined,
    };
  },

  renderUnderLayer(world, ctx) {
    for (const z of world.flakZones) {
      const t = Math.max(0, Math.min(1, z.age / z.duration));
      ctx.save();
      ctx.translate(z.x, z.y);

      // Soft crimson danger area
      ctx.fillStyle = `rgba(249, 115, 22, ${0.08 + t * 0.14})`;
      ctx.beginPath();
      ctx.arc(0, 0, z.radius, 0, Math.PI * 2);
      ctx.fill();

      // Expanding inner detonation fuse circle
      ctx.fillStyle = `rgba(251, 54, 64, ${0.12 + t * 0.24})`;
      ctx.beginPath();
      ctx.arc(0, 0, z.radius * t, 0, Math.PI * 2);
      ctx.fill();

      // Outer dashed crosshair perimeter
      ctx.strokeStyle = t > 0.72 ? '#FB3640' : 'rgba(249, 115, 22, 0.85)';
      ctx.lineWidth = t > 0.72 ? 2.5 : 1.8;
      ctx.setLineDash([7, 5]);
      ctx.beginPath();
      ctx.arc(0, 0, z.radius, 0, Math.PI * 2);
      ctx.stroke();
      ctx.setLineDash([]);

      // Rotating vintage flak rangefinder reticle ticks
      ctx.rotate(world.totalTime * 1.4);
      ctx.strokeStyle = 'rgba(254, 215, 170, 0.65)';
      ctx.lineWidth = 1.4;
      for (let k = 0; k < 4; k += 1) {
        const a = (k / 4) * Math.PI * 2;
        ctx.beginPath();
        ctx.moveTo(Math.cos(a) * (z.radius - 10), Math.sin(a) * (z.radius - 10));
        ctx.lineTo(Math.cos(a) * (z.radius + 4), Math.sin(a) * (z.radius + 4));
        ctx.stroke();
      }
      ctx.restore();
    }
  },
};

export const WAVE_MODIFIER_HANDLERS: Record<WaveModifierId, WaveModifierHandler> = {
  hold_the_line: holdTheLineHandler,
  treasure_cat: treasureCatModifierHandler,
  swarm: swarmModifierHandler,
  ace_squadron: aceSquadronModifierHandler,
  flak_barrage: flakBarrageModifierHandler,
};

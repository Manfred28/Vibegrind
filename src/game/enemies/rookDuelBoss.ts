import { soundEngine } from '../audio';
import { getScaledEnemyAttack } from '../defenseCompiler';
import { ALL_SPAWN_EDGES, isEdgeOpen, pickSafeEdgeSpawnPoint } from '../engine/spawnDirector';
import {
  clearEnemyBulletsNear,
  ENEMY_BULLET_RADII,
  spawnBlastRing,
  spawnEnemyBullet,
  spawnExplosionParticles,
  spawnFloatingText,
  spawnParticle,
  WORLD_H,
  WORLD_W,
} from '../engineState';
import type {
  EngineWorldState,
  EnemyUnit,
  RookDecoyCrate,
  RookDuelState,
  RookLane,
  SpawnEdge,
} from '../engineState';
import { ENEMY_DROP_RATES } from '../progression';
import {
  computeHitJolt,
  computeRecoilKinematics,
  computeSpawnScale,
  drawBossPhaseDamageOverlay,
} from '../unitAnimations';
import { drawUnitSpriteWithFlash, hasOtherLivingBoss, spawnCanonicalBossSpoils, updateBossAimAxis } from './shared';
import type { EnemyArchetypeHandler } from './types';

/**
 * Rook Calloway's *Sable Lurcher* (`boss_rook`): the "Calloway's Ante" duel (Phase 5,
 * BOUNTY_FORGE_WORKSHOP.md §5.3 / §0.3). The first boss that is NOT top-anchored: he prowls a
 * ring around the arena and dives in from any open edge, announced by spawn-director-style
 * edge chevrons.
 *
 * Phases (66% / 33%):
 *  1. **Dive & snatch**: tosses decoy crates onto Barnaby's position, then dives through them
 *     from the far edge; each crate bursts into a ring of brass when he snatches it.
 *  2. **Strafing runs**: three parallel lanes centred on the tracked bearing (`bossAimAxis`),
 *     telegraphed, then raked one after another. The gaps between lanes are always clear.
 *  3. **Last ante**: three-dive decoy chains and two-lane strafes with five-card fans between.
 *
 * Fairness contract (verified by `scripts/bossAudit.ts`):
 *  - One threat pattern at a time: card volleys pause during dives and strafes, so a dive line
 *    and a lane never overlap; lanes always leave >= 140px gaps and the arena outside them open.
 *  - Every dive entry is the open edge farthest from Barnaby (>= 360px away, the spawn
 *    director's 220px safe-entry rule with margin) and shows a 0.7–0.9s chevron + line.
 *  - While repositioning off-screen Rook is intangible (`rook.intangible`), so he never rams
 *    Barnaby on an untelegraphed path.
 *  - Phase shifts open a 1.1s lull; every attack cycle ends with a >= 0.8s breather.
 *  - Death clears his bullets, crates and lanes (all held on the unit; no world hazards).
 */

/** "Calloway's Ante" step 1: Rook as the Stalker Hunt ace (warps out like any stalker). */
export const ROOK_STALKER_HP_SCALE = 0.45;

/** "Calloway's Ante" step 2: boosted snatch aggression for the `bounty_rival` raid. */
export const ROOK_RAID_TUNING = {
  escapeSec: 22,
  hpMult: 1.4,
  firstVolleySec: 1.1,
  volleySec: 1.55,
  speedMult: 1.22,
} as const;

const EDGE_OUT = 70;
export const ROOK_LANE_HALF_WIDTH = 46;
const LANE_HALF_WIDTH = ROOK_LANE_HALF_WIDTH;
export const ROOK_LANE_SPACING = 220;
const LANE_SPACING = ROOK_LANE_SPACING;
const DIVE_SPEED = 1180;
const STRAFE_SPEED = 1420;
const REPOSITION_SPEED = 1800;

interface PhaseTuning {
  tellSec: number;
  laneTellSec: number;
  prowlSec: number;
  volleySec: number;
  cards: number;
  diveChain: number;
  lanes: number;
  decoys: boolean;
  lullSec: number;
  pattern: ReadonlyArray<'dive' | 'lanes' | 'lull'>;
}

const PHASES: Record<1 | 2 | 3, PhaseTuning> = {
  1: {
    tellSec: 0.9,
    laneTellSec: 1.0,
    prowlSec: 2.0,
    volleySec: 1.5,
    cards: 3,
    diveChain: 2,
    lanes: 3,
    decoys: true,
    lullSec: 0.95,
    pattern: ['dive', 'dive', 'lull'],
  },
  2: {
    tellSec: 0.8,
    laneTellSec: 1.0,
    prowlSec: 1.8,
    volleySec: 1.4,
    cards: 3,
    diveChain: 1,
    lanes: 3,
    decoys: false,
    lullSec: 0.9,
    pattern: ['lanes', 'dive', 'lull'],
  },
  3: {
    tellSec: 0.75,
    laneTellSec: 0.85,
    prowlSec: 1.3,
    volleySec: 1.15,
    cards: 5,
    diveChain: 3,
    lanes: 2,
    decoys: true,
    lullSec: 0.85,
    pattern: ['dive', 'lanes', 'lull'],
  },
};

interface Rect {
  minX: number;
  maxX: number;
  minY: number;
  maxY: number;
}

function arenaRect(world: EngineWorldState): Rect {
  const ab = world.arenaBounds;
  return { minX: ab.minX, maxX: ab.maxX, minY: ab.minY, maxY: ab.maxY };
}

/** Distance along (dx,dy) (unit) from (px,py) until the ray leaves `r` grown by `pad`. */
function rayExitDistance(px: number, py: number, dx: number, dy: number, r: Rect, pad: number): number {
  let t = Number.POSITIVE_INFINITY;
  if (dx > 1e-6) t = Math.min(t, (r.maxX + pad - px) / dx);
  else if (dx < -1e-6) t = Math.min(t, (r.minX - pad - px) / dx);
  if (dy > 1e-6) t = Math.min(t, (r.maxY + pad - py) / dy);
  else if (dy < -1e-6) t = Math.min(t, (r.minY - pad - py) / dy);
  return Number.isFinite(t) ? Math.max(0, t) : 0;
}

function openEdges(world: EngineWorldState): SpawnEdge[] {
  const edges = ALL_SPAWN_EDGES.filter((edge) => isEdgeOpen(world, edge));
  return edges.length > 0 ? edges : ['left', 'right'];
}

function distToEdge(r: Rect, edge: SpawnEdge, x: number, y: number): number {
  if (edge === 'top') return y - r.minY;
  if (edge === 'bottom') return r.maxY - y;
  if (edge === 'left') return x - r.minX;
  return r.maxX - x;
}

/** The open edge farthest from Barnaby: dives always enter with the most warning distance. */
function pickFarEdge(world: EngineWorldState, rng: () => number): SpawnEdge {
  const r = arenaRect(world);
  const p = world.player;
  const edges = openEdges(world);
  let best = edges[0];
  let bestD = -1;
  for (const edge of edges) {
    // Small jitter so a centred Barnaby sees dives from every side, not just one.
    const d = distToEdge(r, edge, p.x, p.y) + rng() * 90;
    if (d > bestD) {
      bestD = d;
      best = edge;
    }
  }
  return best;
}

/** Off-screen entry point on `edge`, roughly level with Barnaby (± some angle). */
function edgeEntryPoint(world: EngineWorldState, edge: SpawnEdge, rng: () => number): { x: number; y: number } {
  const r = arenaRect(world);
  const p = world.player;
  const jitter = (rng() - 0.5) * 280;
  if (edge === 'top' || edge === 'bottom') {
    const x = Math.max(r.minX + 60, Math.min(r.maxX - 60, p.x + jitter));
    return { x, y: edge === 'top' ? r.minY - EDGE_OUT : r.maxY + EDGE_OUT };
  }
  const y = Math.max(r.minY + 60, Math.min(r.maxY - 60, p.y + jitter * 0.6));
  return { x: edge === 'left' ? r.minX - EDGE_OUT : r.maxX + EDGE_OUT, y };
}

function edgeOfPoint(r: Rect, x: number, y: number): SpawnEdge {
  const dl = Math.abs(x - r.minX);
  const dr = Math.abs(r.maxX - x);
  const dt = Math.abs(y - r.minY);
  const db = Math.abs(r.maxY - y);
  const m = Math.min(dl, dr, dt, db);
  if (m === dt) return 'top';
  if (m === db) return 'bottom';
  if (m === dl) return 'left';
  return 'right';
}

function createState(): RookDuelState {
  return {
    mode: 'enter',
    timer: 0.8,
    modeMax: 0.8,
    orbit: Math.random() * Math.PI * 2,
    divesLeft: 0,
    lanes: [],
    laneIndex: 0,
    laneT: 0,
    decoys: [],
    cycle: 0,
    volleyTimer: 0.9,
    intangible: false,
    tellSerial: 0,
  };
}

function ensureState(e: EnemyUnit): RookDuelState {
  if (!e.rook) e.rook = createState();
  return e.rook;
}

function prowlTarget(world: EngineWorldState, st: RookDuelState): { x: number; y: number } {
  const r = arenaRect(world);
  const cx = (r.minX + r.maxX) * 0.5;
  const cy = (r.minY + r.maxY) * 0.5;
  const rx = (r.maxX - r.minX) * 0.36;
  const ry = (r.maxY - r.minY) * 0.3;
  return { x: cx + Math.cos(st.orbit) * rx, y: cy + Math.sin(st.orbit) * ry };
}

function moveToward(e: EnemyUnit, tx: number, ty: number, speed: number, dt: number): number {
  const dx = tx - e.x;
  const dy = ty - e.y;
  const d = Math.hypot(dx, dy);
  if (d < 1) {
    e.vx = 0;
    e.vy = 0;
    return 0;
  }
  const step = Math.min(d, speed * dt);
  e.vx = (dx / d) * speed;
  e.vy = (dy / d) * speed;
  e.x += (dx / d) * step;
  e.y += (dy / d) * step;
  return d - step;
}

function isInside(world: EngineWorldState, x: number, y: number, pad = 20): boolean {
  const r = arenaRect(world);
  return x > r.minX + pad && x < r.maxX - pad && y > r.minY + pad && y < r.maxY - pad;
}

function fireCardVolley(e: EnemyUnit, world: EngineWorldState, cards: number): void {
  const aim = Math.atan2(world.player.y - e.y, world.player.x - e.x);
  const atk = getScaledEnemyAttack('rook_card', e.level);
  const spread = cards >= 5 ? 0.13 : 0.16;
  for (let i = 0; i < cards; i += 1) {
    const off = (i - (cards - 1) / 2) * spread;
    spawnEnemyBullet(
      world,
      e.x + Math.cos(aim) * 24,
      e.y + Math.sin(aim) * 24,
      aim + off,
      off === 0 ? 318 : 296,
      ENEMY_BULLET_RADII.magenta_needle,
      'magenta_needle',
      atk,
      4.2
    );
  }
  e.recoilTimer = 0.16;
}

function burstDecoy(world: EngineWorldState, e: EnemyUnit, crate: RookDecoyCrate): void {
  const atk = getScaledEnemyAttack('rook_card', e.level);
  const toward = Math.atan2(world.player.y - crate.y, world.player.x - crate.x);
  const spokes = e.phase === 3 ? 12 : 10;
  for (let s = 0; s < spokes; s += 1) {
    spawnEnemyBullet(
      world,
      crate.x,
      crate.y,
      toward + (s / spokes) * Math.PI * 2,
      165,
      ENEMY_BULLET_RADII.gold_coin,
      'gold_coin',
      atk,
      3.4
    );
  }
  spawnBlastRing(world, crate.x, crate.y, 54, '#FDE047', false);
  spawnExplosionParticles(world, crate.x, crate.y, '#F59E0B', 10);
  soundEngine.playCoinClink();
}

/** Starts a dive tell: picks the far edge, drops a decoy (phases 1 & 3) and draws the line. */
function beginDiveTell(e: EnemyUnit, world: EngineWorldState, st: RookDuelState, tune: PhaseTuning): void {
  const edge = pickFarEdge(world, Math.random);
  const a = edgeEntryPoint(world, edge, Math.random);
  const p = world.player;
  st.dive = { edge, ax: a.x, ay: a.y, bx: p.x, by: p.y, t: 0, dur: 1 };
  st.mode = 'dive_tell';
  st.timer = tune.tellSec;
  st.modeMax = tune.tellSec;
  st.intangible = true;
  st.tellSerial += 1;
  if (tune.decoys) {
    st.decoys.push({ x: p.x, y: p.y, fuse: tune.tellSec + 1.2, maxFuse: tune.tellSec + 1.2 });
  }
  recomputeDiveExit(world, st);
  soundEngine.playWarrantStamp();
}

/** Extends the dive line from the entry through the locked target to beyond the far side. */
function recomputeDiveExit(world: EngineWorldState, st: RookDuelState): void {
  const d = st.dive;
  if (!d) return;
  const decoy = st.decoys[st.decoys.length - 1];
  const tx = decoy ? decoy.x : world.player.x;
  const ty = decoy ? decoy.y : world.player.y;
  let dx = tx - d.ax;
  let dy = ty - d.ay;
  const len = Math.hypot(dx, dy) || 1;
  dx /= len;
  dy /= len;
  const r = arenaRect(world);
  const exit = rayExitDistance(tx, ty, dx, dy, r, EDGE_OUT);
  d.bx = tx + dx * exit;
  d.by = ty + dy * exit;
  d.dur = Math.max(0.35, Math.hypot(d.bx - d.ax, d.by - d.ay) / DIVE_SPEED);
}

/** Lanes parallel to the tracked bearing, the middle one (or one of two) through Barnaby. */
function buildLanes(e: EnemyUnit, world: EngineWorldState, count: number): RookLane[] {
  const axis = e.bossAimAxis ?? Math.atan2(world.player.y - e.y, world.player.x - e.x);
  const dx = Math.cos(axis);
  const dy = Math.sin(axis);
  const nx = -dy;
  const ny = dx;
  const r = arenaRect(world);
  const p = world.player;
  const lanes: RookLane[] = [];
  // Odd counts centre a lane on Barnaby; two lanes put him in the first with the gap beside it.
  const sideSign = Math.random() < 0.5 ? 1 : -1;
  for (let k = 0; k < count; k += 1) {
    const offset = count % 2 === 1 ? (k - (count - 1) / 2) * LANE_SPACING : k * LANE_SPACING * sideSign;
    const cx = p.x + nx * offset;
    const cy = p.y + ny * offset;
    const back = rayExitDistance(cx, cy, -dx, -dy, r, EDGE_OUT);
    const fwd = rayExitDistance(cx, cy, dx, dy, r, EDGE_OUT);
    // Alternate direction so the strafes snake back and forth across the arena.
    const flip = k % 2 === 1;
    const ax = cx - dx * back;
    const ay = cy - dy * back;
    const bx = cx + dx * fwd;
    const by = cy + dy * fwd;
    lanes.push(
      flip
        ? { ax: bx, ay: by, bx: ax, by: ay, halfWidth: LANE_HALF_WIDTH }
        : { ax, ay, bx, by, halfWidth: LANE_HALF_WIDTH }
    );
  }
  return lanes;
}

function beginLaneTell(e: EnemyUnit, world: EngineWorldState, st: RookDuelState, tune: PhaseTuning): void {
  st.lanes = buildLanes(e, world, tune.lanes);
  st.laneIndex = 0;
  st.laneT = 0;
  st.mode = 'lane_tell';
  st.timer = tune.laneTellSec;
  st.modeMax = tune.laneTellSec;
  st.intangible = true;
  st.tellSerial += 1;
  soundEngine.playWarrantStamp();
}

function startNextAttack(e: EnemyUnit, world: EngineWorldState, st: RookDuelState): void {
  const tune = PHASES[e.phase];
  const step = tune.pattern[st.cycle % tune.pattern.length];
  st.cycle += 1;
  if (step === 'lull') {
    e.bossLullTimer = tune.lullSec;
    st.mode = 'regroup';
    st.timer = tune.lullSec;
    st.modeMax = tune.lullSec;
    st.intangible = false;
    return;
  }
  if (step === 'dive') {
    st.divesLeft = tune.diveChain;
    beginDiveTell(e, world, st, tune);
    return;
  }
  beginLaneTell(e, world, st, tune);
}

function enterProwl(st: RookDuelState, tune: PhaseTuning): void {
  st.mode = 'prowl';
  st.timer = tune.prowlSec;
  st.modeMax = tune.prowlSec;
  st.intangible = false;
  st.volleyTimer = Math.min(st.volleyTimer, 0.55);
  st.dive = undefined;
  st.lanes = [];
}

export const bossRookHandler: EnemyArchetypeHandler = {
  kind: 'boss_rook',
  isBoss: true,
  usesFixedDropChance: true,
  dealsBodyCollisionDamage: true,
  getRadius: () => 34,
  getScoreValue: () => 4200,
  getBaseDropChance: () => ENEMY_DROP_RATES.boss_primary,
  getInitialFireCooldown: () => 1.0,

  initSpawn(ctx) {
    // Enters like a regular edge spawn (spawn-director safe point), never from the HUD corners.
    const edge = isEdgeOpen(ctx.world, ctx.edge) ? ctx.edge : openEdges(ctx.world)[0];
    const pos = ctx.forcedPos ?? pickSafeEdgeSpawnPoint(ctx.world, edge);
    return {
      x: pos.x,
      y: pos.y,
      vx: 0,
      vy: 0,
      targetX: WORLD_W * 0.5,
      targetY: WORLD_H * 0.5,
      bossStepIndex: 0,
      bossLullTimer: 0,
      bossSpecialChatterCount: 0,
      bossSpecialChatterCooldown: 0,
    };
  },

  update(e, ctx, dt) {
    const world = ctx.world;
    const st = ensureState(e);
    const hpRatio = e.hp / Math.max(1, e.maxHp);
    const nextPhase: 1 | 2 | 3 = hpRatio <= 0.33 ? 3 : hpRatio <= 0.66 ? 2 : 1;

    // Phase shift: drop whatever is in flight (crates fizzle, lanes clear) and regroup.
    if (nextPhase > e.phase) {
      e.phase = nextPhase;
      e.phaseShiftTimer = 1.05;
      e.bossLullTimer = 1.1;
      st.mode = 'regroup';
      st.timer = 1.1;
      st.modeMax = 1.1;
      st.intangible = false;
      st.dive = undefined;
      st.lanes = [];
      st.decoys = [];
      st.cycle = 0;
      st.divesLeft = 0;
      soundEngine.playBossHorn();
      world.shakeMagnitude = 10;
      spawnBlastRing(world, e.x, e.y, 120, '#F59E0B', false);
      spawnExplosionParticles(world, e.x, e.y, '#FDE047', 16);
      spawnFloatingText(
        world,
        e.x,
        e.y - 52,
        e.phase === 2 ? 'PHASE 2 · STRAFING RUNS' : 'PHASE 3 · LAST ANTE',
        '#FDE047',
        1.3
      );
    }

    const tune = PHASES[e.phase];
    updateBossAimAxis(e, world, dt);

    // Decoy crates tick on their own: a crate he never reaches bursts at the end of its fuse.
    for (let i = st.decoys.length - 1; i >= 0; i -= 1) {
      const c = st.decoys[i];
      c.fuse -= dt;
      if (c.fuse <= 0) {
        burstDecoy(world, e, c);
        st.decoys.splice(i, 1);
      }
    }

    // Breathing lull (phase shift or end of an attack cycle): drift back to the ring, no fire.
    if ((e.bossLullTimer ?? 0) > 0) {
      e.bossLullTimer = Math.max(0, (e.bossLullTimer ?? 0) - dt);
      const home = prowlTarget(world, st);
      moveToward(e, home.x, home.y, 340, dt);
      e.angle = Math.atan2(world.player.y - e.y, world.player.x - e.x);
      if ((e.bossLullTimer ?? 0) === 0) enterProwl(st, tune);
      return 'keep';
    }

    st.timer -= dt;
    // Rook only rams on his telegraphed runs (dives and strafes); prowling, regrouping and
    // repositioning never deal contact damage, so no ram is ever untelegraphed.
    st.intangible = st.mode !== 'dive' && st.mode !== 'strafe';

    switch (st.mode) {
      case 'enter':
      case 'regroup': {
        const home = prowlTarget(world, st);
        moveToward(e, home.x, home.y, 420, dt);
        e.angle = Math.atan2(world.player.y - e.y, world.player.x - e.x);
        if (st.timer <= 0) enterProwl(st, tune);
        break;
      }
      case 'prowl': {
        st.orbit += dt * 0.55 * (e.orbitDir || 1);
        const home = prowlTarget(world, st);
        moveToward(e, home.x, home.y, 300, dt);
        e.angle = Math.atan2(world.player.y - e.y, world.player.x - e.x);
        st.volleyTimer -= dt;
        if (st.volleyTimer <= 0 && isInside(world, e.x, e.y, 24)) {
          st.volleyTimer = tune.volleySec;
          fireCardVolley(e, world, tune.cards);
        }
        if (st.timer <= 0) startNextAttack(e, world, st);
        break;
      }
      case 'dive_tell': {
        const d = st.dive;
        if (!d) {
          enterProwl(st, tune);
          break;
        }
        // Slip out of the arena by the nearest edge, then reposition (intangible) to the entry.
        if (isInside(world, e.x, e.y, -30)) {
          const r = arenaRect(world);
          const edge = edgeOfPoint(r, e.x, e.y);
          const out = edge === 'top' ? { x: e.x, y: r.minY - EDGE_OUT } : edge === 'bottom' ? { x: e.x, y: r.maxY + EDGE_OUT } : edge === 'left' ? { x: r.minX - EDGE_OUT, y: e.y } : { x: r.maxX + EDGE_OUT, y: e.y };
          moveToward(e, out.x, out.y, REPOSITION_SPEED, dt);
        } else {
          e.x = d.ax;
          e.y = d.ay;
        }
        e.angle = Math.atan2(d.by - d.ay, d.bx - d.ax);
        if (st.timer <= 0) {
          e.x = d.ax;
          e.y = d.ay;
          d.t = 0;
          st.mode = 'dive';
          st.intangible = false;
          st.timer = d.dur;
          st.modeMax = d.dur;
          soundEngine.playBossHorn();
        }
        break;
      }
      case 'dive': {
        const d = st.dive;
        if (!d) {
          enterProwl(st, tune);
          break;
        }
        d.t = Math.min(d.dur, d.t + dt);
        const f = d.t / d.dur;
        const px = e.x;
        const py = e.y;
        e.x = d.ax + (d.bx - d.ax) * f;
        e.y = d.ay + (d.by - d.ay) * f;
        e.vx = (e.x - px) / Math.max(1e-4, dt);
        e.vy = (e.y - py) / Math.max(1e-4, dt);
        e.angle = Math.atan2(d.by - d.ay, d.bx - d.ax);
        if (Math.random() < dt * 30) {
          spawnParticle(world, e.x, e.y, -e.vx * 0.05, -e.vy * 0.05, 3.2, 0.32, '#1F1A17', 0.9, 'smoke');
        }
        // Snatch: diving through a crate bursts it.
        for (let i = st.decoys.length - 1; i >= 0; i -= 1) {
          const c = st.decoys[i];
          if (Math.hypot(c.x - e.x, c.y - e.y) < e.radius + 12) {
            burstDecoy(world, e, c);
            st.decoys.splice(i, 1);
          }
        }
        if (d.t >= d.dur) {
          st.divesLeft -= 1;
          if (st.divesLeft > 0) {
            beginDiveTell(e, world, st, tune);
          } else {
            st.dive = undefined;
            st.mode = 'regroup';
            st.timer = 0.75;
            st.modeMax = 0.75;
            st.intangible = false;
          }
        }
        break;
      }
      case 'lane_tell': {
        const lane = st.lanes[0];
        if (!lane) {
          enterProwl(st, tune);
          break;
        }
        if (isInside(world, e.x, e.y, -30)) {
          const r = arenaRect(world);
          const edge = edgeOfPoint(r, e.x, e.y);
          const out = edge === 'top' ? { x: e.x, y: r.minY - EDGE_OUT } : edge === 'bottom' ? { x: e.x, y: r.maxY + EDGE_OUT } : edge === 'left' ? { x: r.minX - EDGE_OUT, y: e.y } : { x: r.maxX + EDGE_OUT, y: e.y };
          moveToward(e, out.x, out.y, REPOSITION_SPEED, dt);
        } else {
          e.x = lane.ax;
          e.y = lane.ay;
        }
        e.angle = Math.atan2(lane.by - lane.ay, lane.bx - lane.ax);
        if (st.timer <= 0) {
          st.mode = 'strafe';
          st.intangible = false;
          st.laneIndex = 0;
          st.laneT = 0;
          e.x = lane.ax;
          e.y = lane.ay;
          st.timer = 99;
          soundEngine.playBossHorn();
        }
        break;
      }
      case 'strafe': {
        const lane = st.lanes[st.laneIndex];
        if (!lane) {
          st.lanes = [];
          st.mode = 'regroup';
          st.timer = 0.75;
          st.modeMax = 0.75;
          break;
        }
        const len = Math.max(1, Math.hypot(lane.bx - lane.ax, lane.by - lane.ay));
        const prevT = st.laneT;
        st.laneT = Math.min(1, st.laneT + (STRAFE_SPEED * dt) / len);
        const ux = (lane.bx - lane.ax) / len;
        const uy = (lane.by - lane.ay) / len;
        const px = e.x;
        const py = e.y;
        e.x = lane.ax + (lane.bx - lane.ax) * st.laneT;
        e.y = lane.ay + (lane.by - lane.ay) * st.laneT;
        e.vx = (e.x - px) / Math.max(1e-4, dt);
        e.vy = (e.y - py) / Math.max(1e-4, dt);
        e.angle = Math.atan2(uy, ux);
        // Rake the lane: three rows of short-lived needles (±28px, + needle radius + hitbox ≈ the 46px strip) fill the telegraph.
        const spacing = 30;
        const fromD = prevT * len;
        const toD = st.laneT * len;
        const atk = getScaledEnemyAttack('rook_strafe', e.level);
        for (let dist = Math.ceil(fromD / spacing) * spacing; dist <= toD; dist += spacing) {
          const sx = lane.ax + ux * dist;
          const sy = lane.ay + uy * dist;
          if (!isInside(world, sx, sy, -10)) continue;
          for (const row of [-28, 0, 28]) {
            spawnEnemyBullet(
              world,
              sx - uy * row,
              sy + ux * row,
              Math.atan2(uy, ux),
              18,
              ENEMY_BULLET_RADII.magenta_needle,
              'magenta_needle',
              atk,
              0.55
            );
          }
        }
        if (st.laneT >= 1) {
          st.laneIndex += 1;
          st.laneT = 0;
          const next = st.lanes[st.laneIndex];
          if (next) {
            e.x = next.ax;
            e.y = next.ay;
          }
        }
        break;
      }
      default:
        enterProwl(st, tune);
    }

    return 'keep';
  },

  onDeath(e, ctx) {
    const world = ctx.world;
    const otherBossAlive = hasOtherLivingBoss(world, e.id);
    world.hitstopTimer = 0.07;
    world.shakeMagnitude = 14;
    world.bossesDefeated += 1;
    if (e.rook) {
      e.rook.decoys = [];
      e.rook.lanes = [];
      e.rook.dive = undefined;
      e.rook.intangible = true;
    }
    if (!otherBossAlive) {
      clearEnemyBulletsNear(world, WORLD_W * 0.5, WORLD_H * 0.5, 2000);
    } else {
      clearEnemyBulletsNear(world, e.x, e.y, 260);
    }
    spawnExplosionParticles(world, e.x, e.y, '#F59E0B', 34);
    spawnExplosionParticles(world, e.x, e.y, '#1F1A17', 18);
    spawnBlastRing(world, e.x, e.y, 132, '#FDE047', true);
    spawnFloatingText(world, e.x, e.y - 24, 'ROOK FOLDS!', '#34D399', 1.42);

    spawnCanonicalBossSpoils(e, ctx, { dx: -26, dy: 12 }, { dx: 32, dy: 20 }, { dx: 0, dy: 48 }, true);

    if (!otherBossAlive) {
      world.bossLootWindowSec = 8.0;
      world.victoryEmittedForBoss = false;
      world.waveBannerText = 'Rook Folds — Scoop the Pot!';
      world.waveBannerTimer = 4.0;
    } else {
      world.waveBannerText = 'Rook Folds — Finish the Remaining Boss!';
      world.waveBannerTimer = 3.2;
    }
    return true;
  },

  drawUnderlay(ctx, e, totalTime) {
    const st = e.rook;
    if (!st) return;
    const pulse = 0.5 + 0.5 * Math.sin(totalTime * 18);

    // Decoy crates: brass strongbox crates with a shrinking fuse ring.
    for (const c of st.decoys) {
      const frac = Math.max(0, Math.min(1, c.fuse / Math.max(0.01, c.maxFuse)));
      ctx.save();
      ctx.translate(c.x, c.y);
      ctx.fillStyle = 'rgba(245, 158, 11, 0.16)';
      ctx.beginPath();
      ctx.arc(0, 0, 30, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = `rgba(253, 224, 71, ${(0.55 + pulse * 0.35).toFixed(2)})`;
      ctx.lineWidth = 2.4;
      ctx.beginPath();
      ctx.arc(0, 0, 30, -Math.PI / 2, -Math.PI / 2 + Math.PI * 2 * frac);
      ctx.stroke();
      ctx.fillStyle = '#7C4A12';
      ctx.strokeStyle = '#FDE68A';
      ctx.lineWidth = 1.6;
      ctx.fillRect(-11, -9, 22, 18);
      ctx.strokeRect(-11, -9, 22, 18);
      ctx.beginPath();
      ctx.moveTo(-11, -2);
      ctx.lineTo(11, -2);
      ctx.stroke();
      ctx.restore();
    }

    const drawChevron = (x: number, y: number, edge: SpawnEdge, frac: number) => {
      const r = { minX: 0, maxX: WORLD_W, minY: 0, maxY: WORLD_H };
      let wx = Math.max(r.minX + 26, Math.min(r.maxX - 26, x));
      let wy = Math.max(r.minY + 26, Math.min(r.maxY - 26, y));
      let rot = Math.PI / 2;
      if (edge === 'top') {
        wy = Math.max(26, Math.min(WORLD_H - 26, y + EDGE_OUT + 24));
        rot = Math.PI / 2;
      } else if (edge === 'bottom') {
        wy = Math.max(26, Math.min(WORLD_H - 26, y - EDGE_OUT - 24));
        rot = -Math.PI / 2;
      } else if (edge === 'left') {
        wx = Math.max(26, Math.min(WORLD_W - 26, x + EDGE_OUT + 24));
        rot = 0;
      } else {
        wx = Math.max(26, Math.min(WORLD_W - 26, x - EDGE_OUT - 24));
        rot = Math.PI;
      }
      const surge = (1 - frac) * 5;
      ctx.save();
      ctx.translate(wx, wy);
      ctx.rotate(rot);
      ctx.fillStyle = `rgba(245, 158, 11, ${0.2 + pulse * 0.2})`;
      ctx.beginPath();
      ctx.arc(surge * 0.4, 0, 18, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = `rgba(253, 224, 71, ${0.75 + pulse * 0.25})`;
      ctx.strokeStyle = '#0B111E';
      ctx.lineWidth = 2.4;
      ctx.beginPath();
      ctx.moveTo(14 + surge, 0);
      ctx.lineTo(-6 + surge, -11);
      ctx.lineTo(-1 + surge, 0);
      ctx.lineTo(-6 + surge, 11);
      ctx.closePath();
      ctx.stroke();
      ctx.fill();
      ctx.restore();
    };

    // Dive tell: chevron at the entry edge + the dive line through the locked target.
    if (st.mode === 'dive_tell' && st.dive) {
      const d = st.dive;
      const frac = Math.max(0, Math.min(1, st.timer / Math.max(0.01, st.modeMax)));
      const locked = frac < 0.4;
      ctx.save();
      ctx.strokeStyle = `rgba(253, 224, 71, ${(0.12 + (1 - frac) * 0.16).toFixed(2)})`;
      ctx.lineWidth = LANE_HALF_WIDTH * 2;
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.moveTo(d.ax, d.ay);
      ctx.lineTo(d.bx, d.by);
      ctx.stroke();
      ctx.strokeStyle = locked ? `rgba(254, 240, 138, ${(0.7 + pulse * 0.3).toFixed(2)})` : 'rgba(251, 191, 36, 0.6)';
      ctx.lineWidth = 2.4;
      ctx.setLineDash([16, 9]);
      ctx.lineDashOffset = -totalTime * 220;
      ctx.beginPath();
      ctx.moveTo(d.ax, d.ay);
      ctx.lineTo(d.bx, d.by);
      ctx.stroke();
      ctx.setLineDash([]);
      ctx.restore();
      drawChevron(d.ax, d.ay, d.edge, frac);
    }

    // Lane tell / strafe: translucent strips with dashed borders; the active lane glows.
    if ((st.mode === 'lane_tell' || st.mode === 'strafe') && st.lanes.length > 0) {
      const frac = st.mode === 'lane_tell' ? Math.max(0, Math.min(1, st.timer / Math.max(0.01, st.modeMax))) : 0;
      st.lanes.forEach((lane, idx) => {
        if (st.mode === 'strafe' && idx < st.laneIndex) return;
        const active = st.mode === 'strafe' && idx === st.laneIndex;
        const len = Math.max(1, Math.hypot(lane.bx - lane.ax, lane.by - lane.ay));
        const nx = -(lane.by - lane.ay) / len;
        const ny = (lane.bx - lane.ax) / len;
        ctx.save();
        ctx.strokeStyle = active
          ? `rgba(244, 63, 94, ${(0.28 + pulse * 0.12).toFixed(2)})`
          : `rgba(251, 113, 133, ${(0.1 + (1 - frac) * 0.14).toFixed(2)})`;
        ctx.lineWidth = lane.halfWidth * 2;
        ctx.beginPath();
        ctx.moveTo(lane.ax, lane.ay);
        ctx.lineTo(lane.bx, lane.by);
        ctx.stroke();
        ctx.strokeStyle = active ? 'rgba(254, 205, 211, 0.9)' : `rgba(253, 164, 175, ${(0.45 + pulse * 0.3).toFixed(2)})`;
        ctx.lineWidth = 1.8;
        ctx.setLineDash([12, 8]);
        ctx.lineDashOffset = -totalTime * 160;
        for (const side of [-1, 1]) {
          ctx.beginPath();
          ctx.moveTo(lane.ax + nx * lane.halfWidth * side, lane.ay + ny * lane.halfWidth * side);
          ctx.lineTo(lane.bx + nx * lane.halfWidth * side, lane.by + ny * lane.halfWidth * side);
          ctx.stroke();
        }
        ctx.setLineDash([]);
        ctx.restore();
        if (st.mode === 'lane_tell') {
          const r = { minX: 0, maxX: WORLD_W, minY: 0, maxY: WORLD_H };
          drawChevron(lane.ax, lane.ay, edgeOfPoint(r, lane.ax, lane.ay), frac);
        }
      });
    }
  },

  drawSprite(ctx, e, sprite, _flash, totalTime) {
    const st = e.rook;
    const aspect = sprite.height / sprite.width;
    const drawH = 132;
    const drawW = drawH / aspect;
    const spawnS = computeSpawnScale(e);
    const rec = computeRecoilKinematics(e, 6.5);
    const hit = computeHitJolt(e);
    const diving = st?.mode === 'dive' || st?.mode === 'strafe';

    // Black-lacquer racer aura (the Sable Lurcher) with a gilt trim ring.
    ctx.save();
    const aura = ctx.createRadialGradient(0, 0, 10, 0, 0, 70);
    aura.addColorStop(0, `rgba(17, 12, 10, ${diving ? 0.65 : 0.45})`);
    aura.addColorStop(1, 'rgba(0, 0, 0, 0)');
    ctx.fillStyle = aura;
    ctx.beginPath();
    ctx.arc(0, 0, 70, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = e.phase === 3 ? 'rgba(244, 63, 94, 0.85)' : 'rgba(253, 224, 71, 0.75)';
    ctx.lineWidth = 2.2;
    ctx.beginPath();
    ctx.arc(0, 0, 46 + Math.sin(totalTime * 6) * 2, 0, Math.PI * 2);
    ctx.stroke();
    ctx.restore();

    ctx.rotate(e.angle - Math.PI / 2);
    ctx.translate(hit.jitterX, rec.kickY);
    const stretch = diving ? 1.12 : 1;
    ctx.scale(spawnS * rec.scaleX * hit.scaleX / stretch, spawnS * rec.scaleY * hit.scaleY * stretch);
    const ox = -drawW * sprite.pivotX;
    const oy = -drawH * sprite.pivotY;
    ctx.filter = 'saturate(0.35) brightness(0.62) contrast(1.25)';
    drawUnitSpriteWithFlash(ctx, sprite, ox, oy, drawW, drawH, e.hitFlash, true, false, (e.recoilTimer ?? 0) > 0 ? 2 : 0);
    ctx.filter = 'none';
    drawBossPhaseDamageOverlay(ctx, e, drawW, drawH, totalTime, 'brass');
  },

  drawProceduralFallback(ctx, e, flash) {
    ctx.fillStyle = flash ? '#FFFFFF' : '#1F1A17';
    ctx.strokeStyle = e.phase === 3 ? '#F43F5E' : '#FDE047';
    ctx.lineWidth = 2.6;
    ctx.beginPath();
    ctx.moveTo(34, 0);
    ctx.lineTo(-22, -20);
    ctx.lineTo(-12, 0);
    ctx.lineTo(-22, 20);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
  },
};

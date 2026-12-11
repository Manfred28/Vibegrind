import type { EngineWorldState } from '../engineState';
import {
  renderBossBeams,
  renderEnemyHooks,
  renderHaloMines,
  renderLavaFissures,
  renderMawJawRails,
  renderMawLanterns,
  renderPrismPylons,
  renderPrismTripwires,
  renderRuneSeals,
  renderSanctuaryZones,
  renderVolatileBlasts,
  renderWebSlowZones,
} from '../rendering/hazardsRenderer';
import {
  type DamagePlayerFn,
  updateBossBeams,
  updateEnemyHooks,
  updateHaloMines,
  updateLavaFissures,
  updateMawJawRails,
  updateMawLanterns,
  updatePrismPylons,
  updatePrismTripwires,
  updateRuneSeals,
  updateSanctuaryZones,
  updateVolatileBlasts,
  updateWebSlowZones,
} from './hazardsSystem';

export type HazardUpdatePhase = 'prePlayer' | 'postEnemies' | 'postBullets';
export type HazardRenderLayer = 'ground' | 'aboveEnemies' | 'abovePlayer';

export interface HazardDescriptor {
  readonly key: string;
  readonly updatePhase: HazardUpdatePhase;
  readonly renderLayer: HazardRenderLayer;
  readonly update: (
    world: EngineWorldState,
    dt: number,
    damagePlayer: DamagePlayerFn
  ) => void;
  readonly render: (ctx: CanvasRenderingContext2D, world: EngineWorldState) => void;
  readonly reset: (world: EngineWorldState) => void;
}

/**
 * Single source of truth for all arena hazards.
 * Registering a new hazard here automatically wires its simulation tick,
 * depth-ordered render pass, and stage/wave/sandbox reset.
 */
export const HAZARD_REGISTRY: readonly HazardDescriptor[] = [
  {
    key: 'lavaFissures',
    updatePhase: 'postBullets',
    renderLayer: 'ground',
    update: updateLavaFissures,
    render: renderLavaFissures,
    reset: (w) => {
      w.lavaFissures = [];
    },
  },
  {
    key: 'runeSeals',
    updatePhase: 'postBullets',
    renderLayer: 'ground',
    update: updateRuneSeals,
    render: renderRuneSeals,
    reset: (w) => {
      w.runeSeals = [];
    },
  },
  {
    key: 'sanctuaryZones',
    updatePhase: 'postBullets',
    renderLayer: 'ground',
    update: updateSanctuaryZones,
    render: renderSanctuaryZones,
    reset: (w) => {
      w.sanctuaryZones = [];
    },
  },
  {
    key: 'mawLanterns',
    updatePhase: 'postBullets',
    renderLayer: 'ground',
    update: (w, dt) => updateMawLanterns(w, dt),
    render: renderMawLanterns,
    reset: (w) => {
      w.mawLanterns = [];
    },
  },
  {
    key: 'mawJawRails',
    updatePhase: 'postBullets',
    renderLayer: 'ground',
    update: (w, dt) => updateMawJawRails(w, dt),
    render: renderMawJawRails,
    reset: (w) => {
      w.mawJawRails = [];
    },
  },
  {
    key: 'haloMines',
    updatePhase: 'postBullets',
    renderLayer: 'ground',
    update: updateHaloMines,
    render: renderHaloMines,
    reset: (w) => {
      w.haloMines = [];
    },
  },
  {
    key: 'prismTripwires',
    updatePhase: 'postBullets',
    renderLayer: 'ground',
    update: updatePrismTripwires,
    render: renderPrismTripwires,
    reset: (w) => {
      w.prismTripwires = [];
    },
  },
  {
    key: 'prismPylons',
    updatePhase: 'postBullets',
    renderLayer: 'ground',
    update: updatePrismPylons,
    render: renderPrismPylons,
    reset: (w) => {
      w.prismPylons = [];
    },
  },
  {
    key: 'volatileBlasts',
    updatePhase: 'postBullets',
    renderLayer: 'ground',
    update: updateVolatileBlasts,
    render: renderVolatileBlasts,
    reset: (w) => {
      w.volatileBlasts = [];
    },
  },
  {
    key: 'webSlowZones',
    updatePhase: 'prePlayer',
    renderLayer: 'ground',
    update: (w, dt) => updateWebSlowZones(w, dt),
    render: renderWebSlowZones,
    reset: (w) => {
      w.webSlowZones = [];
      w.player.webSlowed = false;
      w.player.webSlowMult = 1;
    },
  },
  {
    key: 'activeHooks',
    updatePhase: 'postEnemies',
    renderLayer: 'aboveEnemies',
    update: updateEnemyHooks,
    render: renderEnemyHooks,
    reset: (w) => {
      w.activeHooks = [];
    },
  },
  {
    key: 'bossBeams',
    updatePhase: 'postBullets',
    renderLayer: 'abovePlayer',
    update: updateBossBeams,
    render: renderBossBeams,
    reset: (w) => {
      w.bossBeams = [];
    },
  },
];

export function resetWorldHazards(world: EngineWorldState): void {
  for (let i = 0; i < HAZARD_REGISTRY.length; i += 1) {
    HAZARD_REGISTRY[i].reset(world);
  }
}

export function updateWorldHazards(
  world: EngineWorldState,
  phase: HazardUpdatePhase,
  dt: number,
  damagePlayer: DamagePlayerFn
): void {
  for (let i = 0; i < HAZARD_REGISTRY.length; i += 1) {
    const entry = HAZARD_REGISTRY[i];
    if (entry.updatePhase === phase) {
      entry.update(world, dt, damagePlayer);
    }
  }
}

export function renderWorldHazards(
  ctx: CanvasRenderingContext2D,
  world: EngineWorldState,
  layer: HazardRenderLayer
): void {
  for (let i = 0; i < HAZARD_REGISTRY.length; i += 1) {
    const entry = HAZARD_REGISTRY[i];
    if (entry.renderLayer === layer) {
      entry.render(ctx, world);
    }
  }
}

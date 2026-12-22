/**
 * Shared runtime state for the engine systems.
 */
import { BiomeActConfig } from '../biomes';
import { EnemyBehaviorContext } from '../enemyRegistry';
import { EnemyUnit, EngineCallbacks, EngineWorldState } from '../engineState';
import { InputController } from '../inputController';
import type { SchematicProgress } from '../schematics';
import { WaveModifierContext } from '../waveModifiers';
import { DamagePlayerFn } from './hazardsSystem';

/**
 * Mutable state shared by the engine's systems. `WinghoundEngine` owns the one instance; the
 * modules in `engine/` are plain functions that take it as their first argument.
 */
export interface EngineRuntime {
  readonly world: EngineWorldState;
  readonly canvas: HTMLCanvasElement;
  readonly callbacks: EngineCallbacks;
  readonly input: InputController;
  biome: BiomeActConfig;
  running: boolean;
  paused: boolean;
  /** Pilot's schematic ownership; feeds the per-stage module drop pool. */
  schematicProgress: SchematicProgress | null;
  readonly enemyBehaviorCtx: EnemyBehaviorContext;
  readonly modifierCtx: WaveModifierContext;
  /** `handleEnemyDeath` bound to this runtime, for systems that take a kill callback. */
  readonly onEnemyDeath: (e: EnemyUnit) => void;
  readonly damagePlayer: DamagePlayerFn;
}

export type Rarity = 'standard' | 'brass' | 'ace' | 'mythic';

export type ModuleKind = 'projectile' | 'modifier' | 'multicast' | 'trigger';

export type ProjectileArchetype = 'rivet' | 'flak' | 'flare' | 'arc' | 'sawtooth';

export type TriggerEvent = 'onHit' | 'onKill' | 'onTimer';

export type MulticastPattern = 'single' | 'fan' | 'ring';

export type SortieMode = 'open_bench' | 'locked_loadout';

export type GamePhase =
  | 'TITLE_MENU'
  | 'PREFLIGHT'
  | 'PLAYING'
  | 'HANGAR'
  | 'PAUSED'
  | 'VICTORY'
  | 'GAME_OVER';

export interface RarityMeta {
  id: Rarity;
  label: string;
  hex: string;
  textClass: string;
  borderClass: string;
  bgClass: string;
  statScale: number;
}

export const RARITY_META: Record<Rarity, RarityMeta> = {
  standard: {
    id: 'standard',
    label: 'Standard',
    hex: '#CBD5E1',
    textClass: 'text-slate-300',
    borderClass: 'border-slate-500/50',
    bgClass: 'bg-slate-800/60',
    statScale: 1.0,
  },
  brass: {
    id: 'brass',
    label: 'Brass-Forged',
    hex: '#F59E0B',
    textClass: 'text-amber-300',
    borderClass: 'border-amber-500/60',
    bgClass: 'bg-amber-950/35',
    statScale: 1.18,
  },
  ace: {
    id: 'ace',
    label: 'Ace-Grade',
    hex: '#38BDF8',
    textClass: 'text-sky-300',
    borderClass: 'border-sky-400/65',
    bgClass: 'bg-sky-950/35',
    statScale: 1.38,
  },
  mythic: {
    id: 'mythic',
    label: 'Legendary',
    hex: '#34D399',
    textClass: 'text-emerald-300',
    borderClass: 'border-emerald-400/70',
    bgClass: 'bg-emerald-950/35',
    statScale: 1.62,
  },
};

export interface ModuleItem {
  id: string;
  archetypeId: string;
  kind: ModuleKind;
  rarity: Rarity;
  name: string;
  shortCode: string;
  summary: string;
  affixLabel?: string;
  cooldownDelta: number; // seconds added/subtracted to fire interval
  // Projectile stats
  projectileType?: ProjectileArchetype;
  baseDamage?: number;
  baseSpeed?: number;
  bulletRadius?: number;
  lifetime?: number;
  baseSpreadDeg?: number;
  basePierce?: number;
  baseBounces?: number;
  explosionRadius?: number;
  // Modifier stats
  damageMult?: number;
  speedMult?: number;
  pierceAdd?: number;
  bounceAdd?: number;
  homingAdd?: number; // rad/s turn rate
  spreadAddDeg?: number;
  // Multicast stats
  castCount?: number;
  castPattern?: MulticastPattern;
  // Trigger stats
  triggerEvent?: TriggerEvent;
  triggerDelay?: number; // seconds for onTimer
}

export interface WeaponBaseStats {
  damageMult: number;
  cooldownMult: number;
  velocityMult: number;
  spreadDeg: number;
  overchargeBonus: number; // extra damage multiplier bonus when overcharge compression kicks in
}

export interface WeaponItem {
  id: string;
  archetypeId: string;
  rarity: Rarity;
  name: string;
  subtitle: string;
  totalSlots: number;
  baseStats: WeaponBaseStats;
  /** Fixed innate modules riveted into specific slot indices (cannot be removed or moved). */
  lockedSlots: Record<number, ModuleItem>;
}

export interface TriggerBinding {
  event: TriggerEvent;
  delay: number;
  slotIndex: number;
  triggerName: string;
  payload: CastNode;
}

export interface CastNode {
  projectileType: ProjectileArchetype;
  projectileName: string;
  damage: number;
  speed: number;
  radius: number;
  lifetime: number;
  pierce: number;
  bounces: number;
  homing: number;
  spreadDeg: number;
  explosionRadius: number;
  count: number;
  pattern: MulticastPattern;
  slotIndices: number[];
  depth: number;
  triggers: TriggerBinding[];
}

export interface CastPlan {
  weaponId: string;
  weaponName: string;
  fireInterval: number; // seconds per cycle step
  overchargeBonus: number;
  blocks: CastNode[];
  maxDepth: number;
  estimatedBurst: number;
  slotDepths: Record<number, number>; // slotIndex -> depth (0 primary, 1..3 trigger depth)
  slotBlockIndex: Record<number, number>;
  summaryLines: string[];
  warnings: string[];
}

export interface PickupToast {
  id: number;
  label: string;
  rarity: Rarity;
  kind: 'weapon' | 'module';
  timestamp: number;
}

export interface BossHudInfo {
  name: string;
  hp: number;
  maxHp: number;
  phase: 1 | 2 | 3;
}

export interface HudSnapshot {
  hp: number;
  maxHp: number;
  wave: number;
  isEndless: boolean;
  enemiesRemaining: number;
  score: number;
  kills: number;
  activePlayerBullets: number;
  activeEnemyBullets: number;
  peakBullets: number;
  overchargeEvents: number;
  fps: number;
  focusActive: boolean;
  activeBlockIndex: number;
  dropsOnField: number;
  boss: BossHudInfo | null;
  bossLootWindowSec: number; // > 0 when boss just died and player is scooping physical drops
  waveBannerText: string | null;
  lootCollectedCount: number;
}

export interface RunStats {
  waveReached: number;
  kills: number;
  score: number;
  lootCollected: number;
  peakBullets: number;
  overchargeEvents: number;
  bossesDefeated: number;
}

export interface SavedProgress {
  bestScore: number;
  bestWave: number;
  muted: boolean;
}

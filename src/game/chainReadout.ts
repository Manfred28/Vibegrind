/**
 * Plain-language chain readout.
 *
 * Turns a compiled `CastPlan` (see `compileCastPlan` in chainCompiler.ts) into a
 * few short, player-facing sentences that describe what the barrel actually does,
 * plus plain warnings for slots that currently do nothing. Pure and allocation-light;
 * safe to call on every Hangar render.
 *
 * Example: "Fires 2× Rivet Bolt. On hit → launches Arc Spark (+48% from Heavy Shot)."
 *
 * Player text stays free of tuning numbers beyond simple damage percentages
 * (DESIGN_BIBLE §3.4); the raw compiler summary/warnings remain dev-only.
 */
import { ENDLESS_OVERKILL_RATIO, type ActBuildEvaluation } from './balanceAnalyzer';
import type {
  CastNode,
  CastPlan,
  ModuleItem,
  SlotLane,
  TriggerBinding,
  WeaponItem,
} from './types';

export interface ChainReadout {
  /** 1–3 short sentences describing what the barrel fires (one per volley, capped). */
  sentences: string[];
  /** Plain explanations of dead / suppressed slots (one per compiler warning). */
  issues: string[];
}

export type BarrelModules = Record<number, ModuleItem | null | undefined>;

const MAX_VOLLEY_SENTENCES = 3;

/** Resolves riveted + open sockets into one slot → module map. */
export function resolveBarrelModules(
  weapon: WeaponItem,
  openSlots: Record<number, ModuleItem | null>
): BarrelModules {
  const out: BarrelModules = {};
  for (let i = 0; i < weapon.totalSlots; i += 1) {
    out[i] = weapon.lockedSlots[i] ?? openSlots[i] ?? null;
  }
  return out;
}

function formatPercent(mult: number): string {
  return `${Math.round((mult - 1) * 100)}%`;
}

function describeBoosts(node: CastNode, modules: BarrelModules): string {
  const parts: string[] = [];
  for (const slotIdx of node.slotIndices) {
    if (slotIdx === node.projectileSlotIndex) continue;
    const mod = modules[slotIdx];
    if (!mod || mod.kind !== 'modifier') continue;
    if (mod.damageMult !== undefined && mod.damageMult > 1.005) {
      parts.push(`+${formatPercent(mod.damageMult)} from ${mod.name}`);
    } else {
      parts.push(`with ${mod.name}`);
    }
  }
  return parts.length > 0 ? ` (${parts.join(', ')})` : '';
}

function describeShot(node: CastNode, modules: BarrelModules, extraCount = 1): string {
  const count = Math.max(1, node.count) * extraCount;
  const countText = count > 1 ? `${count}× ` : '';
  const pattern =
    count > 1 && node.pattern === 'ring'
      ? ' in a ring'
      : count > 1 && node.pattern === 'wingtip'
        ? ' from the wingtips'
        : '';
  return `${countText}${node.projectileName}${pattern}${describeBoosts(node, modules)}`;
}

function describeTriggerEvent(trig: TriggerBinding): string {
  switch (trig.event) {
    case 'onHit':
      return 'On hit';
    case 'onKill':
      return 'On kill';
    case 'onCrit':
      return 'On crit';
    case 'onExpire':
      return 'When it fades out';
    case 'onBounce':
      return 'On bounce';
    case 'onShatter':
      return 'On shatter';
    case 'onTimer': {
      const interval = trig.pulseIntervalSec ?? trig.delay;
      const pulses = trig.maxPulses ? ` (up to ${trig.maxPulses}×)` : '';
      return `Every ${Number(interval.toFixed(2))}s in flight${pulses}`;
    }
    default:
      return 'On trigger';
  }
}

function describeTriggers(node: CastNode, modules: BarrelModules, nested: boolean): string {
  const isSplit =
    node.triggers.length > 1 &&
    node.triggers.every((t) => t.slotIndex === node.triggers[0].slotIndex);
  if (isSplit) {
    const event = describeTriggerEvent(node.triggers[0]);
    const lead = nested ? event.charAt(0).toLowerCase() + event.slice(1) : event;
    const laneParts = node.triggers.map((trig) => {
      const payload = describeShot(trig.payload, modules, trig.event === 'onKill' ? 2 : 1);
      const deeper = describeTriggers(trig.payload, modules, true);
      return `{${payload}${deeper ? `, which ${deeper}` : ''}}`;
    });
    return `${lead} ⇒ ${laneParts.join(' + ')}`;
  }

  const clauses: string[] = [];
  for (const trig of node.triggers) {
    const event = describeTriggerEvent(trig);
    const lead = nested ? event.charAt(0).toLowerCase() + event.slice(1) : event;
    // On Kill launches a twin burst at the two nearest foes.
    const payload = describeShot(trig.payload, modules, trig.event === 'onKill' ? 2 : 1);
    const deeper = describeTriggers(trig.payload, modules, true);
    clauses.push(`${lead} → launches ${payload}${deeper ? `, which ${deeper}` : ''}`);
  }
  return clauses.join('; ');
}

export function formatSlotLocation(
  slotNumberOneBased: number,
  slotLane?: Record<number, SlotLane>
): string {
  const lane = slotLane?.[slotNumberOneBased - 1];
  return typeof lane === 'number'
    ? `Lane ${lane + 1}, Slot ${slotNumberOneBased}`
    : `Slot ${slotNumberOneBased}`;
}

function slotListText(
  slots: number[],
  slotLane?: Record<number, SlotLane>
): { label: string; verb: string } {
  if (slots.length === 1) {
    return { label: formatSlotLocation(slots[0], slotLane), verb: 'does' };
  }
  const hasNumberedLane = slots.some((s) => typeof slotLane?.[s - 1] === 'number');
  if (hasNumberedLane) {
    const formatted = slots.map((s) => formatSlotLocation(s, slotLane));
    const head = formatted.slice(0, -1).join(', ');
    return { label: `${head} and ${formatted[formatted.length - 1]}`, verb: 'do' };
  }
  const head = slots.slice(0, -1).join(', ');
  return { label: `Slots ${head} and ${slots[slots.length - 1]}`, verb: 'do' };
}

/** Translates one raw compiler warning into a plain sentence (null = already covered). */
export function translateChainWarning(
  warning: string,
  slotLane?: Record<number, SlotLane>
): string | null {
  let m = /^Duplicate Mythic \((.+?)\) at Slot (\d+) suppressed/.exec(warning);
  if (m) {
    return `${formatSlotLocation(Number(m[2]), slotLane)}: this second ${m[1]} has its Mythic power switched off (one of each per weapon).`;
  }
  m = /^(.+) at Slot (\d+) is unused — Multicast can't feed multiple lanes\.?$/.exec(warning);
  if (m) {
    return `${formatSlotLocation(Number(m[2]), slotLane)} (${m[1]}) does nothing: Multicasts can't feed multiple lanes — place it before the stem shot or inside a lane.`;
  }
  m = /^Lane (\d+) has no projectile and will not fire\.?$/.exec(warning);
  if (m) {
    return `Lane ${m[1]} has no projectile yet and won't fire.`;
  }
  m = /^Unused module\(s\) at Slot (.+?) in Lane (\d+) —/.exec(warning);
  if (m) {
    const slots = (m[1].match(/\d+/g) ?? []).map(Number);
    if (slots.length > 0) {
      const { label, verb } = slotListText(slots, slotLane);
      return `${label} ${verb} nothing: each lane fires one payload chain.`;
    }
  }
  m = /^(.+) at Slot (\d+) has no preceding projectile\.?$/.exec(warning);
  if (m) {
    return `${formatSlotLocation(Number(m[2]), slotLane)} (${m[1]}) does nothing: it needs a projectile right before it.`;
  }
  m = /^(.+) at Slot (\d+) needs a projectile before it to trigger from\.?$/.exec(warning);
  if (m) {
    return `${formatSlotLocation(Number(m[2]), slotLane)} (${m[1]}) does nothing: Triggers need a projectile before them.`;
  }
  m = /^(.+) at Slot (\d+) needs a projectile after it to fire\.?$/.exec(warning);
  if (m) {
    return `${formatSlotLocation(Number(m[2]), slotLane)} (${m[1]}) does nothing: Triggers need a projectile after them.`;
  }
  m = /^(?:Trailing|Unused) modifier\(s\) at Slot (.+?)(?: have no following| —)/.exec(warning);
  if (m) {
    const slots = (m[1].match(/\d+/g) ?? []).map(Number);
    if (slots.length > 0) {
      const { label, verb } = slotListText(slots, slotLane);
      return `${label} ${verb} nothing: modifiers only boost a projectile placed after them.`;
    }
  }
  m = /^Trigger depth exceeds cap \((\d+)\)/.exec(warning);
  if (m) {
    return `Chain is too deep: anything past Trigger level ${m[1]} is ignored.`;
  }
  if (/^No projectile slotted/.test(warning)) {
    return null;
  }
  return warning;
}

/**
 * Describes a compiled cast plan in 1–3 plain sentences plus dead-slot warnings.
 * `modules` (slot → module, riveted included) lets the readout name the modifiers
 * feeding each projectile; without it, only shots and triggers are described.
 */
export function describeCastPlan(plan: CastPlan, modules: BarrelModules = {}): ChainReadout {
  const sentences: string[] = [];
  const isFallbackOnly =
    plan.blocks.length === 1 &&
    plan.blocks[0].projectileSlotIndex === undefined &&
    plan.warnings.some((w) => /^No projectile slotted/.test(w));

  if (isFallbackOnly) {
    sentences.push('No projectile slotted, so the gun fires a basic Brass Primer.');
  } else {
    const shown = plan.blocks.slice(0, MAX_VOLLEY_SENTENCES);
    shown.forEach((block, idx) => {
      const lead = idx === 0 ? 'Fires' : 'Then fires';
      let sentence = `${lead} ${describeShot(block, modules)}.`;
      const trig = describeTriggers(block, modules, false);
      if (trig) sentence += ` ${trig}.`;
      sentences.push(sentence);
    });
    const hidden = plan.blocks.length - shown.length;
    if (hidden > 0) {
      sentences[sentences.length - 1] += ` Then ${hidden} more volley${hidden === 1 ? '' : 's'}, and repeat.`;
    } else if (plan.blocks.length > 1) {
      sentences[sentences.length - 1] += ' Then it repeats.';
    }
  }

  const issues: string[] = [];
  for (const w of plan.warnings) {
    const text = translateChainWarning(w, plan.slotLane);
    if (text && !issues.includes(text)) issues.push(text);
  }

  return { sentences, issues };
}

/** Endless Dark depths are harder than their tier letters suggest; see ADR 0016 for the win rates. */
function describeEndlessRating(
  evalResult: Pick<ActBuildEvaluation, 'tier' | 'ratioToActTarget'>
): string {
  switch (evalResult.tier) {
    case 'S+':
      return evalResult.ratioToActTarget >= ENDLESS_OVERKILL_RATIO
        ? 'far stronger than this depth needs'
        : 'ready for this depth';
    case 'S':
    case 'A':
      return 'a real fight at this depth, expect some losses';
    case 'B':
      return 'risky at this depth, about even odds';
    case 'C':
      return 'too weak for this depth';
    default:
      return 'underpowered for this depth, upgrade before pushing on';
  }
}

/** Plain one-line meaning of the Act build rating (pairs with `actEval.tier`). */
export function describeBuildRating(
  evalResult: Pick<ActBuildEvaluation, 'tier' | 'actNumber' | 'ratioToActTarget'>,
  isEndlessDark = false
): string {
  if (isEndlessDark) return describeEndlessRating(evalResult);
  const where = `Act ${evalResult.actNumber}`;
  switch (evalResult.tier) {
    case 'S+':
      return `far stronger than ${where} needs`;
    case 'S':
      return `well ahead of ${where}`;
    case 'A':
      return `comfortably ready for ${where}`;
    case 'B':
      return `ready for ${where}`;
    case 'C':
      return `a bit weak for ${where}`;
    default:
      return `underpowered for ${where}, upgrade before pushing on`;
  }
}

/**
 * Plain "boss vs crowds" lean for the Explain-my-build panel, from the same
 * single-target vs swarm figures the farming advisor uses.
 */
export function describeBuildRole(
  evalResult: Pick<ActBuildEvaluation, 'singleTargetDps' | 'swarmDps' | 'targetSingleDps' | 'targetSwarmDps'>
): string {
  const single = evalResult.singleTargetDps / Math.max(1, evalResult.targetSingleDps);
  const swarm = evalResult.swarmDps / Math.max(1, evalResult.targetSwarmDps);
  if (single <= 0 && swarm <= 0) return 'This barrel deals no damage yet.';
  const lean = single / Math.max(0.01, swarm);
  if (lean >= 1.35) return 'Better at melting single big targets (bosses) than clearing crowds.';
  if (lean <= 0.74) return 'Better at clearing crowds than melting bosses.';
  return 'Evenly balanced between bosses and crowds.';
}

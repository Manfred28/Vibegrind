import { evaluateCastPlan, type ComboMetrics } from '../../src/game/balanceAnalyzer';
import {
  ALL_MODULE_ARCHETYPES,
  createModuleItem,
  createWeaponItem,
  MODULE_BLUEPRINTS,
} from '../../src/game/catalog';
import { compileCastPlan, MAX_CHAIN_DEPTH } from '../../src/game/chainCompiler';
import type { ModuleItem, Rarity, WeaponItem } from '../../src/game/types';

export interface EvaluatedBuild {
  label: string;
  archetypes: string[];
  rarity: Rarity;
  itemLevel: number;
  weapon: WeaponItem;
  metrics: ComboMetrics;
}

export interface ForkedSearchTopology {
  kind: 'forked';
  stemSlots: number;
  laneCount: 2 | 3;
}

export type SearchTopology = { kind: 'linear' } | ForkedSearchTopology;

export function buildOpenSlots(
  archetypes: string[],
  rarity: Rarity,
  itemLevel = 1
): Record<number, ModuleItem | null> {
  const slots: Record<number, ModuleItem | null> = {};
  archetypes.forEach((arch, idx) => {
    slots[idx] = createModuleItem(arch, rarity, false, itemLevel);
  });
  return slots;
}

export function makeOpenWeapon(
  archetypeId: string,
  rarity: Rarity,
  totalSlots: number,
  itemLevel = 1
): WeaponItem {
  return createWeaponItem(archetypeId, rarity, {
    forcedSlots: totalSlots,
    forcedLockedSlots: {},
    itemLevel,
  });
}

export function evaluateArchetypeCombo(
  label: string,
  weapon: WeaponItem,
  archetypes: string[],
  rarity: Rarity,
  itemLevel = weapon.itemLevel
): EvaluatedBuild {
  const openSlots = buildOpenSlots(archetypes, rarity, itemLevel);
  const plan = compileCastPlan(weapon, openSlots);
  const metrics = evaluateCastPlan(plan, weapon);
  return { label, archetypes, rarity, itemLevel, weapon, metrics };
}

export function formatComboCodes(archetypes: string[]): string {
  return archetypes
    .map((id) => MODULE_BLUEPRINTS[id]?.shortCode ?? id)
    .join(' → ');
}

export function isLegalCompleteCombo(archetypes: string[], maxTriggerDepth = MAX_CHAIN_DEPTH): boolean {
  const len = archetypes.length;
  if (len === 0) return false;
  // Last slot MUST be a projectile so zero slots are wasted
  if (MODULE_BLUEPRINTS[archetypes[len - 1]].kind !== 'projectile') return false;
  // First slot should not be a bare trigger
  if (MODULE_BLUEPRINTS[archetypes[0]].kind === 'trigger') return false;

  let depth = 0;
  for (let i = 0; i < len; i += 1) {
    const kind = MODULE_BLUEPRINTS[archetypes[i]].kind;
    if (kind === 'trigger') {
      // Trigger must immediately follow a projectile (never after another modifier/trigger)
      if (i === 0 || MODULE_BLUEPRINTS[archetypes[i - 1]].kind !== 'projectile') {
        return false;
      }
      depth += 1;
      if (depth > maxTriggerDepth) return false;
    }
  }
  return true;
}

const PREFIX_PROBES = ['rivet_bolt', 'flak_canister', 'arc_spark', 'sawtooth_disc'] as const;

function runLinearBeamFrontier(
  weapon: WeaponItem,
  rarity: Rarity,
  targetSlots: number,
  beamWidth: number,
  maxTriggerDepth = MAX_CHAIN_DEPTH
): Array<{ seq: string[]; depth: number }> {
  const projectiles = ALL_MODULE_ARCHETYPES.filter(
    (id) => MODULE_BLUEPRINTS[id].kind === 'projectile'
  );
  const nonTriggers = ALL_MODULE_ARCHETYPES.filter(
    (id) => MODULE_BLUEPRINTS[id].kind !== 'trigger'
  );
  const triggers = ALL_MODULE_ARCHETYPES.filter(
    (id) => MODULE_BLUEPRINTS[id].kind === 'trigger'
  );

  // Prefix state: sequence of archetypes + current trigger depth
  let frontier: Array<{ seq: string[]; depth: number }> = (
    targetSlots === 1 ? projectiles : nonTriggers
  ).map((id) => ({
    seq: [id],
    depth: 0,
  }));

  for (let step = 1; step < targetSlots; step += 1) {
    const isLast = step === targetSlots - 1;
    const nextCandidates: Array<{ seq: string[]; depth: number }> = [];
    const seen = new Set<string>();

    for (const node of frontier) {
      const prevId = node.seq[node.seq.length - 1];
      const prevKind = MODULE_BLUEPRINTS[prevId].kind;

      let allowedNext: string[];
      if (isLast) {
        allowedNext = projectiles;
      } else if (prevKind === 'projectile' && node.depth < maxTriggerDepth) {
        allowedNext = [...nonTriggers, ...triggers];
      } else {
        allowedNext = nonTriggers;
      }

      for (const nextId of allowedNext) {
        const nextKind = MODULE_BLUEPRINTS[nextId].kind;
        // Skip duplicate modifier permutations within the same modifier run
        if (
          (prevKind === 'modifier' || prevKind === 'multicast') &&
          (nextKind === 'modifier' || nextKind === 'multicast') &&
          nextId < prevId
        ) {
          continue;
        }
        const nextSeq = [...node.seq, nextId];
        const key = nextSeq.join('|');
        if (seen.has(key)) continue;
        seen.add(key);

        nextCandidates.push({
          seq: nextSeq,
          depth: nextKind === 'trigger' ? node.depth + 1 : node.depth,
        });
      }
    }

    if (isLast || nextCandidates.length <= beamWidth * 2) {
      frontier = nextCandidates;
      continue;
    }

    // Score partial prefixes across multi-archetype probes so crit/bounce/choke/multicast
    // prefixes aren't prematurely pruned by a single hardcoded Flak probe.
    const scored = nextCandidates.map((cand) => {
      const tailKind = MODULE_BLUEPRINTS[cand.seq[cand.seq.length - 1]].kind;
      if (tailKind === 'projectile') {
        const probeWpn = makeOpenWeapon(weapon.archetypeId, rarity, cand.seq.length, weapon.itemLevel);
        const metrics = evaluateCastPlan(
          compileCastPlan(probeWpn, buildOpenSlots(cand.seq, rarity, weapon.itemLevel)),
          probeWpn
        );
        return { cand, st: metrics.singleTargetDps, sw: metrics.swarmDps };
      }
      let bestSt = 0;
      let bestSw = 0;
      const probeWpn = makeOpenWeapon(weapon.archetypeId, rarity, cand.seq.length + 1, weapon.itemLevel);
      for (const probeId of PREFIX_PROBES) {
        const probeSeq = [...cand.seq, probeId];
        const metrics = evaluateCastPlan(
          compileCastPlan(probeWpn, buildOpenSlots(probeSeq, rarity, weapon.itemLevel)),
          probeWpn
        );
        if (metrics.singleTargetDps > bestSt) bestSt = metrics.singleTargetDps;
        if (metrics.swarmDps > bestSw) bestSw = metrics.swarmDps;
      }
      return { cand, st: bestSt, sw: bestSw };
    });

    const keepMap = new Map<string, { seq: string[]; depth: number }>();

    // Keep top Single-Target beam
    scored
      .slice()
      .sort((a, b) => b.st - a.st)
      .slice(0, beamWidth)
      .forEach((s) => keepMap.set(s.cand.seq.join('|'), s.cand));

    // Keep top Swarm beam
    scored
      .slice()
      .sort((a, b) => b.sw - a.sw)
      .slice(0, beamWidth)
      .forEach((s) => keepMap.set(s.cand.seq.join('|'), s.cand));

    // Keep top On-Kill-containing prefixes explicitly so On-Kill paths stay explored
    scored
      .filter((s) => s.cand.seq.includes('on_kill_trigger'))
      .sort((a, b) => b.sw - a.sw)
      .slice(0, Math.round(beamWidth * 0.45))
      .forEach((s) => keepMap.set(s.cand.seq.join('|'), s.cand));

    // Keep top Bounce / Sawtooth, On-Crit, Thermal Fire, Multicast+Choke, and Fuse/AoE synergy prefixes
    scored
      .filter(
        (s) =>
          s.cand.seq.includes('on_bounce_trigger') ||
          s.cand.seq.includes('sawtooth_disc') ||
          s.cand.seq.includes('ricochet_rim')
      )
      .sort((a, b) => b.st + b.sw - (a.st + a.sw))
      .slice(0, Math.round(beamWidth * 0.3))
      .forEach((s) => keepMap.set(s.cand.seq.join('|'), s.cand));

    scored
      .filter((s) => s.cand.seq.includes('on_crit_trigger'))
      .sort((a, b) => b.st - a.st)
      .slice(0, Math.round(beamWidth * 0.25))
      .forEach((s) => keepMap.set(s.cand.seq.join('|'), s.cand));

    scored
      .filter(
        (s) =>
          s.cand.seq.includes('twin_barrel') ||
          s.cand.seq.includes('tri_fan') ||
          s.cand.seq.includes('brass_nova') ||
          s.cand.seq.includes('sniper_choke')
      )
      .sort((a, b) => b.st - a.st)
      .slice(0, Math.round(beamWidth * 0.35))
      .forEach((s) => keepMap.set(s.cand.seq.join('|'), s.cand));

    scored
      .filter(
        (s) =>
          s.cand.seq.includes('thermal_overpressure') ||
          s.cand.seq.includes('napalm_canister') ||
          s.cand.seq.includes('magneto_snare') ||
          s.cand.seq.includes('fuse_timer_trigger') ||
          s.cand.seq.includes('magma_mortar')
      )
      .sort((a, b) => b.st + b.sw - (a.st + a.sw))
      .slice(0, Math.round(beamWidth * 0.3))
      .forEach((s) => keepMap.set(s.cand.seq.join('|'), s.cand));

    frontier = Array.from(keepMap.values());
  }

  return frontier;
}

/**
 * Computes round-robin slot indices for a forked layout:
 * stem gets `[0 .. stemSlots - 1]`, remaining slots fill lanes `0 .. laneCount - 1` round-robin.
 */
function getForkedSlotIndices(
  totalSlots: number,
  topology: ForkedSearchTopology
): { stem: number[]; lanes: number[][] } {
  const stemCount = Math.min(totalSlots, Math.max(0, topology.stemSlots));
  const stem: number[] = [];
  for (let i = 0; i < stemCount; i += 1) {
    stem.push(i);
  }
  const lanes: number[][] = Array.from({ length: topology.laneCount }, () => []);
  for (let i = stemCount; i < totalSlots; i += 1) {
    const laneIdx = (i - stemCount) % topology.laneCount;
    lanes[laneIdx].push(i);
  }
  return { stem, lanes };
}

/**
 * Generates candidate stem sequences of exact length `stemSlots` ending in a split trigger,
 * enforcing the v1 shared-multicast ban (no multicast between stem projectile and split trigger).
 */
function generateForkedStems(
  weapon: WeaponItem,
  rarity: Rarity,
  stemSlots: number,
  stemBeamWidth: number
): string[][] {
  if (stemSlots < 2) return [];

  const projectiles = ALL_MODULE_ARCHETYPES.filter(
    (id) => MODULE_BLUEPRINTS[id].kind === 'projectile'
  );
  const modifiersOnly = ALL_MODULE_ARCHETYPES.filter(
    (id) => MODULE_BLUEPRINTS[id].kind === 'modifier'
  );
  const preMods = ALL_MODULE_ARCHETYPES.filter(
    (id) => MODULE_BLUEPRINTS[id].kind === 'modifier' || MODULE_BLUEPRINTS[id].kind === 'multicast'
  );
  const triggers = ALL_MODULE_ARCHETYPES.filter(
    (id) => MODULE_BLUEPRINTS[id].kind === 'trigger'
  );

  // Build stem prefixes of length `stemSlots - 1` containing exactly one projectile,
  // with optional pre-mods before it and optional shared modifiers (never multicasts) after it.
  const prefixes: string[][] = [];
  for (let projPos = 0; projPos <= stemSlots - 2; projPos += 1) {
    const sharedCount = stemSlots - 2 - projPos;

    // Pre-projectile mod/multicast combinations (canonical non-decreasing order)
    const preCombos: string[][] = [[]];
    for (let k = 0; k < projPos; k += 1) {
      const next: string[][] = [];
      for (const combo of preCombos) {
        const last = combo[combo.length - 1];
        for (const m of preMods) {
          if (last && m < last) continue;
          next.push([...combo, m]);
        }
      }
      preCombos.length = 0;
      preCombos.push(...next);
    }

    // Shared post-projectile modifier combinations (modifiers ONLY — multicasts banned in shared position)
    const sharedCombos: string[][] = [[]];
    for (let k = 0; k < sharedCount; k += 1) {
      const next: string[][] = [];
      for (const combo of sharedCombos) {
        const last = combo[combo.length - 1];
        for (const m of modifiersOnly) {
          if (last && m < last) continue;
          next.push([...combo, m]);
        }
      }
      sharedCombos.length = 0;
      sharedCombos.push(...next);
    }

    for (const pre of preCombos) {
      for (const proj of projectiles) {
        for (const shared of sharedCombos) {
          prefixes.push([...pre, proj, ...shared]);
        }
      }
    }
  }

  // Prune stem prefixes + triggers via a probe payload so we keep strong & diverse stems.
  const scoredStems: Array<{ stem: string[]; st: number; sw: number }> = [];
  const probeWpn = makeOpenWeapon('clockwork_rotary', rarity, stemSlots + 1, weapon.itemLevel);
  for (const prefix of prefixes) {
    for (const trig of triggers) {
      const stem = [...prefix, trig];
      const probeSeq = [...stem, 'rivet_bolt'];
      const metrics = evaluateCastPlan(
        compileCastPlan(probeWpn, buildOpenSlots(probeSeq, rarity, weapon.itemLevel)),
        probeWpn
      );
      scoredStems.push({ stem, st: metrics.singleTargetDps, sw: metrics.swarmDps });
    }
  }

  const keep = new Map<string, string[]>();
  scoredStems
    .slice()
    .sort((a, b) => b.st - a.st)
    .slice(0, stemBeamWidth)
    .forEach((s) => keep.set(s.stem.join('|'), s.stem));
  scoredStems
    .slice()
    .sort((a, b) => b.sw - a.sw)
    .slice(0, stemBeamWidth)
    .forEach((s) => keep.set(s.stem.join('|'), s.stem));

  // Ensure every trigger archetype is represented in the stem pool
  for (const trig of triggers) {
    scoredStems
      .filter((s) => s.stem[s.stem.length - 1] === trig)
      .sort((a, b) => b.st + b.sw - (a.st + a.sw))
      .slice(0, Math.max(3, Math.round(stemBeamWidth * 0.25)))
      .forEach((s) => keep.set(s.stem.join('|'), s.stem));
  }

  return Array.from(keep.values());
}

function sweepForkedBeamSearch(
  weapon: WeaponItem,
  rarity: Rarity,
  targetSlots: number,
  beamWidth: number,
  topology: ForkedSearchTopology
): EvaluatedBuild[] {
  const layout = getForkedSlotIndices(targetSlots, topology);
  const stemBeam = Math.max(8, Math.round(beamWidth * 0.35));
  const laneBeam = Math.max(8, Math.round(beamWidth * 0.4));

  const stems = generateForkedStems(weapon, rarity, layout.stem.length, stemBeam);

  // Build top candidate sequences per unique lane length (max nested triggers = MAX_CHAIN_DEPTH - 1)
  const laneCandidatesByLen = new Map<number, string[][]>();
  const linearProbeWpn = makeOpenWeapon('clockwork_rotary', rarity, targetSlots, weapon.itemLevel);
  for (const laneIndices of layout.lanes) {
    const len = laneIndices.length;
    if (len === 0 || laneCandidatesByLen.has(len)) continue;
    const frontier = runLinearBeamFrontier(
      linearProbeWpn,
      rarity,
      len,
      laneBeam,
      Math.max(0, MAX_CHAIN_DEPTH - 1)
    ).filter((f) => isLegalCompleteCombo(f.seq, Math.max(0, MAX_CHAIN_DEPTH - 1)));

    const probeWpn = makeOpenWeapon('clockwork_rotary', rarity, len, weapon.itemLevel);
    const scored = frontier.map((f) => {
      const m = evaluateCastPlan(
        compileCastPlan(probeWpn, buildOpenSlots(f.seq, rarity, weapon.itemLevel)),
        probeWpn
      );
      return { seq: f.seq, st: m.singleTargetDps, sw: m.swarmDps };
    });

    const keep = new Map<string, string[]>();
    const laneCap = Math.max(6, Math.round(beamWidth * 0.25));
    scored
      .slice()
      .sort((a, b) => b.st - a.st)
      .slice(0, laneCap)
      .forEach((s) => keep.set(s.seq.join('|'), s.seq));
    scored
      .slice()
      .sort((a, b) => b.sw - a.sw)
      .slice(0, laneCap)
      .forEach((s) => keep.set(s.seq.join('|'), s.seq));
    laneCandidatesByLen.set(len, Array.from(keep.values()));
  }

  const assembleSlots = (stem: string[], laneSeqs: string[][]): string[] => {
    const slots = new Array<string>(targetSlots);
    layout.stem.forEach((slotIdx, i) => {
      slots[slotIdx] = stem[i];
    });
    layout.lanes.forEach((laneIndices, laneIdx) => {
      const seq = laneSeqs[laneIdx];
      laneIndices.forEach((slotIdx, i) => {
        slots[slotIdx] = seq[i];
      });
    });
    return slots;
  };

  const formatForkedLabel = (stem: string[], laneSeqs: string[][]): string => {
    const stemStr = formatComboCodes(stem);
    const lanesStr = laneSeqs.map((seq) => `{${formatComboCodes(seq)}}`).join(' + ');
    return `${stemStr} ⇒ ${lanesStr}`;
  };

  const results: EvaluatedBuild[] = [];
  const seen = new Set<string>();
  const perLaneLimit = topology.laneCount === 3 ? Math.min(8, Math.max(4, Math.round(beamWidth * 0.15))) : Math.min(14, Math.max(6, Math.round(beamWidth * 0.25)));
  const stemLimit = Math.min(stems.length, Math.max(10, Math.round(beamWidth * 0.4)));

  const trimmedStems = stems.slice(0, stemLimit);
  const lanePools = layout.lanes.map((laneIndices) =>
    (laneCandidatesByLen.get(laneIndices.length) ?? []).slice(0, perLaneLimit)
  );

  for (const stem of trimmedStems) {
    if (topology.laneCount === 2) {
      const [pool0, pool1] = lanePools;
      const sameLen = layout.lanes[0].length === layout.lanes[1].length;
      for (let i = 0; i < pool0.length; i += 1) {
        const jStart = sameLen ? i : 0;
        for (let j = jStart; j < pool1.length; j += 1) {
          const laneSeqs = [pool0[i], pool1[j]];
          const combo = assembleSlots(stem, laneSeqs);
          const key = combo.join('|');
          if (seen.has(key)) continue;
          seen.add(key);
          results.push(
            evaluateArchetypeCombo(formatForkedLabel(stem, laneSeqs), weapon, combo, rarity)
          );
        }
      }
    } else {
      const [pool0, pool1, pool2] = lanePools;
      const same01 = layout.lanes[0].length === layout.lanes[1].length;
      const same12 = layout.lanes[1].length === layout.lanes[2].length;
      for (let i = 0; i < pool0.length; i += 1) {
        const jStart = same01 ? i : 0;
        for (let j = jStart; j < pool1.length; j += 1) {
          const kStart = same12 ? j : 0;
          for (let k = kStart; k < pool2.length; k += 1) {
            const laneSeqs = [pool0[i], pool1[j], pool2[k]];
            const combo = assembleSlots(stem, laneSeqs);
            const key = combo.join('|');
            if (seen.has(key)) continue;
            seen.add(key);
            results.push(
              evaluateArchetypeCombo(formatForkedLabel(stem, laneSeqs), weapon, combo, rarity)
            );
          }
        }
      }
    }
  }

  return results;
}

/**
 * Beam-pruned combinatorial search for linear and forked weapon chassis.
 * Grows valid chains while keeping top Single-Target, top Swarm, and diverse-archetype
 * candidates at each step so broken synergies surface reliably.
 */
export function sweepBeamSearch(
  weapon: WeaponItem,
  rarity: Rarity,
  targetSlots: number,
  beamWidth = 90,
  topology?: SearchTopology
): EvaluatedBuild[] {
  if (topology && topology.kind === 'forked') {
    return sweepForkedBeamSearch(weapon, rarity, targetSlots, beamWidth, topology);
  }

  const frontier = runLinearBeamFrontier(weapon, rarity, targetSlots, beamWidth, MAX_CHAIN_DEPTH);
  return frontier
    .filter((f) => isLegalCompleteCombo(f.seq))
    .map((f) =>
      evaluateArchetypeCombo(formatComboCodes(f.seq), weapon, f.seq, rarity)
    );
}

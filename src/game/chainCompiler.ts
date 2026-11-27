import {
  CastNode,
  CastPlan,
  ModuleItem,
  MulticastPattern,
  TriggerBinding,
  WeaponItem,
} from './types';

export const MAX_CHAIN_DEPTH = 3;

interface IndexedModule {
  slotIndex: number;
  module: ModuleItem;
}

interface PendingModifiers {
  damageMult: number;
  speedMult: number;
  pierceAdd: number;
  bounceAdd: number;
  homingAdd: number;
  spreadAddDeg: number;
  count: number;
  pattern: MulticastPattern;
  slotIndices: number[];
}

function createEmptyModifiers(): PendingModifiers {
  return {
    damageMult: 1,
    speedMult: 1,
    pierceAdd: 0,
    bounceAdd: 0,
    homingAdd: 0,
    spreadAddDeg: 0,
    count: 1,
    pattern: 'single',
    slotIndices: [],
  };
}

function applyModifierToEnvelope(env: PendingModifiers, item: ModuleItem, slotIndex: number): void {
  env.slotIndices.push(slotIndex);
  if (item.damageMult) env.damageMult *= item.damageMult;
  if (item.speedMult) env.speedMult *= item.speedMult;
  if (item.pierceAdd) env.pierceAdd += item.pierceAdd;
  if (item.bounceAdd) env.bounceAdd += item.bounceAdd;
  if (item.homingAdd) env.homingAdd += item.homingAdd;
  if (item.spreadAddDeg) env.spreadAddDeg += item.spreadAddDeg;

  if (item.kind === 'multicast' && item.castCount) {
    // Stacking multicasts multiplies burst output cleanly (e.g., Twin + Tri-Fan = 6)
    env.count = Math.min(18, env.count * item.castCount);
    if (item.castPattern === 'ring') {
      env.pattern = 'ring';
    } else if (env.pattern === 'single') {
      env.pattern = item.castPattern ?? 'fan';
    }
  }
}

function buildNodeFromProjectile(
  proj: ModuleItem,
  slotIndex: number,
  env: PendingModifiers,
  weapon: WeaponItem,
  depth: number
): CastNode {
  const baseDamage = proj.baseDamage ?? 14;
  const baseSpeed = proj.baseSpeed ?? 640;
  const baseRadius = proj.bulletRadius ?? 5;
  const baseLife = proj.lifetime ?? 1.3;
  const baseSpread = proj.baseSpreadDeg ?? 3;

  return {
    projectileType: proj.projectileType ?? 'rivet',
    projectileName: proj.name,
    damage: Math.max(
      4,
      Math.round(baseDamage * env.damageMult * weapon.baseStats.damageMult)
    ),
    speed: Math.max(
      180,
      Math.round(baseSpeed * env.speedMult * weapon.baseStats.velocityMult)
    ),
    radius: baseRadius,
    lifetime: baseLife,
    pierce: (proj.basePierce ?? 0) + env.pierceAdd,
    bounces: (proj.baseBounces ?? 0) + env.bounceAdd,
    homing: env.homingAdd,
    spreadDeg: Math.max(0, baseSpread + env.spreadAddDeg + weapon.baseStats.spreadDeg),
    explosionRadius: proj.explosionRadius ?? 0,
    count: env.count,
    pattern: env.count > 1 ? (env.pattern === 'single' ? 'fan' : env.pattern) : 'single',
    slotIndices: [...env.slotIndices, slotIndex],
    depth,
    triggers: [],
  };
}

function buildFallbackPrimerNode(
  env: PendingModifiers,
  weapon: WeaponItem,
  depth: number
): CastNode {
  return {
    projectileType: 'rivet',
    projectileName: 'Brass Primer',
    damage: Math.max(5, Math.round(10 * env.damageMult * weapon.baseStats.damageMult)),
    speed: Math.round(620 * env.speedMult * weapon.baseStats.velocityMult),
    radius: 4.5,
    lifetime: 1.15,
    pierce: env.pierceAdd,
    bounces: env.bounceAdd,
    homing: env.homingAdd,
    spreadDeg: weapon.baseStats.spreadDeg + env.spreadAddDeg,
    explosionRadius: 0,
    count: env.count,
    pattern: env.count > 1 ? (env.pattern === 'single' ? 'fan' : env.pattern) : 'single',
    slotIndices: [...env.slotIndices],
    depth,
    triggers: [],
  };
}

function parseTriggerPayload(
  items: IndexedModule[],
  startIdx: number,
  weapon: WeaponItem,
  depth: number,
  slotDepths: Record<number, number>,
  slotBlockIndex: Record<number, number>,
  blockIdx: number,
  warnings: string[]
): { payload: CastNode | null; nextIdx: number } {
  if (startIdx >= items.length) {
    return { payload: null, nextIdx: startIdx };
  }

  if (depth > MAX_CHAIN_DEPTH) {
    warnings.push(`Trigger depth exceeds cap (${MAX_CHAIN_DEPTH}); deeper slots ignored.`);
    return { payload: null, nextIdx: items.length };
  }

  const env = createEmptyModifiers();
  let cursor = startIdx;

  while (cursor < items.length) {
    const entry = items[cursor];
    slotDepths[entry.slotIndex] = depth;
    slotBlockIndex[entry.slotIndex] = blockIdx;

    if (entry.module.kind === 'modifier' || entry.module.kind === 'multicast') {
      applyModifierToEnvelope(env, entry.module, entry.slotIndex);
      cursor += 1;
      continue;
    }

    if (entry.module.kind === 'projectile') {
      const node = buildNodeFromProjectile(
        entry.module,
        entry.slotIndex,
        env,
        weapon,
        depth
      );
      cursor += 1;

      // Check if a chained trigger immediately follows this payload projectile!
      if (cursor < items.length && items[cursor].module.kind === 'trigger') {
        const trigEntry = items[cursor];
        slotDepths[trigEntry.slotIndex] = depth;
        slotBlockIndex[trigEntry.slotIndex] = blockIdx;
        cursor += 1;

        const nested = parseTriggerPayload(
          items,
          cursor,
          weapon,
          depth + 1,
          slotDepths,
          slotBlockIndex,
          blockIdx,
          warnings
        );
        cursor = nested.nextIdx;

        if (nested.payload) {
          const binding: TriggerBinding = {
            event: trigEntry.module.triggerEvent ?? 'onHit',
            delay: trigEntry.module.triggerDelay ?? 0.45,
            slotIndex: trigEntry.slotIndex,
            triggerName: trigEntry.module.name,
            payload: nested.payload,
          };
          node.triggers.push(binding);
        } else {
          warnings.push(`${trigEntry.module.name} at Slot ${trigEntry.slotIndex + 1} needs a projectile after it.`);
        }
      }

      return { payload: node, nextIdx: cursor };
    }

    if (entry.module.kind === 'trigger') {
      // Trigger before any projectile at this depth: emit a lightweight primer carrying it
      const primer = buildFallbackPrimerNode(env, weapon, depth);
      cursor += 1;
      const nested = parseTriggerPayload(
        items,
        cursor,
        weapon,
        depth + 1,
        slotDepths,
        slotBlockIndex,
        blockIdx,
        warnings
      );
      cursor = nested.nextIdx;

      if (nested.payload) {
        primer.triggers.push({
          event: entry.module.triggerEvent ?? 'onHit',
          delay: entry.module.triggerDelay ?? 0.45,
          slotIndex: entry.slotIndex,
          triggerName: entry.module.name,
          payload: nested.payload,
        });
        return { payload: primer, nextIdx: cursor };
      } else {
        warnings.push(`${entry.module.name} at Slot ${entry.slotIndex + 1} has no following payload.`);
        return { payload: null, nextIdx: cursor };
      }
    }
  }

  // Only modifiers existed after trigger with no projectile -> emit primer with those modifiers
  if (env.slotIndices.length > 0) {
    warnings.push('Trigger payload has modifiers without a projectile (using Brass Primer).');
    return {
      payload: buildFallbackPrimerNode(env, weapon, depth),
      nextIdx: cursor,
    };
  }

  return { payload: null, nextIdx: cursor };
}

function estimateNodeBurst(node: CastNode): number {
  let total = node.count;
  for (const trig of node.triggers) {
    total += node.count * estimateNodeBurst(trig.payload);
  }
  return total;
}

function getNodeMaxDepth(node: CastNode): number {
  let max = node.depth;
  for (const trig of node.triggers) {
    max = Math.max(max, getNodeMaxDepth(trig.payload));
  }
  return max;
}

function formatNodeTree(node: CastNode): string {
  const countPrefix =
    node.count > 1
      ? node.pattern === 'ring'
        ? `${node.count}× Ring `
        : `${node.count}× `
      : '';
  const tags: string[] = [];
  if (node.homing > 0) tags.push('Homing');
  if (node.pierce > 0) tags.push(`+${node.pierce}P`);
  if (node.bounces > 0) tags.push(`+${node.bounces}B`);
  const tagText = tags.length > 0 ? ` [${tags.join(', ')}]` : '';

  let str = `${countPrefix}${node.projectileName}${tagText} (${node.damage} dmg)`;
  for (const trig of node.triggers) {
    const label =
      trig.event === 'onHit'
        ? 'On-Hit'
        : trig.event === 'onKill'
          ? 'On-Kill'
          : `${trig.delay.toFixed(2)}s Fuse`;
    str += `  →  ${label}  →  ${formatNodeTree(trig.payload)}`;
  }
  return str;
}

/**
 * Compiles a WeaponItem + its open-slot assignments into a deterministic
 * left-to-right CastPlan executed at 60fps with zero runtime allocations.
 */
export function compileCastPlan(
  weapon: WeaponItem,
  openSlots: Record<number, ModuleItem | null>
): CastPlan {
  const ordered: IndexedModule[] = [];
  let rawCooldownSum = 0;

  for (let i = 0; i < weapon.totalSlots; i += 1) {
    const mod = weapon.lockedSlots[i] ?? openSlots[i] ?? null;
    if (mod) {
      ordered.push({ slotIndex: i, module: mod });
      rawCooldownSum += mod.cooldownDelta;
    }
  }

  const slotDepths: Record<number, number> = {};
  const slotBlockIndex: Record<number, number> = {};
  const blocks: CastNode[] = [];
  const warnings: string[] = [];

  let cursor = 0;
  let env = createEmptyModifiers();

  while (cursor < ordered.length) {
    const blockIdx = blocks.length;
    const entry = ordered[cursor];
    slotDepths[entry.slotIndex] = 0;
    slotBlockIndex[entry.slotIndex] = blockIdx;

    if (entry.module.kind === 'modifier' || entry.module.kind === 'multicast') {
      applyModifierToEnvelope(env, entry.module, entry.slotIndex);
      cursor += 1;
      continue;
    }

    if (entry.module.kind === 'projectile') {
      const node = buildNodeFromProjectile(
        entry.module,
        entry.slotIndex,
        env,
        weapon,
        0
      );
      env = createEmptyModifiers();
      cursor += 1;

      // Attach trailing Trigger immediately after this projectile
      if (cursor < ordered.length && ordered[cursor].module.kind === 'trigger') {
        const trigEntry = ordered[cursor];
        slotDepths[trigEntry.slotIndex] = 0;
        slotBlockIndex[trigEntry.slotIndex] = blockIdx;
        cursor += 1;

        const nested = parseTriggerPayload(
          ordered,
          cursor,
          weapon,
          1,
          slotDepths,
          slotBlockIndex,
          blockIdx,
          warnings
        );
        cursor = nested.nextIdx;

        if (nested.payload) {
          node.triggers.push({
            event: trigEntry.module.triggerEvent ?? 'onHit',
            delay: trigEntry.module.triggerDelay ?? 0.45,
            slotIndex: trigEntry.slotIndex,
            triggerName: trigEntry.module.name,
            payload: nested.payload,
          });
        } else {
          warnings.push(
            `${trigEntry.module.name} at Slot ${trigEntry.slotIndex + 1} needs a projectile after it to fire.`
          );
        }
      }

      blocks.push(node);
      continue;
    }

    if (entry.module.kind === 'trigger') {
      const primer = buildFallbackPrimerNode(env, weapon, 0);
      env = createEmptyModifiers();
      cursor += 1;

      const nested = parseTriggerPayload(
        ordered,
        cursor,
        weapon,
        1,
        slotDepths,
        slotBlockIndex,
        blockIdx,
        warnings
      );
      cursor = nested.nextIdx;

      if (nested.payload) {
        primer.triggers.push({
          event: entry.module.triggerEvent ?? 'onHit',
          delay: entry.module.triggerDelay ?? 0.45,
          slotIndex: entry.slotIndex,
          triggerName: entry.module.name,
          payload: nested.payload,
        });
        blocks.push(primer);
      } else {
        warnings.push(
          `${entry.module.name} at Slot ${entry.slotIndex + 1} needs a projectile after it.`
        );
      }
    }
  }

  // If trailing modifiers exist with no projectile after them:
  // Apply them softly to the last cast block if one exists, or warn cleanly.
  if (env.slotIndices.length > 0) {
    if (blocks.length > 0) {
      const last = blocks[blocks.length - 1];
      last.damage = Math.max(4, Math.round(last.damage * env.damageMult));
      last.speed = Math.max(180, Math.round(last.speed * env.speedMult));
      last.pierce += env.pierceAdd;
      last.bounces += env.bounceAdd;
      last.homing += env.homingAdd;
      last.spreadDeg = Math.max(0, last.spreadDeg + env.spreadAddDeg);
      if (env.count > 1) {
        last.count = Math.min(18, last.count * env.count);
        last.pattern = env.pattern === 'ring' ? 'ring' : 'fan';
      }
      last.slotIndices.push(...env.slotIndices);
      for (const sIdx of env.slotIndices) {
        slotBlockIndex[sIdx] = blocks.length - 1;
      }
      warnings.push(
        'Trailing modifier(s) wrapped onto your previous shot — place modifiers before a projectile for exact targeting.'
      );
    } else {
      blocks.push(buildFallbackPrimerNode(env, weapon, 0));
      warnings.push('No projectile slotted — firing fallback Brass Primer.');
    }
  }

  if (blocks.length === 0) {
    blocks.push(buildFallbackPrimerNode(createEmptyModifiers(), weapon, 0));
    warnings.push('Weapon has no projectiles — firing fallback Brass Primer.');
  }

  const baseCycle = Math.max(0.11, rawCooldownSum / Math.max(1, blocks.length));
  const fireInterval = Math.max(
    0.075,
    Number((baseCycle * weapon.baseStats.cooldownMult).toFixed(3))
  );

  let maxDepth = 0;
  let estimatedBurst = 0;
  const summaryLines: string[] = [];

  blocks.forEach((blk, idx) => {
    maxDepth = Math.max(maxDepth, getNodeMaxDepth(blk));
    estimatedBurst += estimateNodeBurst(blk);
    const prefix = blocks.length > 1 ? `Cycle ${idx + 1}: ` : 'Primary: ';
    summaryLines.push(`${prefix}${formatNodeTree(blk)}`);
  });

  return {
    weaponId: weapon.id,
    weaponName: weapon.name,
    fireInterval,
    overchargeBonus: weapon.baseStats.overchargeBonus,
    blocks,
    maxDepth,
    estimatedBurst,
    slotDepths,
    slotBlockIndex,
    summaryLines,
    warnings,
  };
}

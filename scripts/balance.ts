import fs from 'fs';
import path from 'path';
import {
  BENCHMARK_HP,
  ComboMetrics,
  evaluateCastPlan,
} from '../src/game/balanceAnalyzer';
import {
  ALL_MODULE_ARCHETYPES,
  createModuleItem,
  createWeaponItem,
  MAX_RANDOM_WEAPON_LOCKS,
  MODULE_BLUEPRINTS,
  rollWeaponDrop,
} from '../src/game/catalog';
import { compileCastPlan } from '../src/game/chainCompiler';
import {
  BOSS_RELIC_DROP_CHANCE,
  createEmptyDefenseState,
  createPowerCubeItem,
  createRelicItem,
} from '../src/game/defenseCatalog';
import {
  compileDefenseProfile,
  computeArmorMitigation,
  computeEvadeChance,
  DefenseTierMetrics,
  evaluateDefenseMetrics,
  stepEvasionEntropy,
} from '../src/game/defenseCompiler';
import {
  CompiledDefenseProfile,
  CubeSynergyId,
  DefenseGridState,
  ModuleItem,
  PowerCubeType,
  Rarity,
  RelicId,
  WeaponItem,
} from '../src/game/types';

interface EvaluatedBuild {
  label: string;
  archetypes: string[];
  rarity: Rarity;
  weapon: WeaponItem;
  metrics: ComboMetrics;
}

interface AssertionResult {
  name: string;
  passed: boolean;
  detail: string;
}

function buildOpenSlots(
  archetypes: string[],
  rarity: Rarity
): Record<number, ModuleItem | null> {
  const slots: Record<number, ModuleItem | null> = {};
  archetypes.forEach((arch, idx) => {
    slots[idx] = createModuleItem(arch, rarity, false);
  });
  return slots;
}

function makeOpenWeapon(
  archetypeId: string,
  rarity: Rarity,
  totalSlots: number
): WeaponItem {
  return createWeaponItem(archetypeId, rarity, {
    forcedSlots: totalSlots,
    forcedLockedSlots: {},
  });
}

function evaluateArchetypeCombo(
  label: string,
  weapon: WeaponItem,
  archetypes: string[],
  rarity: Rarity
): EvaluatedBuild {
  const openSlots = buildOpenSlots(archetypes, rarity);
  const plan = compileCastPlan(weapon, openSlots);
  const metrics = evaluateCastPlan(plan, weapon);
  return { label, archetypes, rarity, weapon, metrics };
}

function formatComboCodes(archetypes: string[]): string {
  return archetypes
    .map((id) => MODULE_BLUEPRINTS[id]?.shortCode ?? id)
    .join(' → ');
}

// ==================== 1. HARD INVARIANT ASSERTIONS ====================

function runInvariantAssertions(): AssertionResult[] {
  const results: AssertionResult[] = [];

  // Assertion 1: -90% parent damage penalty strictly propagates to Depth 1 AND Depth 2 triggered children
  {
    const wpn = makeOpenWeapon('sopwith_rivet', 'standard', 6); // 1.0x chassis
    const minus90Mod: ModuleItem = {
      id: 'test_minus90',
      archetypeId: 'test_minus90',
      kind: 'modifier',
      rarity: 'standard',
      name: 'Test -90% Damper',
      shortCode: '-90%',
      summary: 'Synthetic -90% damage test modifier.',
      cooldownDelta: 0,
      damageMult: 0.1,
    };
    const openSlots: Record<number, ModuleItem | null> = {
      0: minus90Mod,
      1: createModuleItem('rivet_bolt', 'standard', false), // 16 base -> 0.10x => 2 dmg
      2: createModuleItem('on_hit_trigger', 'standard', false), // 0.75x => child mult 0.075
      3: createModuleItem('flak_canister', 'standard', false), // 24 base -> 0.075x => 2 dmg (raw 1.8)
      4: createModuleItem('on_kill_trigger', 'standard', false), // 2.20x => grandchild mult 0.165
      5: createModuleItem('sawtooth_disc', 'standard', false), // 30 base -> 0.165x => 5 dmg (raw 4.95)
    };
    const plan = compileCastPlan(wpn, openSlots);
    const d0 = plan.blocks[0];
    const d1 = d0?.triggers[0]?.payload;
    const d2 = d1?.triggers[0]?.payload;

    const ok =
      Boolean(d0 && d1 && d2) &&
      Math.abs(d0.chainDamageMult - 0.1) < 0.001 &&
      Math.abs(d1!.chainDamageMult - 0.075) < 0.001 &&
      Math.abs(d2!.chainDamageMult - 0.165) < 0.001 &&
      d0.damage === 2 &&
      d1!.damage === 2 &&
      d2!.damage === 5;

    results.push({
      name: 'Parent -90% penalty inherits across Depth 0 → 1 → 2',
      passed: ok,
      detail: `D0=${d0?.chainDamageMult}x (${d0?.damage} dmg), D1=${d1?.chainDamageMult}x (${d1?.damage} dmg), D2=${d2?.chainDamageMult}x (${d2?.damage} dmg)`,
    });
  }

  // Assertion 2: Parent multicast penalty (Twin Barrel 0.85x) inherits into triggered child
  {
    const wpn = makeOpenWeapon('sopwith_rivet', 'standard', 4);
    const plan = compileCastPlan(
      wpn,
      buildOpenSlots(['twin_barrel', 'rivet_bolt', 'on_hit_trigger', 'flak_canister'], 'standard')
    );
    const d0 = plan.blocks[0];
    const d1 = d0?.triggers[0]?.payload;
    const expectedD1Mult = 0.85 * 0.75; // 0.6375
    const expectedD1Dmg = Math.round(24 * expectedD1Mult); // 15

    const ok =
      Boolean(d0 && d1) &&
      Math.abs(d0.chainDamageMult - 0.85) < 0.001 &&
      Math.abs(d1!.chainDamageMult - expectedD1Mult) < 0.001 &&
      d1!.damage === expectedD1Dmg;

    results.push({
      name: 'Parent multicast penalty (Twin 0.85×) inherits into On-Hit child',
      passed: ok,
      detail: `D0=${d0?.chainDamageMult}x (${d0?.damage} dmg), D1=${d1?.chainDamageMult}x (${d1?.damage} dmg, expected ${expectedD1Dmg})`,
    });
  }

  // Assertion 3: Weapon chassis base damageMult applies ONCE per node (no compounding)
  {
    const wpn = makeOpenWeapon('brimstone_flak', 'standard', 5); // 1.24x chassis
    const plan = compileCastPlan(
      wpn,
      buildOpenSlots(
        ['rivet_bolt', 'fuse_timer_trigger', 'rivet_bolt', 'fuse_timer_trigger', 'rivet_bolt'],
        'standard'
      )
    );
    const d0 = plan.blocks[0];
    const d1 = d0?.triggers[0]?.payload;
    const d2 = d1?.triggers[0]?.payload;
    const expectedDmg = Math.round(16 * 1.24); // 20 at every depth since Fuse is 1.0x

    const ok =
      Boolean(d0 && d1 && d2) &&
      d0.damage === expectedDmg &&
      d1!.damage === expectedDmg &&
      d2!.damage === expectedDmg;

    results.push({
      name: 'Weapon chassis baseStats.damageMult (1.24×) does not double-compound',
      passed: ok,
      detail: `D0=${d0?.damage}, D1=${d1?.damage}, D2=${d2?.damage} (expected ${expectedDmg} at all 3 depths)`,
    });
  }

  // Assertion 4: Trailing modifiers/triggers do NOT wrap around or add cooldown penalty
  {
    const wpn = makeOpenWeapon('sopwith_rivet', 'standard', 4);
    const cleanPlan = compileCastPlan(
      wpn,
      buildOpenSlots(['rivet_bolt'], 'standard')
    );
    const trailingPlan = compileCastPlan(
      wpn,
      buildOpenSlots(['rivet_bolt', 'heavy_brass', 'twin_barrel', 'on_hit_trigger'], 'standard')
    );

    const ok =
      trailingPlan.blocks.length === 1 &&
      trailingPlan.blocks[0].damage === cleanPlan.blocks[0].damage &&
      trailingPlan.blocks[0].count === 1 &&
      trailingPlan.fireInterval === cleanPlan.fireInterval &&
      Boolean(trailingPlan.unusedSlots[1]) &&
      Boolean(trailingPlan.unusedSlots[2]) &&
      Boolean(trailingPlan.unusedSlots[3]);

    results.push({
      name: 'Trailing modifiers/triggers never wrap and add 0 cooldown overhead',
      passed: ok,
      detail: `Clean=${cleanPlan.blocks[0].damage} dmg @ ${cleanPlan.fireInterval}s vs Trailing=${trailingPlan.blocks[0].damage} dmg @ ${trailingPlan.fireInterval}s (unused: ${Object.keys(trailingPlan.unusedSlots).join(',')})`,
    });
  }

  // Assertion 5: 1,000-sample weapon lock fuzz test (zero bricked trailing locks, <= 3 locks)
  {
    let violations = 0;
    let firstViolation = '';
    for (let i = 0; i < 1000; i += 1) {
      const wave = 1 + (i % 10);
      const wpn = rollWeaponDrop(wave);
      const lockKeys = Object.keys(wpn.lockedSlots).map(Number);

      if (lockKeys.length > MAX_RANDOM_WEAPON_LOCKS) {
        violations += 1;
        if (!firstViolation) firstViolation = `Exceeds ${MAX_RANDOM_WEAPON_LOCKS} locks (${lockKeys.length})`;
      }

      for (const pos of lockKeys) {
        const mod = wpn.lockedSlots[pos];
        if (mod.kind !== 'projectile') {
          let canFollowWithProj = false;
          for (let j = pos + 1; j < wpn.totalSlots; j += 1) {
            const after = wpn.lockedSlots[j];
            if (!after || after.kind === 'projectile') {
              canFollowWithProj = true;
              break;
            }
          }
          if (!canFollowWithProj) {
            violations += 1;
            if (!firstViolation) {
              firstViolation = `${wpn.name} (${wpn.totalSlots}s) locked ${mod.kind} at slot ${pos} with no valid following slot`;
            }
          }
        }
        if (mod.kind === 'trigger') {
          if (pos === 0 || pos === wpn.totalSlots - 1) {
            violations += 1;
            if (!firstViolation) firstViolation = `Locked trigger at boundary slot ${pos}`;
          }
          if (wpn.lockedSlots[pos + 1]?.kind === 'trigger') {
            violations += 1;
            if (!firstViolation) firstViolation = `Back-to-back locked triggers at slots ${pos},${pos + 1}`;
          }
        }
      }
    }

    results.push({
      name: '1,000-sample weapon drop fuzzer: zero unusable trailing locks & <= 3 locks',
      passed: violations === 0,
      detail: violations === 0 ? '1,000 / 1,000 dropped weapons valid' : `${violations} violations (e.g. ${firstViolation})`,
    });
  }

  // Assertion 6: Proj1 + Multicast + Trigger + Proj2 never applies Multicast to Proj1 or spawns a Brass Primer;
  // resolves Trigger onto Proj1 and forwards Multicast cleanly onto Proj2 (matching Proj1 + Trigger + Multicast + Proj2)
  {
    const wpn = makeOpenWeapon('sopwith_rivet', 'standard', 4);
    const modBeforeTrig = compileCastPlan(
      wpn,
      buildOpenSlots(['rivet_bolt', 'twin_barrel', 'on_hit_trigger', 'flak_canister'], 'standard')
    );
    const modAfterTrig = compileCastPlan(
      wpn,
      buildOpenSlots(['rivet_bolt', 'on_hit_trigger', 'twin_barrel', 'flak_canister'], 'standard')
    );

    const a0 = modBeforeTrig.blocks[0];
    const a1 = a0?.triggers[0]?.payload;
    const b0 = modAfterTrig.blocks[0];
    const b1 = b0?.triggers[0]?.payload;
    const hasPrimer = modBeforeTrig.blocks.some((blk) => blk.projectileName === 'Brass Primer');

    const ok =
      modBeforeTrig.blocks.length === 1 &&
      !hasPrimer &&
      Boolean(a0 && a1 && b0 && b1) &&
      a0.count === 1 &&
      a0.damage === b0.damage &&
      a0.triggers.length === 1 &&
      a1!.count === 2 &&
      a1!.damage === b1!.damage &&
      a1!.chainDamageMult === b1!.chainDamageMult &&
      modBeforeTrig.slotDepths[1] === 1 &&
      modBeforeTrig.slotDepths[2] === 0 &&
      modBeforeTrig.fireInterval === modAfterTrig.fireInterval;

    results.push({
      name: 'Proj1 + Multicast + Trigger + Proj2 applies Multicast strictly forward to Proj2 (0 phantom primers)',
      passed: ok,
      detail: `Blocks=${modBeforeTrig.blocks.length}, P1=${a0?.count}x (${a0?.damage} dmg), P2=${a1?.count}x (${a1?.damage} dmg), Matches [P1+Trig+Multi+P2]=${a1?.damage === b1?.damage && a1?.count === b1?.count}`,
    });
  }

  // Assertion 7: Orphaned [Multicast, Trigger, Proj2] marks Trigger unused with zero Brass Primer and forwards Multicast to Proj2
  {
    const wpn = makeOpenWeapon('sopwith_rivet', 'standard', 3);
    const plan = compileCastPlan(
      wpn,
      buildOpenSlots(['twin_barrel', 'on_hit_trigger', 'flak_canister'], 'standard')
    );
    const b0 = plan.blocks[0];
    const hasPrimer = plan.blocks.some((blk) => blk.projectileName === 'Brass Primer');
    const ok =
      plan.blocks.length === 1 &&
      !hasPrimer &&
      Boolean(plan.unusedSlots[1]) &&
      !plan.unusedSlots[0] &&
      !plan.unusedSlots[2] &&
      b0?.projectileType === 'flak' &&
      b0?.count === 2;

    results.push({
      name: 'Orphaned [Multicast, Trigger, Proj2] flags Trigger unused with 0 Brass Primer & forwards Multicast',
      passed: ok,
      detail: `Blocks=${plan.blocks.length}, Primary=${b0?.count}x ${b0?.projectileName}, UnusedSlots=${Object.keys(plan.unusedSlots).join(',')}`,
    });
  }

  // Assertion 8: Armor & Evasion strictly never reach 100% + Boss Relic drop <= 10%
  {
    const maxArmGrid = makeDefenseGrid(3, 3, Array(9).fill({ type: 'armor', synergyId: null }), 'mythic');
    const armProf = compileDefenseProfile(maxArmGrid, [createRelicItem('ironclad_bulwark')]);
    const armMit = computeArmorMitigation(armProf.armor, 10, armProf.armorCap);
    const extremeArmMit = computeArmorMitigation(999999, 1, 0.99);

    const maxEvaGrid = makeDefenseGrid(3, 3, Array(9).fill({ type: 'evasion', synergyId: null }), 'mythic');
    const evaProf = compileDefenseProfile(maxEvaGrid, [createRelicItem('ghostwing_gyro')]);
    const evaChance = computeEvadeChance(evaProf.evasion, 10, evaProf.evasionCap);
    const extremeEva = computeEvadeChance(999999, 1, 0.99);

    const ok =
      armMit <= 0.9 &&
      armMit < 1.0 &&
      extremeArmMit < 1.0 &&
      evaChance <= 0.85 &&
      evaChance < 1.0 &&
      extremeEva < 1.0 &&
      BOSS_RELIC_DROP_CHANCE > 0 &&
      BOSS_RELIC_DROP_CHANCE <= 0.1;

    results.push({
      name: 'Defense hard caps strictly < 100% & Boss-only Relic drop <= 10%',
      passed: ok,
      detail: `MaxArm=${Math.round(armMit * 100)}% (cap ${Math.round(armProf.armorCap * 100)}%), MaxEva=${Math.round(evaChance * 100)}% (cap ${Math.round(evaProf.evasionCap * 100)}%), BossRelic=${Math.round(BOSS_RELIC_DROP_CHANCE * 100)}%`,
    });
  }

  // Assertion 9: PoE Deterministic Entropy matches target evade rate within +-0.5% with zero hit clusters at 75%+
  {
    let entropy = 23;
    let evades = 0;
    let consecutiveHits = 0;
    let maxConsecutiveHits = 0;
    const samples = 10000;
    const targetEvade = 0.75;

    for (let i = 0; i < samples; i += 1) {
      const step = stepEvasionEntropy(entropy, targetEvade);
      entropy = step.nextEntropy;
      if (!step.hit) {
        evades += 1;
        consecutiveHits = 0;
      } else {
        consecutiveHits += 1;
        if (consecutiveHits > maxConsecutiveHits) maxConsecutiveHits = consecutiveHits;
      }
    }
    const observedRate = evades / samples;
    const ok = Math.abs(observedRate - targetEvade) < 0.005 && maxConsecutiveHits === 1;

    results.push({
      name: 'PoE Evasion Entropy converges cleanly with zero unlucky hit streaks',
      passed: ok,
      detail: `Target=75.0% -> Observed=${(observedRate * 100).toFixed(2)}%, MaxConsecutiveHits=${maxConsecutiveHits}`,
    });
  }

  // Assertion 10: Activated Cube-Owned Synergy layout strictly beats unactivated layout,
  // and High-Output Plain cubes remain genuinely viable (A/S internal tier)
  {
    // Unactivated layout (same synergy cubes placed in positions that do NOT satisfy their rules)
    const unactivatedGrid = makeDefenseGrid(
      3,
      3,
      [
        { type: 'armor', synergyId: 'bulkhead_core' }, // needs interior, placed in corner!
        { type: 'evasion', synergyId: 'wingtip_slipstream' }, // needs corner, placed on edge!
        { type: 'shield', synergyId: 'capacitor_link' }, // needs adj shield, isolated!
        { type: 'evasion', synergyId: 'wingtip_slipstream' }, // needs corner, placed on edge!
        { type: 'evasion', synergyId: 'featherweight_edge' }, // needs edge, placed in center!
        { type: 'hull', synergyId: 'cross_spar_anchor' }, // needs adj ARM + SHD, has neither!
        { type: 'armor', synergyId: 'riveted_seam' }, // needs adj ARM, has none!
        { type: 'hull', synergyId: 'twin_keel_mount' }, // needs adj HUL, has none!
        { type: 'shield', synergyId: 'capacitor_link' }, // needs adj SHD, neighbors are HUL only!
      ],
      'ace'
    );
    const unactProf = compileDefenseProfile(unactivatedGrid, []);
    const unactMetrics = evaluateDefenseMetrics(unactProf);

    // Properly arranged Synergy Grid (all 9 cubes satisfy their personal spatial rules!)
    const activatedGrid = makeDefenseGrid(
      3,
      3,
      [
        { type: 'evasion', synergyId: 'wingtip_slipstream' }, // corner
        { type: 'armor', synergyId: 'riveted_seam' }, // adj to center armor
        { type: 'evasion', synergyId: 'wingtip_slipstream' }, // corner
        { type: 'shield', synergyId: 'aegis_conductor' }, // adj to SHD (6) & HUL (7? wait: adj to 0 EVA, 4 ARM, 6 SHD -> make 0 SHD? Let's craft exact 9/9!)
        { type: 'armor', synergyId: 'bulkhead_core' }, // interior
        { type: 'hull', synergyId: 'cross_spar_anchor' }, // adj to ARM (4) & SHD (8)
        { type: 'shield', synergyId: 'capacitor_link' }, // adj to SHD (3)
        { type: 'hull', synergyId: 'twin_keel_mount' }, // adj to HUL? wait: cell 7 adj to 4,6,8
        { type: 'shield', synergyId: 'tri_phase_coil' }, // row 2 has SHD, HUL, SHD -> use col 2: EVA, HUL, SHD (3 types!)
      ],
      'ace'
    );
    // Let's verify exact 9/9 spatial grid cleanly:
    // R0: [0: EVA wingtip_slipstream (corner)] [1: ARM riveted_seam (adj 4 ARM)] [2: EVA wingtip_slipstream (corner)]
    // R1: [3: SHD tri_phase_coil (row1: SHD,ARM,HUL)] [4: ARM bulkhead_core (interior)] [5: HUL cross_spar_anchor (adj 4 ARM, 8 SHD)]
    // R2: [6: SHD capacitor_link (adj 3 SHD)] [7: HUL reinforced_frame (adj 4,6,8 -> 3 cubes!)] [8: SHD aegis_conductor (adj 5 HUL, 7 HUL)]
    activatedGrid.cells[3] = createPowerCubeItem('shield', 'ace', {
      allowAffix: false,
      synergyId: 'tri_phase_coil',
    });
    activatedGrid.cells[7] = createPowerCubeItem('hull', 'ace', {
      allowAffix: false,
      synergyId: 'reinforced_frame',
    });
    activatedGrid.cells[8] = createPowerCubeItem('shield', 'ace', {
      allowAffix: false,
      synergyId: 'aegis_conductor',
    });

    const actProf = compileDefenseProfile(activatedGrid, []);
    const actMetrics = evaluateDefenseMetrics(actProf);

    // Plain High-Output 9-cube Ace Grid (zero synergy traits, boosted raw stats!)
    const plainGrid = makeDefenseGrid(
      3,
      3,
      [
        { type: 'armor', synergyId: null },
        { type: 'evasion', synergyId: null },
        { type: 'shield', synergyId: null },
        { type: 'evasion', synergyId: null },
        { type: 'hull', synergyId: null },
        { type: 'armor', synergyId: null },
        { type: 'shield', synergyId: null },
        { type: 'armor', synergyId: null },
        { type: 'evasion', synergyId: null },
      ],
      'ace'
    );
    const plainProf = compileDefenseProfile(plainGrid, []);
    const plainMetrics = evaluateDefenseMetrics(plainProf);

    const ok =
      unactProf.activeSynergyCount === 0 &&
      actProf.activeSynergyCount === 9 &&
      plainProf.plainCubeCount === 9 &&
      actMetrics.compositeEhp > unactMetrics.compositeEhp * 1.25 &&
      actMetrics.compositeEhp > plainMetrics.compositeEhp &&
      ['S+', 'S', 'A'].includes(plainMetrics.overallTier) &&
      ['S+', 'S', 'A'].includes(actMetrics.overallTier);

    results.push({
      name: 'Activated Cube Synergies beat unactivated grids & High-Output Plain builds reach A/S tier',
      passed: ok,
      detail: `Unact(0/9)=${unactMetrics.compositeEhp} (${unactMetrics.overallTier}) < Plain(9H-O)=${plainMetrics.compositeEhp} (${plainMetrics.overallTier}) < Active(9/9)=${actMetrics.compositeEhp} (${actMetrics.overallTier})`,
    });
  }

  // Assertion 11: Zero-start Wave 1 pilot survives at least 6 Tabby Scout hits cleanly
  {
    const empty = createEmptyDefenseState();
    const prof = compileDefenseProfile(empty.grid, empty.equippedRelics);
    const m = evaluateDefenseMetrics(prof, 1);
    const ok = prof.maxHull === 100 && prof.maxShield === 0 && m.wave1ScoutHitsToDie >= 6.0;

    results.push({
      name: 'Zero-start Wave 1 pilot (0 Cubes, 0 Relics) survives >= 6 Tabby Scout hits',
      passed: ok,
      detail: `Hull=${prof.maxHull}, ES=${prof.maxShield}, Wave1HitsToDie=${m.wave1ScoutHitsToDie}`,
    });
  }

  // Assertion 12: Extensible 4×4 Power Cube Grid evaluates spatial Cube Synergies accurately
  {
    const grid4x4 = makeDefenseGrid(
      4,
      4,
      [
        { type: 'evasion', synergyId: 'wingtip_slipstream' }, // (0,0) corner -> ACTIVE
        { type: 'evasion', synergyId: 'drafting_pair' }, // (0,1) adj (0,0) EVA -> ACTIVE
        { type: 'shield', synergyId: 'capacitor_link' }, // (0,2) adj (0,3) SHD -> ACTIVE
        { type: 'shield', synergyId: 'capacitor_link' }, // (0,3) adj (0,2) SHD -> ACTIVE
        { type: 'armor', synergyId: 'riveted_seam' }, // (1,0) adj (1,1) ARM -> ACTIVE
        { type: 'armor', synergyId: 'bulkhead_core' }, // (1,1) interior -> ACTIVE
        { type: 'armor', synergyId: 'bulkhead_core' }, // (1,2) interior -> ACTIVE
        { type: 'hull', synergyId: 'cross_spar_anchor' }, // (1,3) adj (1,2) ARM & (0,3) SHD -> ACTIVE
        { type: 'hull', synergyId: 'twin_keel_mount' }, // (2,0) adj (3,0) HUL -> ACTIVE
        { type: 'hull', synergyId: 'reinforced_frame' }, // (2,1) interior 4 neighbors -> ACTIVE
        { type: 'shield', synergyId: 'tri_phase_coil' }, // (2,2) col 2 has SHD, ARM, SHD, HUL -> ACTIVE
        { type: 'armor', synergyId: 'composite_brace' }, // (2,3) adj HUL(1,3), SHD(2,2), EVA(3,3) -> ACTIVE
        { type: 'hull', synergyId: 'twin_keel_mount' }, // (3,0) adj (2,0) HUL -> ACTIVE
        { type: 'shield', synergyId: 'aegis_conductor' }, // (3,1) adj HUL(2,1) & HUL(3,0) -> ACTIVE
        { type: 'hull', synergyId: null }, // (3,2) Plain High-Output
        { type: 'evasion', synergyId: 'wingtip_slipstream' }, // (3,3) corner -> ACTIVE
      ],
      'brass'
    );
    const prof = compileDefenseProfile(grid4x4, []);
    const ok =
      prof.gridRows === 4 &&
      prof.gridCols === 4 &&
      prof.slottedCubeCount === 16 &&
      prof.totalSynergyCubes === 15 &&
      prof.activeSynergyCount === 15 &&
      prof.plainCubeCount === 1;

    results.push({
      name: 'Extensible 4×4 Power Cube Grid evaluates spatial Cube Synergies accurately',
      passed: ok,
      detail: `4×4 cells=${prof.slottedCubeCount}, ActiveSynergies=${prof.activeSynergyCount}/${prof.totalSynergyCubes}, Plain=${prof.plainCubeCount}`,
    });
  }

  return results;
}

interface EvaluatedDefenseBuild {
  label: string;
  profile: CompiledDefenseProfile;
  metrics: DefenseTierMetrics;
}

interface GridCellSpec {
  type: PowerCubeType;
  synergyId: CubeSynergyId | null;
}

function makeDefenseGrid(
  rows: number,
  cols: number,
  specs: Array<GridCellSpec | null>,
  rarity: Rarity
): DefenseGridState {
  return {
    rows,
    cols,
    cells: specs.map((s) =>
      s
        ? createPowerCubeItem(s.type, rarity, {
            allowAffix: false,
            synergyId: s.synergyId,
          })
        : null
    ),
  };
}

function runDefenseBenchmarks(): EvaluatedDefenseBuild[] {
  const activeHybridCells: GridCellSpec[] = [
    { type: 'evasion', synergyId: 'wingtip_slipstream' },
    { type: 'armor', synergyId: 'riveted_seam' },
    { type: 'evasion', synergyId: 'wingtip_slipstream' },
    { type: 'shield', synergyId: 'tri_phase_coil' },
    { type: 'armor', synergyId: 'bulkhead_core' },
    { type: 'hull', synergyId: 'cross_spar_anchor' },
    { type: 'shield', synergyId: 'capacitor_link' },
    { type: 'hull', synergyId: 'reinforced_frame' },
    { type: 'shield', synergyId: 'aegis_conductor' },
  ];

  const specs: Array<{
    label: string;
    rarity: Rarity;
    cells: Array<GridCellSpec | null>;
    relics: RelicId[];
  }> = [
    {
      label: 'Zero-Start Baseline (0 Cubes · 0 Relics)',
      rarity: 'standard',
      cells: Array(9).fill(null),
      relics: [],
    },
    {
      label: 'Unactivated 9-Cube Synergy Grid (Ace · 0/9 Active)',
      rarity: 'ace',
      cells: [
        { type: 'armor', synergyId: 'bulkhead_core' },
        { type: 'evasion', synergyId: 'wingtip_slipstream' },
        { type: 'shield', synergyId: 'capacitor_link' },
        { type: 'evasion', synergyId: 'wingtip_slipstream' },
        { type: 'evasion', synergyId: 'featherweight_edge' },
        { type: 'hull', synergyId: 'cross_spar_anchor' },
        { type: 'armor', synergyId: 'riveted_seam' },
        { type: 'hull', synergyId: 'twin_keel_mount' },
        { type: 'shield', synergyId: 'capacitor_link' },
      ],
      relics: [],
    },
    {
      label: 'High-Output Plain Grid (9 Ace Plain · 0 Relics)',
      rarity: 'ace',
      cells: [
        { type: 'armor', synergyId: null },
        { type: 'evasion', synergyId: null },
        { type: 'shield', synergyId: null },
        { type: 'evasion', synergyId: null },
        { type: 'hull', synergyId: null },
        { type: 'armor', synergyId: null },
        { type: 'shield', synergyId: null },
        { type: 'armor', synergyId: null },
        { type: 'evasion', synergyId: null },
      ],
      relics: [],
    },
    {
      label: 'Activated Hybrid Synergy Grid (9 Ace · 9/9 Active · 0 Relics)',
      rarity: 'ace',
      cells: activeHybridCells,
      relics: [],
    },
    {
      label: 'Synergy Master Tri-Core (9 Ace · TriCore + Aegis + Baffle)',
      rarity: 'ace',
      cells: activeHybridCells,
      relics: ['tricore_regulator', 'brass_aegis_fuse', 'trench_coat_baffle'],
    },
    {
      label: 'Pure Armor Ironclad (9 Ace ARM · Bulwark + Baffle + Scarf)',
      rarity: 'ace',
      cells: [
        { type: 'armor', synergyId: 'riveted_seam' },
        { type: 'armor', synergyId: 'riveted_seam' },
        { type: 'armor', synergyId: 'riveted_seam' },
        { type: 'armor', synergyId: 'riveted_seam' },
        { type: 'armor', synergyId: 'bulkhead_core' },
        { type: 'armor', synergyId: 'riveted_seam' },
        { type: 'armor', synergyId: 'riveted_seam' },
        { type: 'armor', synergyId: 'riveted_seam' },
        { type: 'armor', synergyId: 'riveted_seam' },
      ],
      relics: ['ironclad_bulwark', 'trench_coat_baffle', 'aces_silk_scarf'],
    },
    {
      label: 'Evasion Ghostwing (6 EVA / 3 SHD Ace · Ghostwing + Dynamo + Scarf)',
      rarity: 'ace',
      cells: [
        { type: 'evasion', synergyId: 'wingtip_slipstream' },
        { type: 'evasion', synergyId: 'drafting_pair' },
        { type: 'evasion', synergyId: 'wingtip_slipstream' },
        { type: 'shield', synergyId: 'capacitor_link' },
        { type: 'shield', synergyId: 'aegis_conductor' },
        { type: 'shield', synergyId: 'capacitor_link' },
        { type: 'evasion', synergyId: 'wingtip_slipstream' },
        { type: 'evasion', synergyId: 'featherweight_edge' },
        { type: 'evasion', synergyId: 'wingtip_slipstream' },
      ],
      relics: ['ghostwing_gyro', 'aether_dynamo', 'aces_silk_scarf'],
    },
    {
      label: 'Pure Shield Dynamo (9 Ace SHD · Dynamo + Aegis + Siphon)',
      rarity: 'ace',
      cells: [
        { type: 'shield', synergyId: 'capacitor_link' },
        { type: 'shield', synergyId: 'aegis_conductor' },
        { type: 'shield', synergyId: 'capacitor_link' },
        { type: 'shield', synergyId: 'aegis_conductor' },
        { type: 'shield', synergyId: 'aegis_conductor' },
        { type: 'shield', synergyId: 'aegis_conductor' },
        { type: 'shield', synergyId: 'capacitor_link' },
        { type: 'shield', synergyId: 'aegis_conductor' },
        { type: 'shield', synergyId: 'capacitor_link' },
      ],
      relics: ['aether_dynamo', 'brass_aegis_fuse', 'clockwork_siphon'],
    },
    {
      label: 'Hull Dreadnought (6 HUL / 3 ARM Ace · Rivets + Baffle + Scarf)',
      rarity: 'ace',
      cells: [
        { type: 'hull', synergyId: 'twin_keel_mount' },
        { type: 'hull', synergyId: 'reinforced_frame' },
        { type: 'hull', synergyId: 'twin_keel_mount' },
        { type: 'armor', synergyId: 'riveted_seam' },
        { type: 'armor', synergyId: 'bulkhead_core' },
        { type: 'armor', synergyId: 'riveted_seam' },
        { type: 'hull', synergyId: 'twin_keel_mount' },
        { type: 'hull', synergyId: 'reinforced_frame' },
        { type: 'hull', synergyId: 'twin_keel_mount' },
      ],
      relics: ['dreadnought_rivets', 'trench_coat_baffle', 'aces_silk_scarf'],
    },
    {
      label: 'Endgame Legendary Synergy (9 Mythic · TriCore + Aegis + Baffle)',
      rarity: 'mythic',
      cells: activeHybridCells,
      relics: ['tricore_regulator', 'brass_aegis_fuse', 'trench_coat_baffle'],
    },
  ];

  return specs.map((s) => {
    const grid = makeDefenseGrid(3, 3, s.cells, s.rarity);
    const relics = s.relics.map((id) => createRelicItem(id));
    const profile = compileDefenseProfile(grid, relics);
    const metrics = evaluateDefenseMetrics(profile, 3);
    return { label: s.label, profile, metrics };
  });
}

// ==================== 2. CURATED BENCHMARK MATRIX ====================

function runCuratedBenchmarks(): EvaluatedBuild[] {
  const specs: Array<{
    label: string;
    weaponArch: string;
    rarity: Rarity;
    slots: number;
    combo: string[];
  }> = [
    {
      label: 'Starter 3s · Rivet → On-Hit → Arc',
      weaponArch: 'sopwith_rivet',
      rarity: 'standard',
      slots: 3,
      combo: ['rivet_bolt', 'on_hit_trigger', 'arc_spark'],
    },
    {
      label: 'Early 3s · Twin + Heavy + Flak',
      weaponArch: 'sopwith_rivet',
      rarity: 'standard',
      slots: 3,
      combo: ['twin_barrel', 'heavy_brass', 'flak_canister'],
    },
    {
      label: 'Early 3s · Flak → On-Kill → Flak',
      weaponArch: 'brimstone_flak',
      rarity: 'standard',
      slots: 3,
      combo: ['flak_canister', 'on_kill_trigger', 'flak_canister'],
    },
    {
      label: 'Early 3s · Rivet → 0.45s Fuse → Sawtooth',
      weaponArch: 'sopwith_rivet',
      rarity: 'standard',
      slots: 3,
      combo: ['rivet_bolt', 'fuse_timer_trigger', 'sawtooth_disc'],
    },
    {
      label: 'Mid 4s · Homing + Tri-Fan + Arc',
      weaponArch: 'valkyrie_seeker',
      rarity: 'brass',
      slots: 4,
      combo: ['whisker_seeker', 'tri_fan', 'heavy_brass', 'arc_spark'],
    },
    {
      label: 'Mid 5s · Heavy + Rivet → On-Hit → Twin + Flak',
      weaponArch: 'brimstone_flak',
      rarity: 'ace',
      slots: 5,
      combo: ['heavy_brass', 'rivet_bolt', 'on_hit_trigger', 'twin_barrel', 'flak_canister'],
    },
    {
      label: 'Mid 5s · Pierce + Sawtooth → On-Kill → Nova + Flare',
      weaponArch: 'sparkcoil_detonator',
      rarity: 'ace',
      slots: 5,
      combo: ['piercing_nose', 'sawtooth_disc', 'on_kill_trigger', 'brass_nova', 'incendiary_flare'],
    },
    {
      label: 'Endgame 8s Boss · Heavy ×2 + Homing + Saw → Hit → Heavy + Twin + Flare',
      weaponArch: 'clockwork_rotary',
      rarity: 'mythic',
      slots: 8,
      combo: [
        'heavy_brass',
        'heavy_brass',
        'whisker_seeker',
        'sawtooth_disc',
        'on_hit_trigger',
        'heavy_brass',
        'twin_barrel',
        'incendiary_flare',
      ],
    },
    {
      label: 'Endgame 8s Swarm · Pierce + Twin + Flak → Kill → Nova + Heavy + Flare',
      weaponArch: 'clockwork_rotary',
      rarity: 'mythic',
      slots: 8,
      combo: [
        'piercing_nose',
        'twin_barrel',
        'flak_canister',
        'on_kill_trigger',
        'brass_nova',
        'heavy_brass',
        'incendiary_flare',
        'rapid_breech',
      ],
    },
    {
      label: 'Endgame 8s Stress · Nova + Arc → Hit → Nova + Arc → Hit → Saw',
      weaponArch: 'sparkcoil_detonator',
      rarity: 'mythic',
      slots: 8,
      combo: [
        'brass_nova',
        'arc_spark',
        'on_hit_trigger',
        'brass_nova',
        'arc_spark',
        'on_hit_trigger',
        'tri_fan',
        'sawtooth_disc',
      ],
    },
  ];

  return specs.map((s) =>
    evaluateArchetypeCombo(
      s.label,
      makeOpenWeapon(s.weaponArch, s.rarity, s.slots),
      s.combo,
      s.rarity
    )
  );
}

// ==================== 3. COMBINATORIAL DISCOVERY SWEEPER ====================

function isLegalCompleteCombo(archetypes: string[]): boolean {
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
      if (depth > 3) return false;
    }
  }
  return true;
}

function sweepExhaustive3Slot(
  weapon: WeaponItem,
  rarity: Rarity
): EvaluatedBuild[] {
  const builds: EvaluatedBuild[] = [];
  const mods = ALL_MODULE_ARCHETYPES;

  for (const a of mods) {
    if (MODULE_BLUEPRINTS[a].kind === 'trigger') continue;
    for (const b of mods) {
      // Avoid order-duplicate modifier pairs at slots 0-1 (a,b vs b,a)
      const kindA = MODULE_BLUEPRINTS[a].kind;
      const kindB = MODULE_BLUEPRINTS[b].kind;
      if (
        (kindA === 'modifier' || kindA === 'multicast') &&
        (kindB === 'modifier' || kindB === 'multicast') &&
        b < a
      ) {
        continue;
      }
      if (kindB === 'trigger' && kindA !== 'projectile') continue;

      for (const c of mods) {
        if (MODULE_BLUEPRINTS[c].kind !== 'projectile') continue;
        const combo = [a, b, c];
        if (!isLegalCompleteCombo(combo)) continue;
        builds.push(
          evaluateArchetypeCombo(formatComboCodes(combo), weapon, combo, rarity)
        );
      }
    }
  }
  return builds;
}

/**
 * Beam-pruned combinatorial search for 5-slot and 8-slot chassis.
 * Grows valid left-to-right chains while keeping top Single-Target, top Swarm,
 * and diverse-archetype candidates at each step so broken synergies surface reliably.
 */
function sweepBeamSearch(
  weapon: WeaponItem,
  rarity: Rarity,
  targetSlots: number,
  beamWidth = 90
): EvaluatedBuild[] {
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
  let frontier: Array<{ seq: string[]; depth: number }> = nonTriggers.map((id) => ({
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
      } else if (prevKind === 'projectile' && node.depth < 3) {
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

    // Score partial prefixes by appending a probe projectile if prefix ends in non-projectile
    const scored = nextCandidates.map((cand) => {
      const tailKind = MODULE_BLUEPRINTS[cand.seq[cand.seq.length - 1]].kind;
      const probeSeq =
        tailKind === 'projectile' ? cand.seq : [...cand.seq, 'flak_canister'];
      const probeWpn = makeOpenWeapon(weapon.archetypeId, rarity, probeSeq.length);
      const metrics = evaluateCastPlan(
        compileCastPlan(probeWpn, buildOpenSlots(probeSeq, rarity)),
        probeWpn
      );
      return { cand, st: metrics.singleTargetDps, sw: metrics.swarmDps };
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

    frontier = Array.from(keepMap.values());
  }

  return frontier
    .filter((f) => isLegalCompleteCombo(f.seq))
    .map((f) =>
      evaluateArchetypeCombo(formatComboCodes(f.seq), weapon, f.seq, rarity)
    );
}

// ==================== 4. REPORT GENERATION ====================

function renderBuildRow(b: EvaluatedBuild, rank?: number): string {
  const m = b.metrics;
  const prefix = rank !== undefined ? `${rank} | ` : '';
  return `| ${prefix}${b.label} | **${m.singleTargetDps}** (${m.singleTier}) | **${m.swarmDps}** (${m.swarmTier}) | ${m.bossTtkSec}s | ${m.projectilesPerSec}/s | ${m.slotEfficiencySingle}/${m.slotEfficiencySwarm} | ${m.primaryRole} |`;
}

function main(): void {
  const startMs = Date.now();

  // 1. Hard invariants
  const assertions = runInvariantAssertions();
  const allPassed = assertions.every((a) => a.passed);

  // 2. Curated benchmarks (Offense + Defense)
  const curated = runCuratedBenchmarks();
  const defenseBenchmarks = runDefenseBenchmarks();

  // 3. Automated combinatorial discovery
  const std3Weapon = makeOpenWeapon('sopwith_rivet', 'standard', 3);
  const std3Pool = sweepExhaustive3Slot(std3Weapon, 'standard');

  const ace5Weapon = makeOpenWeapon('valkyrie_seeker', 'ace', 5);
  const ace5Pool = sweepBeamSearch(ace5Weapon, 'ace', 5, 75);

  const leg8Weapon = makeOpenWeapon('clockwork_rotary', 'mythic', 8);
  const leg8Pool = sweepBeamSearch(leg8Weapon, 'mythic', 8, 70);

  const sortST = (arr: EvaluatedBuild[]) =>
    arr.slice().sort((a, b) => b.metrics.singleTargetDps - a.metrics.singleTargetDps);
  const sortSW = (arr: EvaluatedBuild[]) =>
    arr.slice().sort((a, b) => b.metrics.swarmDps - a.metrics.swarmDps);

  const top3ST = sortST(std3Pool).slice(0, 8);
  const top3SW = sortSW(std3Pool).slice(0, 8);
  const bot3 = sortST(std3Pool).slice(-5).reverse();

  const top5ST = sortST(ace5Pool).slice(0, 8);
  const top5SW = sortSW(ace5Pool).slice(0, 8);

  const top8ST = sortST(leg8Pool).slice(0, 8);
  const top8SW = sortSW(leg8Pool).slice(0, 8);

  // 4. Module Meta Health across Top 20 of each bracket & role
  const topStSample = [
    ...sortST(std3Pool).slice(0, 20),
    ...sortST(ace5Pool).slice(0, 20),
    ...sortST(leg8Pool).slice(0, 20),
  ];
  const topSwSample = [
    ...sortSW(std3Pool).slice(0, 20),
    ...sortSW(ace5Pool).slice(0, 20),
    ...sortSW(leg8Pool).slice(0, 20),
  ];

  const metaCounts: Record<string, { st: number; sw: number }> = {};
  for (const id of ALL_MODULE_ARCHETYPES) {
    metaCounts[id] = { st: 0, sw: 0 };
  }
  for (const b of topStSample) {
    for (const id of new Set(b.archetypes)) {
      if (metaCounts[id]) metaCounts[id].st += 1;
    }
  }
  for (const b of topSwSample) {
    for (const id of new Set(b.archetypes)) {
      if (metaCounts[id]) metaCounts[id].sw += 1;
    }
  }

  // 5. Automated Balance Alerts
  const alerts: string[] = [];

  // Compare best On-Kill vs On-Hit in 3-slot Swarm
  const best3OnKillSwarm = sortSW(
    std3Pool.filter((b) => b.archetypes.includes('on_kill_trigger'))
  )[0];
  const best3OnHitSwarm = sortSW(
    std3Pool.filter((b) => b.archetypes.includes('on_hit_trigger'))
  )[0];
  if (
    best3OnKillSwarm &&
    best3OnHitSwarm &&
    best3OnKillSwarm.metrics.swarmDps < best3OnHitSwarm.metrics.swarmDps
  ) {
    alerts.push(
      `On-Kill underperforms On-Hit in 3-slot Swarm (${best3OnKillSwarm.metrics.swarmDps} vs ${best3OnHitSwarm.metrics.swarmDps} DPS) — consider buffing On-Kill payload multiplier.`
    );
  }

  // Flag S+ outliers in Standard 3-slot
  const sPlus3 = std3Pool.filter((b) => b.metrics.singleTier === 'S+');
  if (sPlus3.length > 0) {
    alerts.push(
      `${sPlus3.length} Standard 3-slot combo(s) hit S+ Single-Target (>240 DPS / <6s Boss TTK); top: ${sortST(sPlus3)[0].label} (${sortST(sPlus3)[0].metrics.singleTargetDps} DPS).`
    );
  }

  // Flag high Overcharge saturation builds
  const overchargeHot = [...ace5Pool, ...leg8Pool].filter(
    (b) => b.metrics.overchargeRisk === 'High (Saturates)'
  );
  if (overchargeHot.length > 0) {
    const hottest = overchargeHot.sort(
      (a, b) => b.metrics.projectilesPerSec - a.metrics.projectilesPerSec
    )[0];
    alerts.push(
      `${overchargeHot.length} explored mid/endgame builds saturate Overcharge (>350 proj/s); peak: ${hottest.label} (${hottest.metrics.projectilesPerSec}/s).`
    );
  }

  // Flag unused / dominant modules
  for (const id of ALL_MODULE_ARCHETYPES) {
    const c = metaCounts[id];
    const name = MODULE_BLUEPRINTS[id].name;
    if (c.st === 0 && c.sw === 0) {
      alerts.push(`Unused module alert: "${name}" appeared in 0 / 120 top Single-Target & Swarm builds.`);
    } else if (c.st >= 48 || c.sw >= 48) {
      alerts.push(`Dominant staple alert: "${name}" appears in ${c.st}/60 top ST and ${c.sw}/60 top Swarm builds.`);
    }
  }

  const elapsedMs = Date.now() - startMs;

  // Build Markdown Report
  const lines: string[] = [
    '# Winghound — Automated Balance & Theorycraft Report',
    '',
    `> Generated automatically via \`npm run balance\` in **${elapsedMs}ms** · Evaluated **${std3Pool.length + ace5Pool.length + leg8Pool.length + curated.length}** builds directly through the production chain compiler.`,
    '',
    '## Benchmark Enemy HP Calibration',
    `- **Wave 1 Tabby Scout**: ${BENCHMARK_HP.wave1Tabby} HP`,
    `- **Wave 3 Calico Bomber**: ${BENCHMARK_HP.wave3Calico} HP`,
    `- **Swarm Pack Model**: ${BENCHMARK_HP.swarmPackSize} enemies @ ${BENCHMARK_HP.swarmAvgEnemy} avg HP`,
    `- **Wave 5 Boss (Baron von Whiskers)**: ${BENCHMARK_HP.wave5Boss} HP (**Single-Target** benchmark)`,
    '',
    '## 1. Automated Regression Invariants',
    '',
    '| Status | Invariant | Details |',
    '| --- | --- | --- |',
    ...assertions.map(
      (a) => `| ${a.passed ? 'PASS' : 'FAIL'} | ${a.name} | ${a.detail} |`
    ),
    '',
    '## 2. Automated Balance Alerts',
    '',
    ...(alerts.length > 0
      ? alerts.map((al) => `- **Alert**: ${al}`)
      : ['- All balance guardrails within target ranges.']),
    '',
    '## 3. Curated Archetype Benchmarks',
    '',
    '| Build | Single/Boss DPS | Swarm DPS | Boss TTK | Proj/s | Eff (ST/SW) | Role |',
    '| --- | --- | --- | --- | --- | --- | --- |',
    ...curated.map((b) => renderBuildRow(b)),
    '',
    `## 4. Exhaustive 3-Slot Discovery (Standard Sopwith · ${std3Pool.length} legal combos)`,
    '',
    '### Top Single-Target (Boss)',
    '| # | Combo | Single/Boss DPS | Swarm DPS | Boss TTK | Proj/s | Eff (ST/SW) | Role |',
    '| --- | --- | --- | --- | --- | --- | --- | --- |',
    ...top3ST.map((b, i) => renderBuildRow(b, i + 1)),
    '',
    '### Top Swarm (Wave Clear)',
    '| # | Combo | Single/Boss DPS | Swarm DPS | Boss TTK | Proj/s | Eff (ST/SW) | Role |',
    '| --- | --- | --- | --- | --- | --- | --- | --- |',
    ...top3SW.map((b, i) => renderBuildRow(b, i + 1)),
    '',
    '### Weakest 3-Slot Traps',
    '| # | Combo | Single/Boss DPS | Swarm DPS | Boss TTK | Proj/s | Eff (ST/SW) | Role |',
    '| --- | --- | --- | --- | --- | --- | --- | --- |',
    ...bot3.map((b, i) => renderBuildRow(b, i + 1)),
    '',
    `## 5. Mid-Game 5-Slot Discovery (Ace Valkyrie · ${ace5Pool.length} beam candidates)`,
    '',
    '### Top Single-Target (Boss)',
    '| # | Combo | Single/Boss DPS | Swarm DPS | Boss TTK | Proj/s | Eff (ST/SW) | Role |',
    '| --- | --- | --- | --- | --- | --- | --- | --- |',
    ...top5ST.map((b, i) => renderBuildRow(b, i + 1)),
    '',
    '### Top Swarm (Wave Clear)',
    '| # | Combo | Single/Boss DPS | Swarm DPS | Boss TTK | Proj/s | Eff (ST/SW) | Role |',
    '| --- | --- | --- | --- | --- | --- | --- | --- |',
    ...top5SW.map((b, i) => renderBuildRow(b, i + 1)),
    '',
    `## 6. Endgame 8-Slot Discovery (Legendary Clockwork Rotary · ${leg8Pool.length} beam candidates)`,
    '',
    '### Top Single-Target (Boss)',
    '| # | Combo | Single/Boss DPS | Swarm DPS | Boss TTK | Proj/s | Eff (ST/SW) | Role |',
    '| --- | --- | --- | --- | --- | --- | --- | --- |',
    ...top8ST.map((b, i) => renderBuildRow(b, i + 1)),
    '',
    '### Top Swarm (Wave Clear)',
    '| # | Combo | Single/Boss DPS | Swarm DPS | Boss TTK | Proj/s | Eff (ST/SW) | Role |',
    '| --- | --- | --- | --- | --- | --- | --- | --- |',
    ...top8SW.map((b, i) => renderBuildRow(b, i + 1)),
    '',
    '## 7. Module Meta Health (Appearances in Top-60 ST / Top-60 Swarm)',
    '',
    '| Module | Kind | Top-60 ST | Top-60 Swarm | Status |',
    '| --- | --- | --- | --- | --- |',
    ...ALL_MODULE_ARCHETYPES.map((id) => {
      const bp = MODULE_BLUEPRINTS[id];
      const c = metaCounts[id];
      const status =
        c.st === 0 && c.sw === 0
          ? 'Unused (Buff/Rework)'
          : c.st >= 48 || c.sw >= 48
            ? 'Dominant Staple'
            : c.sw > c.st * 1.5
              ? 'Swarm Specialist'
              : c.st > c.sw * 1.5
                ? 'Boss Specialist'
                : 'Healthy';
      return `| ${bp.name} (\`${bp.shortCode}\`) | ${bp.kind} | ${c.st}/60 | ${c.sw}/60 | ${status} |`;
    }),
    '',
    '## 8. Internal Defense Archetype Matrix (Effective HP & Defense Tiers)',
    '',
    '> Internal balance telemetry only (not displayed in player UI). Benchmarks evaluated against Wave 3 Swarm pellets (18 dmg / 128 acc) and Wave 3 Heavy/Boss salvos (59 dmg / 203 acc).',
    '',
    '| Defense Loadout | Pool (Hull+ES) | ARM / EVA | Swarm EHP | Heavy/Boss EHP | Composite | Max Safe Hit | Synergies | Role |',
    '| --- | --- | --- | --- | --- | --- | --- | --- | --- |',
    ...defenseBenchmarks.map((d) => {
      const p = d.profile;
      const m = d.metrics;
      return `| ${d.label} | ${p.maxHull}+${p.maxShield} | ${m.swarmArmorMitPct}% / ${m.swarmEvadePct}% | **${m.swarmEhp}** (${m.swarmTier}) | **${m.heavyEhp}** (${m.heavyTier}) | **${m.compositeEhp}** (${m.overallTier}) | ${m.maxSafeHit} | ${p.activeSynergyCount}/${p.totalSynergyCubes} Syn · ${p.plainCubeCount} Plain | ${m.archetypeRole} |`;
    }),
    '',
  ];

  const reportPath = path.resolve(process.cwd(), 'BALANCE_REPORT.md');
  fs.writeFileSync(reportPath, lines.join('\n'), 'utf8');

  // Concise Terminal Summary
  console.log(`\n=== WINGHOUND BALANCE LAB (${elapsedMs}ms) ===`);
  console.log(
    `Invariants: ${assertions.filter((a) => a.passed).length}/${assertions.length} PASSED`
  );
  for (const a of assertions) {
    console.log(`  [${a.passed ? 'PASS' : 'FAIL'}] ${a.name} — ${a.detail}`);
  }
  console.log(
    `\nEvaluated ${std3Pool.length} (3s) + ${ace5Pool.length} (5s) + ${leg8Pool.length} (8s) + ${curated.length} curated builds.`
  );
  console.log(
    `Top 3s Boss : ${top3ST[0].label} -> ${top3ST[0].metrics.singleTargetDps} DPS (${top3ST[0].metrics.singleTier}, Boss ${top3ST[0].metrics.bossTtkSec}s)`
  );
  console.log(
    `Top 3s Swarm: ${top3SW[0].label} -> ${top3SW[0].metrics.swarmDps} DPS (${top3SW[0].metrics.swarmTier})`
  );
  console.log(
    `Top 8s Boss : ${top8ST[0].label} -> ${top8ST[0].metrics.singleTargetDps} DPS (${top8ST[0].metrics.singleTier}, Boss ${top8ST[0].metrics.bossTtkSec}s)`
  );
  console.log(
    `Top 8s Swarm: ${top8SW[0].label} -> ${top8SW[0].metrics.swarmDps} DPS (${top8SW[0].metrics.swarmTier})`
  );
  console.log('\nInternal Defense Benchmarks (Wave 3 EHP):');
  for (const d of defenseBenchmarks) {
    console.log(
      `  ${d.label}: Swarm=${d.metrics.swarmEhp} (${d.metrics.swarmTier}), Heavy=${d.metrics.heavyEhp} (${d.metrics.heavyTier}), Comp=${d.metrics.compositeEhp} (${d.metrics.overallTier})`
    );
  }
  if (alerts.length > 0) {
    console.log(`\nBalance Alerts (${alerts.length}):`);
    alerts.forEach((al) => console.log(`  - ${al}`));
  }
  console.log(`\nFull report written to BALANCE_REPORT.md\n`);

  if (!allPassed) {
    process.exit(1);
  }
}

main();

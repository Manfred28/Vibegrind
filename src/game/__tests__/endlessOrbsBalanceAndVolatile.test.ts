import { describe, expect, it, vi } from 'vitest';
import {
  BOUNTY_MUTATORS,
  getBountyCombatOrbDropChance,
  getEndlessDarkCombatOrbDropChance,
} from '../bounties';
import { createModuleItem, createWeaponItem } from '../catalog';
import { compileCastPlan } from '../chainCompiler';
import { evaluateBuildForAct, evaluateCastPlan } from '../balanceAnalyzer';
import { createInitialWorldState } from '../engineState';
import { updateVolatileBlasts } from '../engine/hazardsSystem';
import { resetWorldHazards } from '../engine/hazardRegistry';
import type { CompiledDefenseProfile } from '../types';

function makeBaseDefenseProfile(
  overrides: Partial<CompiledDefenseProfile> = {}
): CompiledDefenseProfile {
  return {
    maxHp: 300,
    maxEs: 120,
    armor: 60,
    evasion: 60,
    esRechargePerSec: 25,
    esRechargeDelay: 3,
    esRechargeDelayMult: 1,
    thornsDamage: 0,
    onDamageHealPct: 0,
    onDamageHealIcd: 5,
    damageTakenMult: 1,
    physicalMitigationBonus: 0,
    statusDurationMult: 1,
    projectileSpeedTakenMult: 1,
    aegisBlockChance: 0,
    imprintBossDamageMult: 1,
    hasCathedralRefractor: false,
    cathedralRefractorDamageBonus: 0,
    aetherDynamoAwakened: false,
    ...overrides,
  } as CompiledDefenseProfile;
}

describe('Endless Dark Craft Orb drop exclusivity', () => {
  it('keeps non-Bounty Endless Dark combat drops at 0 for regulars/elites and rare (1%) for true Void bosses', () => {
    expect(getEndlessDarkCombatOrbDropChance('regular')).toBe(0);
    expect(getEndlessDarkCombatOrbDropChance('elite')).toBe(0);
    expect(getEndlessDarkCombatOrbDropChance('boss')).toBe(0.01);

    // Bounty bosses & elites remain vastly stronger Craft Orb sources
    expect(getBountyCombatOrbDropChance('boss', 'standard')).toBeGreaterThan(
      getEndlessDarkCombatOrbDropChance('boss') * 15
    );
    expect(getBountyCombatOrbDropChance('elite', 'standard')).toBeGreaterThan(
      getEndlessDarkCombatOrbDropChance('boss')
    );
  });
});

describe('balanceAnalyzer projectile multiplier & defense alignment', () => {
  it('reduces Wingtip single-target contact when stacked with another multicast (wingtipConvergeDeg = 0)', () => {
    const weapon = createWeaponItem('sopwith_rivet', 'ace', {
      itemLevel: 55,
      forcedSlots: 6,
      forcedLockedSlots: [],
    });

    const soloWtpPlan = compileCastPlan(weapon, [
      createModuleItem('wingtip_pods', 'ace', false, 55),
      createModuleItem('rivet_bolt', 'ace', false, 55),
    ]);
    const stackedWtpPlan = compileCastPlan(weapon, [
      createModuleItem('tri_fan', 'ace', false, 55),
      createModuleItem('wingtip_pods', 'ace', false, 55),
      createModuleItem('rivet_bolt', 'ace', false, 55),
    ]);

    expect(soloWtpPlan.blocks[0].wingtipConvergeDeg).toBeGreaterThan(0);
    expect(stackedWtpPlan.blocks[0].wingtipConvergeDeg).toBe(0);

    const soloEval = evaluateCastPlan(soloWtpPlan, weapon, 55);
    const stackedEval = evaluateCastPlan(stackedWtpPlan, weapon, 55);
    // Stacked wingtip adds extra projectiles, so total DPS still rises,
    // but per-projectile ST contact must be lower than solo converging wingtip.
    const soloPerProj = soloEval.singleTargetDps / soloWtpPlan.blocks[0].count;
    const stackedPerProj = stackedEval.singleTargetDps / stackedWtpPlan.blocks[0].count;
    expect(stackedPerProj).toBeLessThan(soloPerProj * 0.92);
  });

  it('models Overcharge compression above physical caps for Dive-Siren Shell (>6) and Carbon-Arc Searchlight (>8)', () => {
    const weapon = createWeaponItem('sopwith_rivet', 'ace', {
      itemLevel: 60,
      forcedSlots: 8,
      forcedLockedSlots: [],
    });

    const sirenNormal = compileCastPlan(weapon, [
      createModuleItem('tri_fan', 'ace', false, 60),
      createModuleItem('dive_siren', 'ace', false, 60),
    ]);
    const sirenCompressed = compileCastPlan(weapon, [
      createModuleItem('brass_nova', 'ace', false, 60),
      createModuleItem('tri_fan', 'ace', false, 60),
      createModuleItem('dive_siren', 'ace', false, 60),
    ]);

    expect(sirenCompressed.blocks[0].count).toBeGreaterThan(6);
    const normalEval = evaluateCastPlan(sirenNormal, weapon, 60);
    const compressedEval = evaluateCastPlan(sirenCompressed, weapon, 60);
    // Compressed drops fold overflow count into per-drop damage with overchargeBonus
    expect(compressedEval.singleTargetDps).toBeGreaterThan(normalEval.singleTargetDps);

    const beamCompressed = compileCastPlan(weapon, [
      createModuleItem('brass_nova', 'ace', false, 60),
      createModuleItem('tri_fan', 'ace', false, 60),
      createModuleItem('twin_barrel', 'ace', false, 60),
      createModuleItem('carbon_beam', 'ace', false, 60),
    ]);
    expect(beamCompressed.blocks[0].count).toBeGreaterThan(8);
    const beamEval = evaluateCastPlan(beamCompressed, weapon, 60);
    const higherOverchargePlan = { ...beamCompressed, overchargeBonus: beamCompressed.overchargeBonus + 0.3 };
    const higherOverchargeEval = evaluateCastPlan(higherOverchargePlan, weapon, 60);
    expect(higherOverchargeEval.singleTargetDps).toBeGreaterThan(beamEval.singleTargetDps);
  });

  it('discounts piercing Napalm single-target zone delivery compared to non-piercing Napalm', () => {
    const weapon = createWeaponItem('sopwith_rivet', 'ace', {
      itemLevel: 55,
      forcedSlots: 6,
      forcedLockedSlots: [],
    });

    const baseNapalm = compileCastPlan(weapon, [
      createModuleItem('napalm_canister', 'ace', false, 55),
    ]);
    const piercingNapalm = compileCastPlan(weapon, [
      createModuleItem('piercing_nose', 'ace', false, 55),
      createModuleItem('napalm_canister', 'ace', false, 55),
    ]);

    const baseSt = evaluateCastPlan(baseNapalm, weapon, 55).singleTargetDps;
    const piercingSt = evaluateCastPlan(piercingNapalm, weapon, 55).singleTargetDps;
    expect(piercingSt).toBeLessThan(baseSt * 0.65);
  });

  it('caps Carbon-Arc Searchlight Pulse Relay (onTimer) to 1 midpoint trigger per cast', () => {
    const weapon = createWeaponItem('sopwith_rivet', 'ace', {
      itemLevel: 50,
      forcedSlots: 6,
      forcedLockedSlots: [],
    });

    const beamOnly = compileCastPlan(weapon, [
      createModuleItem('carbon_beam', 'ace', false, 50),
    ]);
    const beamPulse = compileCastPlan(weapon, [
      createModuleItem('carbon_beam', 'ace', false, 50),
      createModuleItem('fuse_timer_trigger', 'ace', false, 50),
      createModuleItem('rivet_bolt', 'ace', false, 50),
    ]);
    const napalmOnly = compileCastPlan(weapon, [
      createModuleItem('napalm_canister', 'ace', false, 50),
    ]);
    const napalmPulse = compileCastPlan(weapon, [
      createModuleItem('napalm_canister', 'ace', false, 50),
      createModuleItem('fuse_timer_trigger', 'ace', false, 50),
      createModuleItem('rivet_bolt', 'ace', false, 50),
    ]);

    const beamOnlyDps = evaluateCastPlan(beamOnly, weapon, 50).singleTargetDps;
    const beamPulseDps = evaluateCastPlan(beamPulse, weapon, 50).singleTargetDps;
    const napalmOnlyDps = evaluateCastPlan(napalmOnly, weapon, 50).singleTargetDps;
    const napalmPulseDps = evaluateCastPlan(napalmPulse, weapon, 50).singleTargetDps;

    // Beam still gains DPS from its 1 midpoint pulse, but strictly less trigger gain than a multi-pulse zone projectile
    expect(beamPulseDps).toBeGreaterThan(beamOnlyDps);
    expect(beamPulseDps - beamOnlyDps).toBeLessThan(napalmPulseDps - napalmOnlyDps);
  });

  it('applies compiled defenseProfile offensive multipliers and Endless Dark act overrides in evaluateBuildForAct', () => {
    const weapon = createWeaponItem('sopwith_rivet', 'ace', {
      itemLevel: 55,
      forcedSlots: 6,
      forcedLockedSlots: [],
    });
    const plan = compileCastPlan(weapon, [
      createModuleItem('tri_fan', 'ace', false, 55),
      createModuleItem('heavy_brass', 'ace', false, 55),
      createModuleItem('rivet_bolt', 'ace', false, 55),
    ]);

    const baseEval = evaluateCastPlan(plan, weapon, 55);
    const buffedProfile = makeBaseDefenseProfile({
      imprintBossDamageMult: 1.2,
      hasCathedralRefractor: true,
      cathedralRefractorDamageBonus: 0.15,
      aetherDynamoAwakened: true,
    });
    const buffedEval = evaluateCastPlan(plan, weapon, 55, { defenseProfile: buffedProfile });

    expect(buffedEval.singleTargetDps).toBeGreaterThan(baseEval.singleTargetDps * 1.25);
    expect(buffedEval.swarmDps).toBeGreaterThan(baseEval.swarmDps * 1.05);

    const endlessBase = evaluateBuildForAct(plan, weapon, 5, undefined, {
      areaLevelOverride: 55,
      isEndlessDark: true,
    });
    const endlessBuffed = evaluateBuildForAct(plan, weapon, 5, undefined, {
      areaLevelOverride: 55,
      isEndlessDark: true,
      defenseProfile: buffedProfile,
    });

    expect(endlessBuffed.singleTargetDps).toBeGreaterThan(endlessBase.singleTargetDps * 1.25);
    expect(endlessBuffed.actBossTtkSec).toBeLessThan(endlessBase.actBossTtkSec);
  });
});

describe('Volatile Elites Bounty mutator detonation & radial shrapnel volley', () => {
  it('advertises extra elites and radial ember volleys in mutator copy', () => {
    expect(BOUNTY_MUTATORS.volatile_elites.shortRule).toMatch(/extra volatile elites/i);
    expect(BOUNTY_MUTATORS.volatile_elites.shortRule).toMatch(/ember/i);
  });

  it('spawns radial hell_ember shrapnel aimed along shrapnelAngleOffset on detonation and damages players inside the ring', () => {
    const world = createInitialWorldState();
    world.player.x = 400;
    world.player.y = 300;
    world.player.invulnTimer = 0;

    const damagePlayer = vi.fn();

    // Blast far from player -> no AoE ring hit, but fires 6 evenly spaced ember bolts starting at baseAngle
    const baseAngle = 0.35;
    world.volatileBlasts.push({
      x: 700,
      y: 300,
      radius: 96,
      age: 0.9,
      duration: 0.94,
      damage: 40,
      accuracy: 105,
      shrapnelCount: 6,
      shrapnelAngleOffset: baseAngle,
      shrapnelSpeed: 225,
      shrapnelDamage: 28,
    });

    updateVolatileBlasts(world, 0.1, damagePlayer);

    expect(world.volatileBlasts).toHaveLength(0);
    expect(damagePlayer).not.toHaveBeenCalled();
    const firstVolley = world.enemyBullets.filter((b) => b.active);
    expect(firstVolley).toHaveLength(6);

    for (let i = 0; i < 6; i += 1) {
      const b = firstVolley[i];
      const expectedAngle = baseAngle + (i / 6) * Math.PI * 2;
      const actualAngle = Math.atan2(b.vy, b.vx);
      const speed = Math.hypot(b.vx, b.vy);
      expect(b.style).toBe('hell_ember');
      expect(b.damage).toBe(28);
      expect(Math.cos(actualAngle - expectedAngle)).toBeCloseTo(1, 5);
      expect(speed).toBeGreaterThanOrEqual(225);
    }

    // Blast right on player -> deals close-range blast damage AND spawns 8 miniboss embers
    world.volatileBlasts.push({
      x: 410,
      y: 300,
      radius: 122,
      age: 1.0,
      duration: 1.02,
      damage: 55,
      accuracy: 110,
      shrapnelCount: 8,
      shrapnelAngleOffset: 0,
      shrapnelSpeed: 245,
      shrapnelDamage: 38,
    });

    updateVolatileBlasts(world, 0.05, damagePlayer);

    expect(damagePlayer).toHaveBeenCalledTimes(1);
    expect(damagePlayer).toHaveBeenCalledWith(55, 110, true, false, 'volatile_elite');
    expect(world.enemyBullets.filter((b) => b.active)).toHaveLength(14);
  });

  it('clears pending volatile blasts cleanly via resetWorldHazards', () => {
    const world = createInitialWorldState();
    world.volatileBlasts.push({
      x: 500,
      y: 250,
      radius: 96,
      age: 0.2,
      duration: 0.94,
      damage: 32,
      accuracy: 100,
      shrapnelCount: 6,
      shrapnelAngleOffset: 0,
      shrapnelSpeed: 225,
      shrapnelDamage: 22,
    });

    resetWorldHazards(world);
    expect(world.volatileBlasts).toHaveLength(0);
  });
});

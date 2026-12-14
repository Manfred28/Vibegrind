import { describe, expect, it } from 'vitest';
import { computeBountyScaling } from '../bounties';
import { resolveBountyClearSpoils } from '../bountyRewards';
import { getStageConfig } from '../campaign';
import {
  ETERNAL_LIGHT_CROWNS,
  ETERNAL_LIGHT_NON_APEX_ILVL_CAP,
  getApexSolariusDropIlvlRange,
  getEternalLightAreaLevel,
  getEternalLightCatalystDropChance,
  isApexSolariusStage,
  isSolariusStage,
  rollApexSolariusDropIlvl,
  rollMawCatalystDrop,
} from '../eternalLight';
import {
  ALL_MAW_CATALYST_IDS,
  applyMawUpgradePurchase,
  compileActiveMawCatalysts,
  compileMawUpgrades,
  createInitialMawProgress,
  getMawBossSignetDropChance,
  getMawMobSignetDropChance,
  getMawUpgradesUnlockedByCrown,
  getUnseenMawUnlockIds,
  sanitizeMawProgress,
  validateMawUpgradePurchase,
} from '../mawUpgrades';
import type { EternalLightCrown, MawCatalystId } from '../types';

describe('Twin Endgame Interplay (The Final Maw <-> The Eternal Light)', () => {
  describe('Solar Signet drop rate scaling', () => {
    it('starts at 10% base at M-5 and scales +1.5% per 5 depths up to 30% base ceiling', () => {
      expect(getMawBossSignetDropChance(5, 0, 0, 1)).toBeCloseTo(0.1, 3);
      expect(getMawBossSignetDropChance(10, 0, 0, 1)).toBeCloseTo(0.115, 3);
      expect(getMawBossSignetDropChance(20, 0, 0, 1)).toBeCloseTo(0.145, 3);
      // High depth caps base at 30%
      expect(getMawBossSignetDropChance(100, 0, 0, 1)).toBeCloseTo(0.3, 3);
    });

    it('adds Taunt tier bonus, Signet Resonance ranks, and Solar Flare Prism catalyst multiplier', () => {
      const base = getMawBossSignetDropChance(15, 0, 0, 1); // 13%
      expect(base).toBeCloseTo(0.13, 3);

      // Taunt II (+7%) + Signet Resonance R3 (+6%) = 26%
      const withRefitAndTaunt = getMawBossSignetDropChance(15, 2, 0.06, 1);
      expect(withRefitAndTaunt).toBeCloseTo(0.26, 3);

      // Solar Flare Prism (1.65x) -> 0.26 * 1.65 = 0.429
      const withPrism = getMawBossSignetDropChance(15, 2, 0.06, 1.65);
      expect(withPrism).toBeCloseTo(0.429, 3);

      // Respects 85% hard ceiling
      expect(getMawBossSignetDropChance(100, 3, 0.5, 3)).toBeLessThanOrEqual(0.85);
    });

    it('keeps Maw mob Solar Signet odds rare (0.25% regular, 0.85% elite) and scales with depth/refits/catalysts', () => {
      const regLow = getMawMobSignetDropChance(5, false, 1, 1);
      const eliteLow = getMawMobSignetDropChance(5, true, 1, 1);
      expect(regLow).toBeCloseTo(0.0025, 5);
      expect(eliteLow).toBeCloseTo(0.0085, 5);

      const eliteDeepJuiced = getMawMobSignetDropChance(30, true, 1.5, 2.0);
      expect(eliteDeepJuiced).toBeGreaterThan(eliteLow * 3);
      expect(eliteDeepJuiced).toBeLessThanOrEqual(0.08);
    });
  });

  describe('Eternal -> Maw Consumable Catalysts & Dual Manifold', () => {
    it('compiles single and paired catalysts with Radiant Catalyst Distiller potency scaling', () => {
      const prism = compileActiveMawCatalysts(['solar_prism'], 1);
      expect(prism.shardMult).toBeCloseTo(1.3, 3);
      expect(prism.signetBossMult).toBeCloseTo(1.65, 3);
      expect(prism.mawDamageMult).toBe(1);

      const dualWithDistiller = compileActiveMawCatalysts(
        ['solar_prism', 'seraphic_core'],
        1.4 // Rank 2 Distiller (+40% potency)
      );
      expect(dualWithDistiller.shardMult).toBeCloseTo(1 + 0.3 * 1.4, 3);
      expect(dualWithDistiller.signetBossMult).toBeCloseTo(1 + 0.65 * 1.4, 3);
      expect(dualWithDistiller.mawDamageMult).toBeCloseTo(1 + 0.22 * 1.4, 3);
      expect(dualWithDistiller.mawDefenseMult).toBeCloseTo(1 + 0.15 * 1.4, 3);
      expect(dualWithDistiller.mawBossDamageMult).toBeCloseTo(1 + 0.2 * 1.4, 3);
    });

    it('enforces 1 catalyst slot base and expands to 2 slots after purchasing Dual Catalyst Manifold', () => {
      const baseMaw = sanitizeMawProgress({
        mawCatalysts: { solar_prism: 2, seraphic_core: 2, gilded_incense: 1 },
        selectedMawCatalysts: ['solar_prism', 'seraphic_core'],
      });
      expect(baseMaw.selectedMawCatalysts).toEqual(['solar_prism']);
      expect(compileMawUpgrades(baseMaw).maxCatalystSlots).toBe(1);

      const dualMaw = sanitizeMawProgress({
        upgrades: { dual_catalyst_manifold: 1 },
        mawCatalysts: { solar_prism: 2, seraphic_core: 2, gilded_incense: 1 },
        selectedMawCatalysts: ['solar_prism', 'seraphic_core', 'gilded_incense'],
      });
      expect(dualMaw.selectedMawCatalysts).toEqual(['solar_prism', 'seraphic_core']);
      expect(compileMawUpgrades(dualMaw).maxCatalystSlots).toBe(2);
    });

    it('drops guaranteed catalysts from Solarius and weighted catalysts from Eternal Light combat', () => {
      expect(getEternalLightCatalystDropChance(1, 5, 'boss')).toBe(1);
      expect(getEternalLightCatalystDropChance(1, 10, 'boss')).toBe(1);
      expect(getEternalLightCatalystDropChance(1, 3, 'miniboss')).toBeGreaterThan(0.3);
      expect(getEternalLightCatalystDropChance(5, 9, 'miniboss')).toBeGreaterThan(
        getEternalLightCatalystDropChance(1, 3, 'miniboss')
      );

      const seen = new Set<MawCatalystId>();
      for (const roll of [0.05, 0.5, 0.9]) {
        seen.add(rollMawCatalystDrop(1, () => roll));
      }
      expect(seen.size).toBe(ALL_MAW_CATALYST_IDS.length);
    });
  });

  describe('Crown-gated Maw Refits, Solarius-exclusive Chassis Blueprints & Unseen Unlock Badges', () => {
    it('blocks all Specialized Weapon Chassis blueprints until L-10 Apex Solarius is defeated on their required Crown', () => {
      const richMaw = {
        ...createInitialMawProgress(),
        bestClearedDepth: 25,
        abyssalShards: 50000,
      };

      // Crown 0 (never beat L-10 Solarius): all 4 blueprints locked!
      expect(validateMawUpgradePurchase(richMaw, 'blueprint_heavy_ten_bore', 0).canBuy).toBe(false);
      expect(validateMawUpgradePurchase(richMaw, 'blueprint_thermal_igniter', 0).canBuy).toBe(false);
      expect(validateMawUpgradePurchase(richMaw, 'blueprint_blast_broadhead', 0).canBuy).toBe(false);
      expect(validateMawUpgradePurchase(richMaw, 'blueprint_compact_powerhouse', 0).canBuy).toBe(false);

      // Crown I defeated: Ten-Bore, Thermal Igniter & Signet Resonance unlock; Crown II+ remain locked
      expect(validateMawUpgradePurchase(richMaw, 'blueprint_heavy_ten_bore', 1).canBuy).toBe(true);
      expect(validateMawUpgradePurchase(richMaw, 'blueprint_thermal_igniter', 1).canBuy).toBe(true);
      expect(validateMawUpgradePurchase(richMaw, 'signet_resonance', 1).canBuy).toBe(true);
      expect(validateMawUpgradePurchase(richMaw, 'blueprint_blast_broadhead', 1).canBuy).toBe(false);
      expect(validateMawUpgradePurchase(richMaw, 'dual_catalyst_manifold', 1).canBuy).toBe(false);

      // Crown II defeated: Broadhead & Dual Catalyst Manifold unlock
      expect(validateMawUpgradePurchase(richMaw, 'blueprint_blast_broadhead', 2).canBuy).toBe(true);
      expect(validateMawUpgradePurchase(richMaw, 'dual_catalyst_manifold', 2).canBuy).toBe(true);
      expect(validateMawUpgradePurchase(richMaw, 'blueprint_compact_powerhouse', 2).canBuy).toBe(false);

      // Crown III defeated: Pocket Howitzer & Catalyst Distiller unlock
      expect(validateMawUpgradePurchase(richMaw, 'blueprint_compact_powerhouse', 3).canBuy).toBe(true);
      expect(validateMawUpgradePurchase(richMaw, 'catalyst_distiller', 3).canBuy).toBe(true);
      expect(validateMawUpgradePurchase(richMaw, 'solar_forged_ordnance', 3).canBuy).toBe(false);

      // Crown IV & V unlock Solar-Forged Ordnance and Apex Tribute Conduit
      expect(validateMawUpgradePurchase(richMaw, 'solar_forged_ordnance', 4).canBuy).toBe(true);
      expect(validateMawUpgradePurchase(richMaw, 'apex_tribute_conduit', 4).canBuy).toBe(false);
      expect(validateMawUpgradePurchase(richMaw, 'apex_tribute_conduit', 5).canBuy).toBe(true);
    });

    it('queues pendingBlueprintPriority and clears unseen status when buying a Crown-gated blueprint', () => {
      const maw = {
        ...createInitialMawProgress(),
        bestClearedDepth: 15,
        abyssalShards: 10000,
      };
      const unseenCrown1 = getUnseenMawUnlockIds(maw, 1);
      expect(unseenCrown1).toContain('blueprint_heavy_ten_bore');
      expect(unseenCrown1).toContain('blueprint_thermal_igniter');
      expect(unseenCrown1).toContain('signet_resonance');

      const bought = applyMawUpgradePurchase(maw, 'blueprint_heavy_ten_bore', 1);
      expect(bought.upgrades.blueprint_heavy_ten_bore).toBe(1);
      expect(bought.pendingBlueprintPriority).toContain('heavy_ten_bore');
      expect(bought.seenMawUnlockIds).toContain('blueprint_heavy_ten_bore');
      expect(getUnseenMawUnlockIds(bought, 1)).not.toContain('blueprint_heavy_ten_bore');
    });

    it('maps every Crown I-V to at least one newly unlocked Maw Refit', () => {
      for (const crown of [1, 2, 3, 4, 5] as EternalLightCrown[]) {
        expect(getMawUpgradesUnlockedByCrown(crown).length).toBeGreaterThanOrEqual(1);
      }
    });
  });

  describe('Eternal Light iLvl cap & Apex Solarius sub-monster-level scaling', () => {
    it('enforces iLvl 90 non-Apex cap and strictly sub-monster-level L-10 Apex drops across all 5 Crowns', () => {
      expect(ETERNAL_LIGHT_NON_APEX_ILVL_CAP).toBe(90);
      expect(isSolariusStage(5)).toBe(true);
      expect(isApexSolariusStage(5)).toBe(false);
      expect(isSolariusStage(10)).toBe(true);
      expect(isApexSolariusStage(10)).toBe(true);

      for (const meta of ETERNAL_LIGHT_CROWNS) {
        const areaLevel = getEternalLightAreaLevel(10, meta.crown);
        const range = getApexSolariusDropIlvlRange(meta.crown);
        expect(range.minIlvl).toBeGreaterThanOrEqual(91);
        expect(range.maxIlvl).toBeLessThan(areaLevel);
        expect(range.maxIlvl).toBeLessThan(meta.maxLevel);
        expect(range.maxIlvl - range.minIlvl).toBe(4);

        for (const r of [0, 0.25, 0.5, 0.75, 0.999]) {
          const rolled = rollApexSolariusDropIlvl(meta.crown, () => r);
          expect(rolled).toBeGreaterThanOrEqual(range.minIlvl);
          expect(rolled).toBeLessThanOrEqual(range.maxIlvl);
          expect(rolled).toBeLessThan(areaLevel);
        }
      }
    });

    it('never drops Specialized Weapon Chassis from Endless Dark Bounties even when blueprints are unlocked', () => {
      const stage = getStageConfig(1, 1);
      const scaling = computeBountyScaling(90, 'S');
      const fullMaw = compileMawUpgrades({
        ...createInitialMawProgress(),
        upgrades: {
          blueprint_heavy_ten_bore: 1,
          blueprint_thermal_igniter: 1,
          blueprint_blast_broadhead: 1,
          blueprint_compact_powerhouse: 1,
        },
      });
      expect(fullMaw.unlockedSpecialties).toHaveLength(4);

      for (let i = 0; i < 40; i += 1) {
        const res = resolveBountyClearSpoils({
          stage,
          variant: 'double_boss',
          scaling,
          escrowItemCount: 0,
          escrowOrbCount: 0,
          firstBountyOrbAwarded: true,
          mawBonuses: fullMaw,
          rng: () => (i * 0.023) % 1,
        });
        for (const payload of res.bonusPayloads) {
          if (payload.kind === 'weapon' && payload.weapon) {
            expect(payload.weapon.chassisSpecialty).toBeUndefined();
          }
        }
      }
    });
  });
});

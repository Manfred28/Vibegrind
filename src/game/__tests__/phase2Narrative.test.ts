import { describe, expect, it } from 'vitest';
import {
  AIR_MAIL_BRIEFINGS,
  ALL_AIR_MAIL_BRIEFING_IDS,
  resolveAirMailBriefingForStageLaunch,
  resolveFinalMawBriefing,
  resolveVoidInversionBriefing,
} from '../airMailBriefings';
import { ALL_BOUNTY_VARIANTS, BOUNTY_VARIANT_LABELS } from '../bounties';
import {
  buildFinalMawStageConfig,
  getEndlessDarkStageConfig,
  getEternalLightStageConfig,
  getStageConfig,
} from '../campaign';
import { BOSS_INTRO_HOLD_SEC, createInitialWorldState } from '../engineState';
import {
  type ActBossKind,
  getBossIntroChatter,
  getBossIntroStoryId,
  hasSeenBossFirstIntro,
} from '../radioChatter';

describe('Phase 2: Air-Mail Briefings, Pre-Boss Hold & Bounty Issuers', () => {
  it('defines all 8 Air-Mail Briefings cleanly under 45 words and without em-dash crutches', () => {
    expect(ALL_AIR_MAIL_BRIEFING_IDS).toHaveLength(8);
    for (const id of ALL_AIR_MAIL_BRIEFING_IDS) {
      const spec = AIR_MAIL_BRIEFINGS[id];
      expect(spec.id).toBe(id);
      expect(spec.title.length).toBeGreaterThan(2);
      expect(spec.altitudeStamp.length).toBeGreaterThan(2);
      expect(spec.sectorStamp.length).toBeGreaterThan(2);
      expect(spec.imageUrl.length).toBeGreaterThan(5);
      expect(spec.body).not.toContain('—');
      const wordCount = spec.body.trim().split(/\s+/).length;
      expect(wordCount).toBeLessThanOrEqual(45);
      expect(wordCount).toBeGreaterThanOrEqual(18);
    }
  });

  it('resolves each realm Air-Mail Briefing once and skips once seen, disabled, sandbox, or bounty', () => {
    const act1 = getStageConfig(1, 1);
    const act2 = getStageConfig(2, 1);
    const act3 = getStageConfig(3, 1);
    const act4 = getStageConfig(4, 1);
    const dark1 = getEndlessDarkStageConfig(1);
    const maw1 = buildFinalMawStageConfig(1);
    const light1 = getEternalLightStageConfig(1, 1);

    expect(
      resolveAirMailBriefingForStageLaunch({
        stage: act1,
        seenChatterIds: [],
        briefingsEnabled: true,
      })?.id
    ).toBe('briefing_act1');

    expect(
      resolveAirMailBriefingForStageLaunch({
        stage: act1,
        seenChatterIds: ['briefing_act1'],
        briefingsEnabled: true,
      })
    ).toBeNull();

    expect(
      resolveAirMailBriefingForStageLaunch({
        stage: act1,
        seenChatterIds: [],
        briefingsEnabled: false,
      })
    ).toBeNull();

    expect(
      resolveAirMailBriefingForStageLaunch({
        stage: act1,
        seenChatterIds: [],
        briefingsEnabled: true,
        isSandboxRun: true,
      })
    ).toBeNull();

    expect(
      resolveAirMailBriefingForStageLaunch({
        stage: act1,
        seenChatterIds: [],
        briefingsEnabled: true,
        isBountyRun: true,
      })
    ).toBeNull();

    expect(
      resolveAirMailBriefingForStageLaunch({
        stage: act2,
        seenChatterIds: [],
        briefingsEnabled: true,
      })?.id
    ).toBe('briefing_act2');

    expect(
      resolveAirMailBriefingForStageLaunch({
        stage: act3,
        seenChatterIds: [],
        briefingsEnabled: true,
      })?.id
    ).toBe('briefing_act3');

    expect(
      resolveAirMailBriefingForStageLaunch({
        stage: act4,
        seenChatterIds: [],
        briefingsEnabled: true,
      })?.id
    ).toBe('briefing_act4');

    expect(
      resolveAirMailBriefingForStageLaunch({
        stage: dark1,
        seenChatterIds: [],
        briefingsEnabled: true,
      })?.id
    ).toBe('briefing_endless_dark');

    expect(
      resolveAirMailBriefingForStageLaunch({
        stage: maw1,
        seenChatterIds: [],
        briefingsEnabled: true,
      })?.id
    ).toBe('briefing_final_maw');

    expect(
      resolveAirMailBriefingForStageLaunch({
        stage: light1,
        seenChatterIds: [],
        briefingsEnabled: true,
      })?.id
    ).toBe('briefing_eternal_light');

    expect(resolveFinalMawBriefing([], true)?.id).toBe('briefing_final_maw');
    expect(resolveFinalMawBriefing(['briefing_final_maw'], true)).toBeNull();
    expect(resolveVoidInversionBriefing([], true)?.id).toBe('briefing_void_inversion');
    expect(resolveVoidInversionBriefing(['briefing_void_inversion'], true)).toBeNull();
  });

  it('keeps pre-boss first-intro detection synced with BOSS_SCRIPTS and defaults hold timer off', () => {
    const world = createInitialWorldState();
    expect(BOSS_INTRO_HOLD_SEC).toBeCloseTo(1.2, 2);
    expect(world.bossIntroHoldTimer).toBe(0);
    expect(world.enableBossIntroHold).toBe(false);

    const allBosses: ActBossKind[] = [
      'boss_zeppelin',
      'boss_arachne',
      'boss_ignis',
      'boss_purrdition',
      'boss_nyx_void',
      'boss_maw_leviathan',
      'boss_solarius_light',
      'boss_vault_king',
    ];

    for (const bossKind of allBosses) {
      expect(hasSeenBossFirstIntro(bossKind, [])).toBe(false);
      const firstChatter = getBossIntroChatter(bossKind, []);
      expect(firstChatter.markSeenId).toBe(getBossIntroStoryId(bossKind));
      expect(hasSeenBossFirstIntro(bossKind, [getBossIntroStoryId(bossKind)])).toBe(true);
    }
  });

  it('assigns non-empty diegetic issuer stamps to every Bounty variant', () => {
    for (const variant of ALL_BOUNTY_VARIANTS) {
      const meta = BOUNTY_VARIANT_LABELS[variant];
      expect(meta.issuer.trim().length).toBeGreaterThan(4);
    }
  });
});

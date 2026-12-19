import { describe, expect, it } from 'vitest';
import {
  ALL_BOUNTY_VARIANTS,
  createBountyContract,
  getContractFactionId,
  sanitizeBountyContracts,
} from '../bounties';
import {
  ALL_FACTION_IDS,
  FACTIONS,
  generateMarkName,
  getFactionFlightLogStamp,
  getFactionForVariant,
  MARK_HULL_CLASS,
  pickFactionLine,
  VARIANT_TO_FACTION,
} from '../factions';
import {
  getBountyRivalChatter,
  getRookEncounterCount,
  getRookGotAwayLine,
  getRookRecoveredLine,
  getRookTier,
  getSortieFlightLogStamp,
  getWarrantFoundChatter,
  RADIO_SPEAKERS,
  ROOK_FIRST_SIGHTING_LINES,
  ROOK_LINES,
  ROOK_PILLAR_ARRIVAL_LINES,
  ROOK_TIP_LINES,
  getRookTipChatter,
} from '../radioChatter';
import { CASE_FILE_ORDER, CASE_FILES, getAllCaseFileLines } from '../caseFiles';
import type { BountyBossKind } from '../types';
import {
  buildWarrantDossier,
  FIRST_WARRANT_DOSSIER_ID,
  FIRST_WARRANT_LINES,
  shouldShowWarrantDossier,
} from '../warrantDossier';

function mulberry32(seed: number): () => number {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

const ALL_BOSS_KINDS: BountyBossKind[] = [
  'boss_zeppelin',
  'boss_arachne',
  'boss_ignis',
  'boss_purrdition',
  'boss_nyx_void',
  'boss_vault_king',
  'boss_maw_leviathan',
];

/** Workshop §2.4 / story.md §1: jargon characters never say. */
const BANNED_PATTERNS: RegExp[] = [
  /\bescrow\b/i,
  /\borbs?\b/i,
  /\bilvl\b/i,
  /\bitem level\b/i,
  /\brarity\b/i,
  /\bmutators?\b/i,
  /\bvariants?\b/i,
  /\bstanding\b/i,
  /\bfarm(ing|s|ed)?\b/i,
  /\bloot\b/i,
];

function lintLine(text: string): string[] {
  const problems: string[] = [];
  for (const pattern of BANNED_PATTERNS) {
    if (pattern.test(text)) problems.push(`banned word ${pattern} in "${text}"`);
  }
  const bangs = (text.match(/!/g) ?? []).length;
  if (bangs > 1) problems.push(`more than one "!" in "${text}"`);
  if (/[—–]/.test(text)) problems.push(`dash rhythm in "${text}"`);
  return problems;
}

function wordCount(text: string): number {
  return text.trim().split(/\s+/).filter(Boolean).length;
}

function allFactionLines(): string[] {
  const out: string[] = [];
  for (const id of ALL_FACTION_IDS) {
    for (const pool of Object.values(FACTIONS[id].voice)) {
      if (pool) out.push(...pool);
    }
    // Phase 4 pillar-flavored offer/accept pools (§8.5).
    for (const pillar of Object.values(FACTIONS[id].pillarVoice)) {
      out.push(...pillar.offer, ...pillar.accept);
    }
  }
  return out;
}

/** Every line Rook (or Barnaby about Rook) can say in flight. */
function allRookInFlightLines(): string[] {
  const out: string[] = [];
  for (const tier of Object.values(ROOK_LINES)) {
    for (const pool of Object.values(tier)) out.push(...pool);
  }
  out.push(...ROOK_FIRST_SIGHTING_LINES.map((l) => l.text));
  for (const tier of Object.values(ROOK_PILLAR_ARRIVAL_LINES)) {
    for (const pool of Object.values(tier)) out.push(...pool);
  }
  for (const n of [1, 2, 7]) {
    out.push(getRookRecoveredLine(n).text, getRookGotAwayLine(n).text);
  }
  return out;
}

describe('Factions (Bounty Phase 1)', () => {
  it('maps every BountyVariant to a faction per the §3 "Absorbs" table', () => {
    for (const variant of ALL_BOUNTY_VARIANTS) {
      expect(ALL_FACTION_IDS).toContain(getFactionForVariant(variant));
    }
    expect(Object.keys(VARIANT_TO_FACTION).sort()).toEqual([...ALL_BOUNTY_VARIANTS].sort());
    expect(getFactionForVariant('standard')).toBe('post');
    expect(getFactionForVariant('stalker_hunt')).toBe('post');
    expect(getFactionForVariant('double_boss')).toBe('underwriters');
    expect(getFactionForVariant('convoy_intercept')).toBe('treasury');
    expect(getFactionForVariant('boss_rush')).toBe('baron');
    expect(getFactionForVariant('black_market_heist')).toBe('baron');
  });

  it('keeps registry data complete for later phases', () => {
    for (const id of ALL_FACTION_IDS) {
      const f = FACTIONS[id];
      expect(f.id).toBe(id);
      expect(new Set(f.markNames).size).toBe(12);
      const weightSum = Object.values(f.variantWeights).reduce((a, b) => a + (b ?? 0), 0);
      expect(weightSum).toBe(100);
      expect(f.specialtyTools.length).toBeGreaterThan(0);
      for (const event of ['offer', 'accept', 'clear', 'fail'] as const) {
        expect(f.voice[event].length).toBeGreaterThanOrEqual(3);
        expect(f.voice[event].length).toBeLessThanOrEqual(4);
      }
      expect(f.voice.rank_up.length).toBe(4);
      expect(RADIO_SPEAKERS[f.speakerId]).toBeDefined();
    }
    expect(FACTIONS.baron.wildcardTool).toBe(true);
    expect(FACTIONS.baron.speakerId).toBe('gilded_baron');
  });

  it('generates deterministic Named Marks with a seeded rng for every boss kind', () => {
    for (const factionId of ALL_FACTION_IDS) {
      for (const boss of ALL_BOSS_KINDS) {
        const a = generateMarkName(factionId, boss, mulberry32(42));
        const b = generateMarkName(factionId, boss, mulberry32(42));
        expect(a).toEqual(b);
        expect(FACTIONS[factionId].markNames).toContain(a.name);
        expect(a.hullClass).toBe(MARK_HULL_CLASS[boss]);
        expect(a.hullClass.length).toBeGreaterThan(0);
      }
    }
    // Different seeds reach different names over a handful of rolls.
    const names = new Set(
      Array.from({ length: 20 }, (_, i) => generateMarkName('post', 'boss_ignis', mulberry32(i)).name)
    );
    expect(names.size).toBeGreaterThan(3);
    // rng edge: 0.999... stays in range
    expect(generateMarkName('treasury', 'boss_nyx_void', () => 0.9999999).name).toBe(
      FACTIONS.treasury.markNames[11]
    );
  });

  it('stamps faction and Mark on new contracts', () => {
    const contract = createBountyContract(['act1-4'], [], {
      forcedVariant: 'convoy_intercept',
      forcedStageId: 'act1-4',
      rng: mulberry32(7),
    });
    expect(contract).not.toBeNull();
    expect(contract!.factionId).toBe('treasury');
    expect(FACTIONS.treasury.markNames).toContain(contract!.markName);
  });

  it('backfills factionId and markName on legacy contracts and keeps valid ones', () => {
    const sanitized = sanitizeBountyContracts([
      { id: 'legacy_a', stageId: 'act1-4', variant: 'double_boss', mutatorId: 'swarm', createdAt: 1 },
      { id: 'legacy_b', stageId: 'act2-4', variant: 'black_market_heist', mutatorId: 'crosswind', createdAt: 2 },
      {
        id: 'modern',
        stageId: 'act3-4',
        variant: 'standard',
        mutatorId: 'flak_barrage',
        createdAt: 3,
        factionId: 'treasury',
        markName: 'Ninth Ledger',
      },
      {
        id: 'garbage',
        stageId: 'act4-4',
        variant: 'standard',
        mutatorId: 'flak_barrage',
        createdAt: 4,
        factionId: 'pirates',
        markName: 42,
      },
    ]);
    expect(sanitized).toHaveLength(4);
    expect(sanitized[0].factionId).toBe('underwriters');
    expect(FACTIONS.underwriters.markNames).toContain(sanitized[0].markName);
    expect(sanitized[1].factionId).toBe('baron');
    expect(FACTIONS.baron.markNames).toContain(sanitized[1].markName);
    expect(sanitized[2].factionId).toBe('treasury');
    expect(sanitized[2].markName).toBe('Ninth Ledger');
    expect(sanitized[3].factionId).toBe('post');
    expect(FACTIONS.post.markNames).toContain(sanitized[3].markName);
    expect(getContractFactionId({ variant: 'boss_rush' })).toBe('baron');
  });

  it('gives every faction 3 offer + 3 accept lines per endgame pillar and Rook 2 per pillar (§8.5)', () => {
    for (const id of ALL_FACTION_IDS) {
      for (const pillar of ['maw', 'light'] as const) {
        expect(FACTIONS[id].pillarVoice[pillar].offer).toHaveLength(3);
        expect(FACTIONS[id].pillarVoice[pillar].accept).toHaveLength(3);
      }
    }
    for (const tier of ['C', 'post_arc'] as const) {
      for (const pillar of ['maw', 'light'] as const) {
        expect(ROOK_PILLAR_ARRIVAL_LINES[tier][pillar]).toHaveLength(2);
      }
    }
    // The Underwriters grow nervous below the Maw; the Treasury calls the Spire glass unassessed.
    expect(FACTIONS.underwriters.pillarVoice.maw.offer.join(' ')).toContain("don't technically write policy this deep");
    expect(FACTIONS.treasury.pillarVoice.light.offer.join(' ')).toContain('unassessed');
  });

  it('lints every faction, Rook and dossier line for house style', () => {
    const problems: string[] = [];
    for (const line of allFactionLines()) problems.push(...lintLine(line));
    for (const line of allRookInFlightLines()) problems.push(...lintLine(line));
    for (const line of [
      ...FIRST_WARRANT_LINES.opening,
      FIRST_WARRANT_LINES.postIssued,
      FIRST_WARRANT_LINES.otherIssued,
      FIRST_WARRANT_LINES.barnaby,
    ]) {
      problems.push(...lintLine(line));
    }
    expect(problems).toEqual([]);
  });

  it('lints every Case File dossier/debrief line, Rook tip and duel callout (Phase 5)', () => {
    const problems: string[] = [];
    const caseLines = getAllCaseFileLines();
    expect(caseLines.length).toBeGreaterThan(80);
    for (const line of caseLines) {
      problems.push(...lintLine(line.text));
      expect(RADIO_SPEAKERS[line.speaker], line.text).toBeDefined();
      // Calm-space lines: still short enough to read in one breath.
      if (wordCount(line.text) > 42) problems.push(`too long for a dossier: "${line.text}"`);
    }
    for (const id of CASE_FILE_ORDER) {
      problems.push(...lintLine(CASE_FILES[id].teaser), ...lintLine(CASE_FILES[id].revealSummary));
    }
    for (const raw of ROOK_TIP_LINES) {
      problems.push(...lintLine(raw));
      if (wordCount(raw) > 18) problems.push(`tip too long: "${raw}"`);
    }
    const tip = getRookTipChatter('the Treasury', 'Remittance', () => 0.4).lines[0].text;
    expect(tip).not.toContain('{');
    expect(lintLine(tip)).toEqual([]);
    expect(problems).toEqual([]);
    // Odile calls him "No. 7" until the capstone, where she reads Buster's note and says Barnaby.
    const capDebrief = CASE_FILES.capstone_warrant_7.steps[0].debriefClear.map((l) => l.text).join(' ');
    expect(capDebrief).toContain('Barnaby');
    expect(capDebrief).toContain('bottom of the dark');
    expect(CASE_FILES.post_dead_letters.steps[2].debriefClear.map((l) => l.text).join(' ')).toContain(
      'serve at the bottom of the dark'
    );
  });

  it('keeps in-flight Rook and warrant callouts to 12 words or fewer', () => {
    const tooLong = allRookInFlightLines().filter((l) => wordCount(l) > 12);
    expect(tooLong).toEqual([]);
    for (const factionId of ALL_FACTION_IDS) {
      for (const mark of FACTIONS[factionId].markNames) {
        const text = getWarrantFoundChatter('D-12', factionId, mark).lines[0].text;
        expect(wordCount(text), text).toBeLessThanOrEqual(12);
        expect(lintLine(text)).toEqual([]);
      }
    }
    expect(lintLine(getWarrantFoundChatter('3-2').lines[0].text)).toEqual([]);
  });

  it('substitutes the Mark into faction lines and picks rank lines by rank', () => {
    const line = pickFactionLine('underwriters', 'clear', { markName: 'Total Loss', rng: () => 0 });
    expect(line).toBe('The Total Loss is a total loss once again. Our ledgers thank you.');
    expect(pickFactionLine('post', 'rank_up', { rank: 5 })).toBe(FACTIONS.post.voice.rank_up[3]);
    expect(pickFactionLine('post', 'slighted', { rng: () => 0 })).toBe(FACTIONS.post.voice.slighted?.[0]);
    for (const l of allFactionLines()) {
      expect(l.replace(/\{mark\}/g, '')).not.toMatch(/[{}]/);
    }
  });

  it('writes faction flight-log stamps with the Mark', () => {
    expect(getFactionFlightLogStamp('underwriters', 'Prudent Margin', true)).toBe(
      "LOGGED: the Prudent Margin struck from the Underwriters' books."
    );
    expect(
      getSortieFlightLogStamp({
        outcome: 'defeat',
        bountyFactionId: 'treasury',
        bountyMarkName: 'Arrears',
      })
    ).toContain('the Arrears slipped the writ');
    expect(getSortieFlightLogStamp({ outcome: 'victory', bountyCleared: true })).not.toMatch(
      /escrow/i
    );
  });
});

describe('Rook Calloway encounter tiers', () => {
  it('counts encounters from seen chatter ids and escalates tiers', () => {
    expect(getRookEncounterCount([])).toBe(0);
    expect(getRookEncounterCount(['rook_encounter_1', 'rook_encounter_2', 'rook_encounter_3'])).toBe(3);
    expect(getRookTier(1)).toBe('A');
    expect(getRookTier(2)).toBe('A');
    expect(getRookTier(3)).toBe('B');
    expect(getRookTier(5)).toBe('B');
    expect(getRookTier(6)).toBe('C');
    expect(getRookTier(40)).toBe('C');
    expect(getRookTier(2, true)).toBe('post_arc');
  });

  it('stops recording encounters at the tracking cap', () => {
    const seen = [1, 2, 3, 4, 5, 6].map((n) => `rook_encounter_${n}`);
    const res = getBountyRivalChatter('arrival', 0, seen, { rng: () => 0 });
    expect(res.markSeenIds).toBeUndefined();
    expect(res.transmission.lines[0].text).toBe(ROOK_LINES.C.arrival[0]);
    const tierB = getBountyRivalChatter('arrival', 0, seen.slice(0, 3), { rng: () => 0 });
    expect(tierB.markSeenIds).toEqual(['rook_encounter_4']);
    expect(tierB.transmission.lines[0].text).toBe(ROOK_LINES.B.arrival[0]);
  });
});

describe('Warrant Dossier', () => {
  const contract = {
    id: 'c1',
    stageId: 'act2-4',
    variant: 'double_boss' as const,
    mutatorId: 'swarm' as const,
    createdAt: 10,
    source: 'warrant_drop' as const,
    factionId: 'underwriters' as const,
    markName: 'Act of Weather',
  };

  it('builds a faction dossier with one accept line from the issuer', () => {
    const d = buildWarrantDossier(contract, { rng: () => 0 });
    expect(d.kind).toBe('contract');
    expect(d.lines).toHaveLength(1);
    expect(d.lines[0].speaker).toBe('aldous_thrimble');
    expect(d.lines[0].text).toContain('Act of Weather');
    expect(d.hullClass).toBe(MARK_HULL_CLASS.boss_arachne);
    expect(d.seenId).toBeUndefined();
  });

  it("uses Odile's one-time Winghound No. 7 introduction for the first warrant", () => {
    const d = buildWarrantDossier(contract, { isFirstWarrant: true });
    expect(d.kind).toBe('first_warrant');
    expect(d.seenId).toBe(FIRST_WARRANT_DOSSIER_ID);
    expect(d.lines[0].speaker).toBe('odile_fairweather');
    expect(d.lines.some((l) => l.text.includes('No. 7'))).toBe(true);
    expect(d.lines[2].text).toContain('the Underwriters');
    expect(d.lines[d.lines.length - 1].speaker).toBe('barnaby');
    for (const l of d.lines) expect(lintLine(l.text)).toEqual([]);
  });

  it('respects the briefings setting for random dossiers only', () => {
    expect(shouldShowWarrantDossier({ isFirstWarrant: false, briefingsEnabled: false })).toBe(false);
    expect(shouldShowWarrantDossier({ isFirstWarrant: false, briefingsEnabled: true })).toBe(true);
    expect(shouldShowWarrantDossier({ isFirstWarrant: true, briefingsEnabled: false })).toBe(true);
  });
});

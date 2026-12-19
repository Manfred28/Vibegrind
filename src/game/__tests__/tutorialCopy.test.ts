import { describe, expect, it } from 'vitest';
import { HANGAR_GLOSSARY } from '../glossary';
import {
  ARMOR_TUTORIAL_COPY,
  BOUNTY_SPOTLIGHT_COPY,
  BULLET_VISIBILITY_COPY,
  countCopyWords,
  DEFENSE_STAGE_COPY,
  FIRST_HANGAR_LESSON_COPY,
  FIRST_SEEN_SPOTLIGHT_COPY,
  FORGE_TUTORIAL_COPY,
  STAGE_ONE_COMBAT_COPY,
  VOID_DECAY_TUTORIAL_COPY,
} from '../tutorialCopy';

function collectStrings(value: unknown, out: string[] = []): string[] {
  if (typeof value === 'string') {
    out.push(value);
  } else if (Array.isArray(value)) {
    for (const item of value) collectStrings(item, out);
  } else if (value && typeof value === 'object') {
    for (const v of Object.values(value)) collectStrings(v, out);
  }
  return out;
}

describe('tutorialCopy word limits & terminology guardrails', () => {
  it('enforces Stage 1-1 combat & First-Hangar lesson copy budgets', () => {
    expect(countCopyWords(STAGE_ONE_COMBAT_COPY.hudBody)).toBeLessThanOrEqual(
      STAGE_ONE_COMBAT_COPY.hudMaxWords
    );
    expect(
      countCopyWords(STAGE_ONE_COMBAT_COPY.onHitAutoEquipRadio)
    ).toBeLessThanOrEqual(STAGE_ONE_COMBAT_COPY.onHitRadioMaxWords);
    expect(
      countCopyWords(STAGE_ONE_COMBAT_COPY.debriefHangarHint)
    ).toBeLessThanOrEqual(STAGE_ONE_COMBAT_COPY.debriefHintMaxWords);

    expect(
      countCopyWords(FIRST_HANGAR_LESSON_COPY.card1.body)
    ).toBeLessThanOrEqual(FIRST_HANGAR_LESSON_COPY.card1.maxBodyWords);
    expect(
      countCopyWords(FIRST_HANGAR_LESSON_COPY.card2.body)
    ).toBeLessThanOrEqual(FIRST_HANGAR_LESSON_COPY.card2.maxBodyWords);
    expect(
      countCopyWords(
        `${FIRST_HANGAR_LESSON_COPY.card2.suggestionPrefix}Flak Canister${FIRST_HANGAR_LESSON_COPY.card2.suggestionSuffix}`
      )
    ).toBeLessThanOrEqual(FIRST_HANGAR_LESSON_COPY.card2.maxSuggestionWords);
    expect(
      countCopyWords(FIRST_HANGAR_LESSON_COPY.card2.hintBody)
    ).toBeLessThanOrEqual(FIRST_HANGAR_LESSON_COPY.card2.maxHintWords);
    expect(
      countCopyWords(FIRST_HANGAR_LESSON_COPY.card2.wrongActionNote)
    ).toBeLessThanOrEqual(FIRST_HANGAR_LESSON_COPY.card2.maxHintWords);
    expect(
      countCopyWords(FIRST_HANGAR_LESSON_COPY.done.body)
    ).toBeLessThanOrEqual(FIRST_HANGAR_LESSON_COPY.done.maxBodyWords);
  });

  it('enforces Defense pickup line and <= 25-word first-seen tab spotlights', () => {
    expect(countCopyWords(DEFENSE_STAGE_COPY.pickupRadio)).toBeLessThanOrEqual(
      DEFENSE_STAGE_COPY.maxLineWords
    );
    expect(
      countCopyWords(DEFENSE_STAGE_COPY.pickupHudLine)
    ).toBeLessThanOrEqual(DEFENSE_STAGE_COPY.maxLineWords);

    for (const [id, entry] of Object.entries(FIRST_SEEN_SPOTLIGHT_COPY)) {
      const words = countCopyWords(entry.body);
      expect(words, `spotlight "${id}" body exceeded 25 words`).toBeLessThanOrEqual(25);
      expect(words, `spotlight "${id}" exceeded its maxBodyWords`).toBeLessThanOrEqual(
        entry.maxBodyWords
      );
    }
  });

  it('enforces <= 14-word Armor banner with Armor Shell and Armor Broken terms', () => {
    const assembled = `${ARMOR_TUTORIAL_COPY.prefix}${ARMOR_TUTORIAL_COPY.termShell}${ARMOR_TUTORIAL_COPY.middle}${ARMOR_TUTORIAL_COPY.termBroken}${ARMOR_TUTORIAL_COPY.suffix}`;
    expect(assembled).toBe(ARMOR_TUTORIAL_COPY.fullText);
    expect(countCopyWords(ARMOR_TUTORIAL_COPY.fullText)).toBeLessThanOrEqual(14);
    expect(
      countCopyWords(ARMOR_TUTORIAL_COPY.brokenFollowUp)
    ).toBeLessThanOrEqual(ARMOR_TUTORIAL_COPY.maxFollowUpWords);
    expect(
      countCopyWords(
        `${ARMOR_TUTORIAL_COPY.termBroken}${ARMOR_TUTORIAL_COPY.brokenFollowUpSuffix}`
      )
    ).toBeLessThanOrEqual(ARMOR_TUTORIAL_COPY.maxFollowUpWords);
    expect(countCopyWords(ARMOR_TUTORIAL_COPY.radioLine)).toBeLessThanOrEqual(
      ARMOR_TUTORIAL_COPY.maxRadioWords
    );
    expect(HANGAR_GLOSSARY.armor_shell).toBeDefined();
    expect(HANGAR_GLOSSARY.armor_broken).toBeDefined();
  });

  it('keeps Void-Decay tutorial to a single concise sentence with table in glossary', () => {
    const sentences = VOID_DECAY_TUTORIAL_COPY.body
      .split(/[.!?]+/)
      .map((s) => s.trim())
      .filter(Boolean);
    expect(sentences).toHaveLength(1);
    expect(countCopyWords(VOID_DECAY_TUTORIAL_COPY.body)).toBeLessThanOrEqual(
      VOID_DECAY_TUTORIAL_COPY.maxBodyWords
    );
    expect(HANGAR_GLOSSARY.void_decay).toBeDefined();
    expect(HANGAR_GLOSSARY.void_decay.body).toContain('-10%');
    expect(HANGAR_GLOSSARY.void_decay.body).toContain('-60%');
  });

  it('enforces Forge, Bounty/Writ, and Bullet Visibility copy budgets', () => {
    expect(countCopyWords(FORGE_TUTORIAL_COPY.step1.body)).toBeLessThanOrEqual(
      FORGE_TUTORIAL_COPY.step1.maxBodyWords
    );
    expect(countCopyWords(FORGE_TUTORIAL_COPY.step2.body)).toBeLessThanOrEqual(
      FORGE_TUTORIAL_COPY.step2.maxBodyWords
    );

    for (const [key, entry] of Object.entries(BOUNTY_SPOTLIGHT_COPY)) {
      expect(
        countCopyWords(entry.body),
        `bounty spotlight "${key}" body too long`
      ).toBeLessThanOrEqual(entry.maxBodyWords);
      expect(
        countCopyWords(entry.detailNote),
        `bounty spotlight "${key}" detailNote too long`
      ).toBeLessThanOrEqual(entry.maxDetailWords);
    }

    expect(countCopyWords(BULLET_VISIBILITY_COPY.body)).toBeLessThanOrEqual(
      BULLET_VISIBILITY_COPY.maxBodyWords
    );
  });

  it('never uses the retired "Craft Forge" label in any player-facing tutorial copy', () => {
    const allCopy = collectStrings([
      STAGE_ONE_COMBAT_COPY,
      FIRST_HANGAR_LESSON_COPY,
      DEFENSE_STAGE_COPY,
      FIRST_SEEN_SPOTLIGHT_COPY,
      ARMOR_TUTORIAL_COPY,
      VOID_DECAY_TUTORIAL_COPY,
      FORGE_TUTORIAL_COPY,
      BOUNTY_SPOTLIGHT_COPY,
      BULLET_VISIBILITY_COPY,
    ]);
    for (const line of allCopy) {
      expect(line.toLowerCase()).not.toContain('craft forge');
    }
  });
});

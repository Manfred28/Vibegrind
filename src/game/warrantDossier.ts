/**
 * Warrant Dossiers (BOUNTY_FORGE_WORKSHOP.md §4.5, Phase 1).
 *
 * A compact, calm pre-sortie card shown when a writ offer is accepted on the Warrant
 * Board (Phase 2; Phase 1 showed it on contract creation). Dossiers are never in-combat text. `airMailBriefings.ts` keeps returning `null` for Bounty runs; this is
 * a separate code path.
 */
import {
  BOUNTY_MUTATORS,
  getContractFactionId,
  getBountyPillarForStageId,
  getContractPrimaryBossKind,
  getContractVariantLabel,
} from './bounties';
import { getStageById } from './campaign';
import {
  FACTIONS,
  type CrestId,
  type FactionId,
  formatFactionLine,
  getMarkHullClass,
  pickFactionLine,
  pickFactionPillarLine,
} from './factions';
import type { RadioSpeakerId } from './radioChatter';
import { BIOME_BACKGROUND_URLS, getEndlessDarkBackdropUrl } from './sprites';
import type { BountyContract } from './types';
import { CASE_FILES, findCaseStep } from './caseFiles';

/** `seenChatterIds` prefix: an authored launch dossier is shown once per step (§4.5). */
export const CASE_DOSSIER_SEEN_PREFIX = 'case_dossier_';

export function getCaseDossierSeenId(stepId: string): string {
  return `${CASE_DOSSIER_SEEN_PREFIX}${stepId}`;
}

/**
 * Authored launch dossier (Phase 5): shown when a Case File contract is launched, once per
 * step, even with briefings off (it carries the plot). Returns `null` for random contracts.
 */
export function buildCaseDossier(contract: BountyContract): WarrantDossierSpec | null {
  const found = findCaseStep(contract.caseStepId);
  if (!found) return null;
  const { file, step } = found;
  const faction = FACTIONS[file.factionId];
  const art = resolveStageArt(contract.stageId);
  const total = file.steps.length;
  return {
    id: `case_${step.id}_${contract.id}`,
    contractId: contract.id,
    stageId: contract.stageId,
    kind: 'case_file',
    seenId: getCaseDossierSeenId(step.id),
    factionId: file.factionId,
    factionName: file.kind === 'rival' ? 'Winghound Post · Rival File' : faction.name,
    issuerName: faction.issuerName,
    issuerTitle: faction.issuerTitle,
    crestId: file.crestId,
    accentHex: file.kind === 'rival' ? '#F59E0B' : faction.accentHex,
    markName: step.markName,
    hullClass: step.rookArc ? 'black-lacquer racer' : getMarkHullClass(getContractPrimaryBossKind(contract)),
    stageCode: art.code,
    stageName: art.name,
    variantTitle: getContractVariantLabel(contract).title,
    mutatorName: contract.forcedSecondaryMutatorId
      ? `${BOUNTY_MUTATORS[contract.mutatorId].name} + ${BOUNTY_MUTATORS[contract.forcedSecondaryMutatorId].name}`
      : BOUNTY_MUTATORS[contract.mutatorId].name,
    imageUrl: art.imageUrl,
    fallbackGradient: art.fallbackGradient,
    lines: step.dossierLaunch.map((l) => ({ speaker: l.speaker, text: l.text })),
    ctaLabel: 'Launch sortie',
    stampLabel: 'Case File',
    caseFile: {
      title: CASE_FILES[file.id].title,
      stepLabel: total > 1 ? `Part ${step.index} of ${total} · ${step.title}` : step.title,
    },
  };
}

/** `seenChatterIds` entry for Odile's one-time "Winghound No. 7" dossier (§2.2). */
export const FIRST_WARRANT_DOSSIER_ID = 'dossier_first_warrant';

export interface WarrantDossierLine {
  speaker: RadioSpeakerId;
  text: string;
}

export interface WarrantDossierSpec {
  /** Unique per dossier instance. */
  id: string;
  contractId: string;
  stageId: string;
  kind: 'contract' | 'first_warrant' | 'case_file';
  /** `seenChatterIds` entry to record when the dossier is dismissed, if any. */
  seenId?: string;
  factionId: FactionId;
  factionName: string;
  issuerName: string;
  issuerTitle: string;
  crestId: CrestId;
  accentHex: string;
  markName: string;
  hullClass: string;
  stageCode: string;
  stageName: string;
  variantTitle: string;
  mutatorName: string;
  imageUrl: string;
  fallbackGradient: string;
  lines: WarrantDossierLine[];
  ctaLabel: string;
  /** Wax stamp text (default "Warrant"; authored dossiers read "Case File"). */
  stampLabel?: string;
  /** Authored Case File step: file title and "Part 2 of 3 · The Courier-Killer". */
  caseFile?: { title: string; stepLabel: string };
}

/**
 * Odile's first-warrant introduction. `{mark}` is replaced with the contract's hull.
 * The last Odile line depends on who issued the first writ (see `buildFirstWarrantLines`).
 */
export const FIRST_WARRANT_LINES = {
  opening: [
    'Sorting office, Winghound Post. Our ledger shows No. 7 flying again, under the old tail-markings.',
    'I ran that dispatch desk for thirty years. Writs below the crust go to licensed hounds, and you carry the seal.',
  ],
  postIssued: 'Your first is franked and waiting. The {mark}, last seen on your route.',
  otherIssued: 'This first one comes from {issuer}. The Post only franks and carries it.',
  barnaby: "Buster's old guild number. If their archive kept his routes, I want to read them.",
} as const;

function buildFirstWarrantLines(factionId: FactionId, markName: string): WarrantDossierLine[] {
  const third =
    factionId === 'post'
      ? formatFactionLine(FIRST_WARRANT_LINES.postIssued, markName)
      : FIRST_WARRANT_LINES.otherIssued.replace('{issuer}', FACTIONS[factionId].shortName);
  return [
    ...FIRST_WARRANT_LINES.opening.map((text) => ({ speaker: 'odile_fairweather' as const, text })),
    { speaker: 'odile_fairweather', text: third },
    { speaker: 'barnaby', text: FIRST_WARRANT_LINES.barnaby },
  ];
}

function resolveStageArt(stageId: string): {
  imageUrl: string;
  fallbackGradient: string;
  code: string;
  name: string;
} {
  const stage = getStageById(stageId);
  const imageUrl = stage.isEndlessDark && !stage.isFinalMaw && !stage.isEternalLight
    ? getEndlessDarkBackdropUrl(stage.endlessDepth ?? 1)
    : BIOME_BACKGROUND_URLS[stage.biomeId];
  return {
    imageUrl,
    fallbackGradient: 'linear-gradient(135deg, #1d1218 0%, #3b1a24 52%, #0d0a10 100%)',
    code: stage.code,
    name: stage.name,
  };
}

/**
 * Builds the dossier for a freshly accepted contract. When `isFirstWarrant` is true,
 * Odile's one-time introduction replaces the faction `accept` line. From issuer Rank 2
 * (§3.2) the dossier gains a second, more personal line from the same pool.
 */
export function buildWarrantDossier(
  contract: BountyContract,
  options: { isFirstWarrant?: boolean; rng?: () => number; issuerRank?: number } = {}
): WarrantDossierSpec {
  const factionId = getContractFactionId(contract);
  const faction = FACTIONS[factionId];
  const pillar = getBountyPillarForStageId(contract.stageId);
  const markName = contract.markName ?? 'Unnamed Hull';
  const art = resolveStageArt(contract.stageId);
  const isFirst = Boolean(options.isFirstWarrant);
  const firstSpeaker: RadioSpeakerId = isFirst ? 'odile_fairweather' : faction.speakerId;
  const lines: WarrantDossierLine[] = isFirst
    ? buildFirstWarrantLines(factionId, markName)
    : [
        {
          speaker: firstSpeaker,
          text:
            pickFactionPillarLine(factionId, pillar, 'accept', { markName, rng: options.rng }) ??
            `The ${markName} is yours to serve.`,
        },
      ];
  if (!isFirst && (options.issuerRank ?? 1) >= 2) {
    const pool = pillar === 'dark' ? faction.voice.accept : faction.pillarVoice[pillar].accept;
    const used = lines[0].text;
    const second = pool
      .map((l) => formatFactionLine(l, markName))
      .find((l) => l !== used);
    if (second) lines.push({ speaker: faction.speakerId, text: second });
  }
  if (!isFirst && contract.slightedFactionId) {
    // Contested Claim served: the issuer notes it won the claim (one calm line, no jargon).
    lines.push({
      speaker: 'barnaby',
      text: `${FACTIONS[contract.slightedFactionId].shortName.replace(/^the /, 'The ')} wanted this one too. They'll get over it.`,
    });
  }

  return {
    id: isFirst ? `${FIRST_WARRANT_DOSSIER_ID}_${contract.id}` : `dossier_${contract.id}`,
    contractId: contract.id,
    stageId: contract.stageId,
    kind: isFirst ? 'first_warrant' : 'contract',
    seenId: isFirst ? FIRST_WARRANT_DOSSIER_ID : undefined,
    factionId,
    factionName: faction.name,
    issuerName: faction.issuerName,
    issuerTitle: faction.issuerTitle,
    crestId: faction.crestId,
    accentHex: faction.accentHex,
    markName,
    hullClass: getMarkHullClass(getContractPrimaryBossKind(contract)),
    stageCode: art.code,
    stageName: art.name,
    variantTitle: getContractVariantLabel(contract).title,
    mutatorName: BOUNTY_MUTATORS[contract.mutatorId].name,
    imageUrl: art.imageUrl,
    fallbackGradient: art.fallbackGradient,
    lines,
    ctaLabel: 'Stamp the Chart',
  };
}

/**
 * Dossier gate. Random-contract dossiers respect the briefings setting; Odile's
 * one-time first-warrant dossier always shows once, like authored Case File
 * dossiers (§4.5), because it establishes "Winghound No. 7".
 */
export function shouldShowWarrantDossier(params: {
  isFirstWarrant: boolean;
  briefingsEnabled: boolean;
}): boolean {
  return params.isFirstWarrant || params.briefingsEnabled;
}

/** Contracts created after `sinceMs` that have no dossier yet (App queue helper). */
export function selectContractsNeedingDossier(
  contracts: readonly BountyContract[],
  sinceMs: number,
  alreadyQueued: ReadonlySet<string>
): BountyContract[] {
  return contracts.filter((c) => c.createdAt >= sinceMs && !alreadyQueued.has(c.id));
}

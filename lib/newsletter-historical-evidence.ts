
import {
  isActiveManager,
} from "./league-managers";

import {
  isHistoricalStorylineCategory,
  NEWSLETTER_INTELLIGENCE_POLICY,
  type HistoricalStoryline,
  type HistoricalStorylineCategory,
  type NewsletterMatchupContext,
} from "./newsletter-historical-intelligence";

import type {
  NewsletterEvidenceRegistry,
} from "./newsletter-evidence-registry";

const PAIR_SPECIFIC_CATEGORIES =
  new Set<HistoricalStorylineCategory>([
    "rivalry",
    "head-to-head",
    "championship-rematch",
  ]);

function nonempty(
  value: unknown,
  maximumLength = 500
): value is string {

  return (
    typeof value === "string" &&
    value.trim().length > 0 &&
    value.length <= maximumLength
  );
}

export function validateNewsletterMatchupContext(
  context: NewsletterMatchupContext
): boolean {

  return (
    !!context &&
    nonempty(context.matchupId, 200) &&
    Number.isInteger(context.season) &&
    context.season >=
      NEWSLETTER_INTELLIGENCE_POLICY.minimumSeason &&
    context.season <= 2100 &&
    Number.isInteger(context.week) &&
    context.week >= 1 &&
    context.week <= 18 &&
    Array.isArray(context.managerIds) &&
    context.managerIds.length === 2 &&
    new Set(context.managerIds).size === 2 &&
    context.managerIds.every(isActiveManager)
  );
}

export function validateHistoricalStoryline(
  storyline: HistoricalStoryline,
  context: NewsletterMatchupContext,
  registry?: NewsletterEvidenceRegistry
): boolean {

  if (
    !storyline ||
    !storyline.evidence ||
    !validateNewsletterMatchupContext(context)
  ) {
    return false;
  }

  if (
    !nonempty(storyline.id, 200) ||
    !nonempty(storyline.storylineKey, 200) ||
    !nonempty(storyline.fact) ||
    !isHistoricalStorylineCategory(
      storyline.category
    )
  ) {
    return false;
  }

  if (
    !Number.isInteger(storyline.season) ||
    storyline.season <
      NEWSLETTER_INTELLIGENCE_POLICY.minimumSeason ||
    storyline.season > context.season
  ) {
    return false;
  }

  if (
    storyline.season === context.season &&
    storyline.week === undefined
  ) {
    return false;
  }

  if (storyline.week !== undefined) {

    if (
      !Number.isInteger(storyline.week) ||
      storyline.week < 1 ||
      storyline.week > 18
    ) {
      return false;
    }

    if (
      storyline.season === context.season &&
      storyline.week > context.week
    ) {
      return false;
    }
  }

  if (
    !Array.isArray(storyline.managerIds) ||
    storyline.managerIds.length === 0 ||
    new Set(storyline.managerIds).size !==
      storyline.managerIds.length ||
    !storyline.managerIds.every(isActiveManager)
  ) {
    return false;
  }

  const matchingManagers =
    storyline.managerIds.filter(managerId =>
      context.managerIds.includes(managerId)
    );

  if (!matchingManagers.length) {
    return false;
  }

  if (
    PAIR_SPECIFIC_CATEGORIES.has(
      storyline.category
    ) &&
    (
      storyline.managerIds.length !== 2 ||
      matchingManagers.length !== 2
    )
  ) {
    return false;
  }

  if (
    !Number.isFinite(storyline.importance) ||
    storyline.importance < 0 ||
    storyline.importance > 100
  ) {
    return false;
  }

  const evidence = storyline.evidence;

  const validEvidence =
    evidence.verified === true &&
    nonempty(evidence.source, 100) &&
    nonempty(evidence.recordId, 200) &&
    Number.isSafeInteger(evidence.revision) &&
    evidence.revision > 0;

  if (!validEvidence) {
    return false;
  }

  if (
    registry &&
    !registry.supports(storyline)
  ) {
    return false;
  }

  return true;
}

export function filterVerifiedHistoricalStorylines(
  candidates: readonly HistoricalStoryline[],
  context: NewsletterMatchupContext,
  registry?: NewsletterEvidenceRegistry
): HistoricalStoryline[] {

  const groups =
    new Map<string, HistoricalStoryline[]>();

  for (const candidate of candidates) {

    if (
      !candidate ||
      !nonempty(candidate.id, 200)
    ) {
      continue;
    }

    const group =
      groups.get(candidate.id) ?? [];

    group.push(candidate);

    groups.set(candidate.id, group);
  }

  const accepted: HistoricalStoryline[] = [];

  for (const group of groups.values()) {

    if (group.length !== 1) {
      continue;
    }

    const candidate = group[0];

    if (
      validateHistoricalStoryline(
        candidate,
        context,
        registry
      )
    ) {
      accepted.push(candidate);
    }
  }

  return accepted;
}

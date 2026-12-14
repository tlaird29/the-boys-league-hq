
import {
  HISTORICAL_FINALE_POLICY,
  historicalFinaleSeasons,
  validFinaleSeason,
  type HistoricalFinaleStage,
} from "./historical-finale-policy";

import {
  emptyHistoricalFinaleEvidence,
  evaluateHistoricalFinaleProgress,
  type HistoricalFinaleEvidence,
} from "./historical-finale-progress";

export type HistoricalFinaleAction =
  | "generate-awards"
  | "publish-approved-awards"
  | "prepare-archive"
  | "produce-documentary"
  | "publish-approved-documentary";

export type HistoricalFinaleQueueEntry = {
  season: number;
  stage: HistoricalFinaleStage;
  action: HistoricalFinaleAction | null;
  commissionerApprovalRequired: boolean;
  documentaryProductionInProgress: boolean;
};

function actionForStage(
  stage: HistoricalFinaleStage
): HistoricalFinaleAction | null {
  switch (stage) {
    case "awaiting-award-generation":
      return "generate-awards";

    case "awaiting-award-publication":
      return "publish-approved-awards";

    case "awaiting-archive":
      return "prepare-archive";

    case "awaiting-documentary-production":
      return "produce-documentary";

    case "awaiting-documentary-publication":
      return "publish-approved-documentary";

    default:
      return null;
  }
}

export function buildHistoricalFinaleQueue(
  input: {
    currentSeason: number;
    evidence: readonly HistoricalFinaleEvidence[];
  }
) {
  const blockers: string[] = [];

  const seasons = historicalFinaleSeasons(
    input.currentSeason
  );

  const evidenceBySeason =
    new Map<number, HistoricalFinaleEvidence>();

  if (seasons.length === 0) {
    blockers.push("Invalid current season.");
  }

  for (const evidence of input.evidence) {
    if (
      !validFinaleSeason(evidence.season) ||
      evidence.season > input.currentSeason
    ) {
      blockers.push(
        `Invalid evidence season: ${evidence.season}`
      );

      continue;
    }

    if (evidenceBySeason.has(evidence.season)) {
      blockers.push(
        `Duplicate season evidence: ${evidence.season}`
      );

      continue;
    }

    evidenceBySeason.set(
      evidence.season,
      evidence
    );
  }

  const entries: HistoricalFinaleQueueEntry[] =
    seasons.map(season => {

      const evidence =
        evidenceBySeason.get(season) ??
        emptyHistoricalFinaleEvidence(season);

      const stage =
        evaluateHistoricalFinaleProgress(evidence);

      return {
        season,
        stage,
        action: actionForStage(stage),
        commissionerApprovalRequired:
          stage === "awaiting-award-approval" ||
          stage === "awaiting-documentary-approval",
        documentaryProductionInProgress:
          evidence.documentaryProductionInProgress
            === true,
      };
    });

  const activeDocumentaries = entries.filter(
    entry => entry.documentaryProductionInProgress
  ).length;

  if (
    activeDocumentaries >
    HISTORICAL_FINALE_POLICY
      .maximumConcurrentDocumentaries
  ) {
    blockers.push(
      "Documentary concurrency limit exceeded."
    );
  }

  const actionable = entries.filter(entry => {
    if (!entry.action) {
      return false;
    }

    if (
      entry.action === "produce-documentary" &&
      activeDocumentaries >=
        HISTORICAL_FINALE_POLICY
          .maximumConcurrentDocumentaries
    ) {
      return false;
    }

    return true;
  });

  const nextAction =
    blockers.length === 0
      ? actionable[0] ?? null
      : null;

  return {
    status:
      blockers.length > 0
        ? "blocked" as const
        : "planned" as const,

    blockers,
    entries,
    nextAction,

    totalSeasons: entries.length,

    completedSeasons: entries.filter(
      entry => entry.stage === "complete"
    ).length,

    pendingApprovals: entries.filter(
      entry => entry.commissionerApprovalRequired
    ),

    activeDocumentaries,

    historicalNewsletterJobs: 0,

    executionPerformed: false,
    productionExecutionEnabled: false,
    databaseWrites: 0,
    aiRequests: 0,
    renderingRequests: 0,
    emailsSent: 0,
    amountSpentCents: 0,
  };
}

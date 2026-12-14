
import {
  evaluateSeasonRollover,
  type SeasonRolloverInput,
} from "./automatic-season-rollover";

export type AnnualRolloverEvidence = {
  season: number;
  championshipFinalized: boolean;
  historicalCoverageVerified: boolean;
  annualAwardsPublished: boolean;
  seasonArchiveVerified: boolean;
  careerRecordsVerified: boolean;
  managerContinuityVerified: boolean;
};

export const ANNUAL_ROLLOVER_POLICY =
  Object.freeze({
    commissionerApprovalRequired: false,
    preserveLifetimeRecords: true,
    preserveChampionships: true,
    preserveManagerTrophies: true,
    preserveRivalries: true,
    preserveNewsletterArchive: true,
    carryForwardPlayerGrades: false,
    historicalNewsletterBackfill: false,
    requireDocumentaryPublicationForRollover: false,
    productionExecutionEnabled: false,
  });

export function prepareAnnualRollover(
  input: SeasonRolloverInput & {
    evidence: AnnualRolloverEvidence;
  }
) {
  const restrictions = {
    databaseWrites: 0,
    yahooRequests: 0,
    emailsSent: 0,
    historicalNewsletterJobs: 0,
    previousPlayerGradesCopied: 0,
    commissionerApprovalRequired: false,
    rolloverPerformed: false,
  } as const;

  const blocked = (reason: string) => ({
    status: "blocked" as const,
    reason,
    candidate: null,
    transition: null,
    ...restrictions,
  });

  const active =
    input.registeredSeasons.filter(
      season => season.status === "active"
    );

  if (
    active.length !== 1 ||
    active[0].season !==
      input.evidence.season
  ) {
    return blocked(
      "Current season evidence does not match the registry."
    );
  }

  const evidence = input.evidence;

  if (
    evidence.championshipFinalized !== true ||
    evidence.historicalCoverageVerified !== true ||
    evidence.annualAwardsPublished !== true ||
    evidence.seasonArchiveVerified !== true ||
    evidence.careerRecordsVerified !== true ||
    evidence.managerContinuityVerified !== true
  ) {
    return blocked(
      "Required season finale evidence is incomplete."
    );
  }

  const rollover =
    evaluateSeasonRollover(input);

  if (
    rollover.status !== "ready" ||
    !rollover.candidate ||
    !rollover.previousSeason
  ) {
    return blocked(rollover.reason);
  }

  if (rollover.candidate.finished) {
    return blocked(
      "Discovered next season is already completed."
    );
  }

  return {
    status: "prepared" as const,

    reason:
      "Verified annual transition prepared.",

    candidate: rollover.candidate,

    transition: {
      previousSeason:
        rollover.previousSeason.season,

      nextSeason:
        rollover.candidate.season,

      previousLeagueKey:
        rollover.previousSeason.leagueKey,

      nextLeagueKey:
        rollover.candidate.leagueKey,

      preserveLifetimeRecords: true,
      preserveChampionships: true,
      preserveManagerTrophies: true,
      preserveRivalries: true,
      preserveNewsletterArchive: true,

      initializeNewSeasonStandings: true,
      initializeNewSeasonAwards: true,
      initializeNewSeasonPlayerValuations: true,

      copyPreviousSeasonPlayerGrades: false,

      generateHistoricalNewsletters: false,

      requireManualSeasonSetup: false,

      requireDocumentaryPublication: false,
    },

    ...restrictions,
  };
}

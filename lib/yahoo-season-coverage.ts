export const SEASON_COVERAGE_POLICY = Object.freeze({
  version: "1.0.0",
  minimumSeason: 2020,
  expectedRegularSeasonTeams: 10,
  expectedRegularSeasonMatchups: 5,
  maximumWeeksPerBatch: 3,
  maximumPlannedWeeks: 18,
  maximumConcurrentRequests: 1,
  requestTimeoutMs: 10000,
  automaticRetries: false,
  automaticRetrieval: false,
  fullSeasonRetrievalEnabled: false,
  historicalRetention: false,
  publicationEnabled: false,
});

export type SeasonCoverageInput = {
  season: number;
  startWeek: number;
  regularSeasonEndWeek: number;
  championshipWeek: number;
  completedThroughWeek: number;
};

export type SeasonPhase =
  | "regular-season"
  | "playoffs";

export type PlannedSeasonWeek = {
  week: number;
  phase: SeasonPhase;
  eligibleForRetrieval: boolean;
};

export type WeekCoverageEvidence = {
  week: number;
  scoringFinal: boolean;
  teamKeys: readonly string[];
  matchupCount: number;
  phase: SeasonPhase;
};

export function createSeasonCoveragePlan(
  input: SeasonCoverageInput
) {
  const {
    season,
    startWeek,
    regularSeasonEndWeek,
    championshipWeek,
    completedThroughWeek,
  } = input;

  const values = [
    season,
    startWeek,
    regularSeasonEndWeek,
    championshipWeek,
    completedThroughWeek,
  ];

  if (!values.every(Number.isSafeInteger)) {
    throw new Error(
      "Season boundaries must be integers."
    );
  }

  if (
    season <
      SEASON_COVERAGE_POLICY.minimumSeason ||
    season > 2100
  ) {
    throw new Error("Invalid season.");
  }

  const maximumWeek =
    season === 2020 ? 17 : 18;

  if (
    startWeek < 1 ||
    regularSeasonEndWeek < startWeek ||
    championshipWeek <= regularSeasonEndWeek ||
    championshipWeek > maximumWeek ||
    completedThroughWeek < 0 ||
    completedThroughWeek > maximumWeek
  ) {
    throw new Error(
      "Invalid season coverage boundaries."
    );
  }

  const weeks: PlannedSeasonWeek[] = [];

  for (
    let week = startWeek;
    week <= championshipWeek;
    week++
  ) {
    weeks.push({
      week,
      phase:
        week <= regularSeasonEndWeek
          ? "regular-season"
          : "playoffs",

      eligibleForRetrieval:
        week <= completedThroughWeek,
    });
  }

  const eligibleWeeks = weeks.filter(
    week => week.eligibleForRetrieval
  );

  const regularSeasonWeeks =
    eligibleWeeks.filter(
      week => week.phase === "regular-season"
    );

  const playoffWeeks =
    eligibleWeeks.filter(
      week => week.phase === "playoffs"
    );

  const batches: {
    phase: SeasonPhase;
    startWeek: number;
    endWeek: number;
    weeks: number[];
  }[] = [];

  for (const phaseWeeks of [
    regularSeasonWeeks,
    playoffWeeks,
  ]) {
    for (
      let index = 0;
      index < phaseWeeks.length;
      index +=
        SEASON_COVERAGE_POLICY
          .maximumWeeksPerBatch
    ) {
      const batch = phaseWeeks.slice(
        index,
        index +
          SEASON_COVERAGE_POLICY
            .maximumWeeksPerBatch
      );

      batches.push({
        phase: batch[0].phase,
        startWeek: batch[0].week,
        endWeek: batch[batch.length - 1].week,
        weeks: batch.map(item => item.week),
      });
    }
  }

  return {
    season,
    startWeek,
    regularSeasonEndWeek,
    championshipWeek,
    completedThroughWeek,
    maximumWeek,

    weeks,
    batches,

    expectedRegularSeasonWeeks:
      regularSeasonEndWeek - startWeek + 1,

    expectedPlayoffWeeks:
      championshipWeek - regularSeasonEndWeek,

    eligibleWeekCount:
      eligibleWeeks.length,

    remainingWeekCount:
      weeks.length - eligibleWeeks.length,

    estimatedExistingApiRequests:
      eligibleWeeks.length * 2,

    estimatedOptimizedApiRequests:
      eligibleWeeks.length > 0
        ? eligibleWeeks.length + 1
        : 0,

    seasonReportedComplete:
      completedThroughWeek >= championshipWeek,

    fullSeasonRetrievalEnabled: false,
    yahooRequests: 0,
    databaseWrites: 0,
  };
}

export function validateSeasonCoverage(
  input: SeasonCoverageInput,
  evidence: readonly WeekCoverageEvidence[]
) {
  const plan = createSeasonCoveragePlan(input);

  const evidenceByWeek = new Map<
    number,
    WeekCoverageEvidence
  >();

  const issues: string[] = [];

  const verifiedRegularSeasonWeeks: number[] =
    [];

  const observedPlayoffWeeks: number[] = [];

  const missingWeeks: number[] = [];

  const invalidWeeks: number[] = [];

  const duplicateWeeks = new Set<number>();

  let regularSeasonTeamKeys:
    Set<string> | null = null;

  for (const item of evidence) {
    if (evidenceByWeek.has(item.week)) {
      duplicateWeeks.add(item.week);

      issues.push(
        `Duplicate evidence for week ${item.week}.`
      );
    }

    evidenceByWeek.set(item.week, item);
  }

  for (const item of evidence) {
    const expected = plan.weeks.find(
      week => week.week === item.week
    );

    if (
      !expected ||
      !expected.eligibleForRetrieval
    ) {
      issues.push(
        `Unexpected evidence for week ${item.week}.`
      );
    }
  }

  for (const planned of plan.weeks) {
    if (!planned.eligibleForRetrieval) {
      continue;
    }

    const actual = evidenceByWeek.get(
      planned.week
    );

    if (!actual) {
      missingWeeks.push(planned.week);
      continue;
    }

    const uniqueKeys = new Set(
      actual.teamKeys
    );

    const validTeamKeys =
      actual.teamKeys.every(
        key =>
          typeof key === "string" &&
          key.trim().length > 0
      );

    const valid =
      !duplicateWeeks.has(planned.week) &&
      actual.scoringFinal &&
      actual.phase === planned.phase &&
      validTeamKeys &&
      Number.isSafeInteger(
        actual.matchupCount
      ) &&
      actual.matchupCount > 0 &&
      actual.matchupCount <= 5 &&
      uniqueKeys.size ===
        actual.teamKeys.length &&
      actual.teamKeys.length ===
        actual.matchupCount * 2;

    if (!valid) {
      invalidWeeks.push(planned.week);

      issues.push(
        `Week ${planned.week}: invalid ` +
        "or incomplete matchup evidence."
      );

      continue;
    }

    if (
      planned.phase === "regular-season"
    ) {
      if (
        actual.matchupCount !==
          SEASON_COVERAGE_POLICY
            .expectedRegularSeasonMatchups ||
        uniqueKeys.size !==
          SEASON_COVERAGE_POLICY
            .expectedRegularSeasonTeams
      ) {
        invalidWeeks.push(planned.week);

        issues.push(
          `Week ${planned.week}: incomplete ` +
          "regular-season team coverage."
        );

        continue;
      }

      if (!regularSeasonTeamKeys) {
        regularSeasonTeamKeys = uniqueKeys;
      }

      const sameTeams =
        [...uniqueKeys].every(
          key =>
            regularSeasonTeamKeys?.has(key)
        );

      if (!sameTeams) {
        invalidWeeks.push(planned.week);

        issues.push(
          `Week ${planned.week}: inconsistent ` +
          "regular-season team identities."
        );

        continue;
      }

      verifiedRegularSeasonWeeks.push(
        planned.week
      );
    } else {
      if (
        !regularSeasonTeamKeys ||
        [...uniqueKeys].some(
          key =>
            !regularSeasonTeamKeys?.has(key)
        )
      ) {
        invalidWeeks.push(planned.week);

        issues.push(
          `Week ${planned.week}: playoff ` +
          "team identity could not be reconciled."
        );

        continue;
      }

      observedPlayoffWeeks.push(
        planned.week
      );
    }
  }

  const regularSeasonComplete =
    verifiedRegularSeasonWeeks.length ===
      plan.expectedRegularSeasonWeeks &&
    issues.length === 0;

  const eligibleRegularSeasonCount =
    plan.weeks.filter(
      week =>
        week.phase === "regular-season" &&
        week.eligibleForRetrieval
    ).length;

  return {
    season: input.season,

    verifiedRegularSeasonWeeks,
    observedPlayoffWeeks,
    missingWeeks,
    invalidWeeks,
    issues,

    regularSeasonComplete,

    completedRegularSeasonCoverageVerified:
      eligibleRegularSeasonCount > 0 &&
      verifiedRegularSeasonWeeks.length ===
        eligibleRegularSeasonCount &&
      issues.length === 0,

    allRequestedWeeksObserved:
      plan.eligibleWeekCount > 0 &&
      missingWeeks.length === 0 &&
      invalidWeeks.length === 0 &&
      issues.length === 0,

    playoffCoverageVerified: false,
    officialStandingsVerified: false,
    championshipVerified: false,
    fullSeasonVerified: false,

    historicalRetention: false,
    publicationEnabled: false,
    databaseWrites: 0,
  };
}
import type {
  buildBltiSpecialTeamsPerformance,
} from "./blti-special-teams-performance";

type PerformanceResult =
  ReturnType<
    typeof buildBltiSpecialTeamsPerformance
  >;

export const BLTI_SPECIAL_TEAMS_READINESS = {
  minimumKickers: 24,
  minimumDefenses: 32,
  minimumRecordedGames: 3,
  maximumAgeHours: 48,
  officialRulingsEnabled: false,
} as const;

export function assessBltiSpecialTeamsReadiness(
  input: {
    performance: PerformanceResult;
    season: number;
    throughWeek: number;
    retrievedAt: string;
    sourceAuthorized: boolean;
    sourceCoverageVerified: boolean;
    now?: number;
  }
) {
  const issues: string[] = [];

  const now =
    input.now ?? Date.now();

  const ageHours =
    (
      now -
      Date.parse(input.retrievedAt)
    ) / 3600000;

  if (
    !Number.isFinite(ageHours) ||
    ageHours < 0 ||
    ageHours >
      BLTI_SPECIAL_TEAMS_READINESS
        .maximumAgeHours
  ) {
    issues.push(
      "Special teams statistics are stale or invalid."
    );
  }

  if (!input.sourceAuthorized) {
    issues.push(
      "Source authorization not verified."
    );
  }

  if (!input.sourceCoverageVerified) {
    issues.push(
      "Source coverage not verified."
    );
  }

  if (
    input.performance.status !==
    "experimental"
  ) {
    issues.push(
      "Special teams performance unavailable."
    );

    return {
      status: "blocked" as const,
      issues,
      eligiblePlayers: [],
      officialRulingsEnabled: false,
    };
  }

  const performance =
    input.performance;

  if (
    performance.season !== input.season ||
    performance.throughWeek !==
      input.throughWeek
  ) {
    issues.push(
      "Performance period mismatch."
    );
  }

  const eligiblePlayers =
    performance.players.filter(
      player =>
        player.scoringVerified &&
        player.recordedGames >=
          BLTI_SPECIAL_TEAMS_READINESS
            .minimumRecordedGames &&
        typeof player.estimatedPointsPerGame
          === "number" &&
        Number.isFinite(
          player.estimatedPointsPerGame
        )
    );

  const kickerCount =
    eligiblePlayers.filter(
      player => player.position === "K"
    ).length;

  const defenseCount =
    eligiblePlayers.filter(
      player => player.position === "DEF"
    ).length;

  if (
    kickerCount <
    BLTI_SPECIAL_TEAMS_READINESS
      .minimumKickers
  ) {
    issues.push(
      "Insufficient kicker coverage."
    );
  }

  if (
    defenseCount <
    BLTI_SPECIAL_TEAMS_READINESS
      .minimumDefenses
  ) {
    issues.push(
      "Insufficient defense coverage."
    );
  }

  return {
    status:
      issues.length === 0
        ? "ready" as const
        : "blocked" as const,

    issues,

    kickerCount,

    defenseCount,

    eligiblePlayers:
      issues.length === 0
        ? eligiblePlayers
        : [],

    ageHours,

    officialRulingsEnabled: false,
  };
}
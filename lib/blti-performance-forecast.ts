export const BLTI_FORECAST_POLICY = {
  seasonWeight: 0.55,
  recentWeight: 0.45,
  minimumRecordedGames: 3,
  minimumRecentGames: 2,
  officialRulingsEnabled: false,
} as const;

export type BltiForecastInput = {
  playerId: string;
  seasonAverage: number;
  recentAverage: number | null;
  recordedGames: number;
  recentRecordedGames: number;
};

export function forecastBltiPerformance(
  input: BltiForecastInput
) {
  const valid =
    Number.isFinite(input.seasonAverage) &&
    Number.isInteger(input.recordedGames) &&
    input.recordedGames >=
      BLTI_FORECAST_POLICY.minimumRecordedGames;

  if (!valid) {
    return {
      playerId: input.playerId,
      estimatedPointsPerGame: null,
      method: "insufficient-evidence",
      projectionsVerified: false,
      participationVerified: false,
      officialRulingsEnabled: false,
    };
  }

  const recentAvailable =
    input.recentAverage !== null &&
    Number.isFinite(input.recentAverage) &&
    Number.isInteger(input.recentRecordedGames) &&
    input.recentRecordedGames >=
      BLTI_FORECAST_POLICY.minimumRecentGames &&
    input.recentRecordedGames <=
      input.recordedGames;

  const estimate =
    recentAvailable
      ? input.seasonAverage *
          BLTI_FORECAST_POLICY.seasonWeight +
        input.recentAverage! *
          BLTI_FORECAST_POLICY.recentWeight
      : input.seasonAverage;

  return {
    playerId: input.playerId,

    estimatedPointsPerGame:
      Math.round(
        Math.max(0, estimate) * 100
      ) / 100,

    method:
      recentAvailable
        ? "weighted-season-and-recent"
        : "season-average",

    source: "blti-proprietary" as const,

    projectionsVerified: false,

    participationVerified: false,

    officialRulingsEnabled: false,
  };
}
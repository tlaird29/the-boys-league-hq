import type {
  BltiInjuryAvailability,
} from "./blti-player-injury-evidence";

export type BltiInjuryTimeline = {
  playerId: string;
  season: number;
  status:
    | "temporary"
    | "indefinite-ir"
    | "season-ending";
  expectedReturnWeek: number | null;
  source: string;
  verifiedAt: string;
};

export type BltiInjuryContext = {
  season: number;
  throughWeek: number;
  fantasyChampionshipWeek: number;
  timelines: readonly BltiInjuryTimeline[];
};

export function calculateBltiInjuryAdjustment(
  player: {
    id: string;
    injuryStatus: string | null;
    availability: string;
  },
  context?: BltiInjuryContext,
  now = Date.now()
) {
  const injury =
    (player.injuryStatus ?? "")
      .trim()
      .toUpperCase();

  const result = (
    multiplier: number | null,
    reason: string,
    timelineVerified = false,
    expectedWeeksMissed: number | null = null
  ) => ({
    multiplier,
    reason,
    timelineVerified,
    expectedWeeksMissed,
    officialRulingsEnabled: false,
  });

  const timelines =
    context?.timelines.filter(
      row =>
        row.playerId === player.id &&
        row.season === context.season
    ) ?? [];

  if (timelines.length > 1) {
    return result(
      null,
      "Conflicting injury timelines."
    );
  }

  const timeline = timelines[0];

  if (timeline) {
    const ageHours =
      (now - Date.parse(timeline.verifiedAt)) /
      3600000;

    if (
      !timeline.source.trim() ||
      !Number.isFinite(ageHours) ||
      ageHours < 0 ||
      ageHours > 168
    ) {
      return result(
        null,
        "Injury timeline requires verification."
      );
    }

    if (
      timeline.status === "season-ending" ||
      timeline.status === "indefinite-ir"
    ) {
      return result(
        0,
        timeline.status === "season-ending"
          ? "Confirmed season-ending injury."
          : "Confirmed indefinite injured reserve.",
        true
      );
    }
  }

  if (
    !timeline &&
    player.availability !== "unavailable" &&
    (injury === "QUESTIONABLE" ||
      injury === "DOUBTFUL" ||
      injury === "PROBABLE")
  ) {
    return result(
      1,
      "No routine injury designation penalty.",
      false,
      0
    );
  }

  const requiresTimeline =
    ["IR", "OUT", "PUP"].includes(injury) ||
    player.availability === "unavailable" ||
    timeline?.status === "temporary";

  if (!requiresTimeline) {
    if (player.availability !== "active" &&
        player.availability !== "questionable" &&
        player.availability !== "doubtful") {
      return result(null, "Player availability unverified.");
    }

    return result(
      1,
      "No injury adjustment.",
      false,
      0
    );
  }

  if (
    !context ||
    !timeline ||
    timeline.status !== "temporary" ||
    timeline.expectedReturnWeek === null ||
    !Number.isInteger(
      timeline.expectedReturnWeek
    ) ||
    timeline.expectedReturnWeek < 1 ||
    timeline.expectedReturnWeek > 19 ||
    !Number.isInteger(context.throughWeek) ||
    context.throughWeek < 0 ||
    !Number.isInteger(
      context.fantasyChampionshipWeek
    ) ||
    context.fantasyChampionshipWeek > 18 ||
    context.fantasyChampionshipWeek < 1
  ) {
    return result(
      null,
      "Verified return timeline unavailable."
    );
  }

  const remainingWeeks = Math.max(
    0,
    context.fantasyChampionshipWeek -
      context.throughWeek
  );

  if (remainingWeeks === 0) {
    return result(
      0,
      "Fantasy season completed.",
      true,
      0
    );
  }

  const nextWeek =
    context.throughWeek + 1;

  if (
    timeline.expectedReturnWeek < nextWeek &&
    player.availability === "unavailable"
  ) {
    return result(
      null,
      "Expected return has passed; updated injury evidence required."
    );
  }

  const expectedWeeksMissed = Math.min(
    remainingWeeks,
    Math.max(
      0,
      timeline.expectedReturnWeek - nextWeek
    )
  );

  const multiplier =
    (remainingWeeks - expectedWeeksMissed) /
    remainingWeeks;

  return result(
    multiplier,
    multiplier === 0
      ? "No expected remaining fantasy weeks."
      : "Adjusted for expected future weeks missed.",
    true,
    expectedWeeksMissed
  );
}

export function applyBltiInjuryAdjustment(
  healthyGrade: number,
  multiplier: number
) {
  if (
    !Number.isFinite(healthyGrade) ||
    healthyGrade < 0 ||
    healthyGrade > 99.9 ||
    !Number.isFinite(multiplier) ||
    multiplier < 0 ||
    multiplier > 1
  ) {
    throw new Error(
      "Invalid injury valuation input."
    );
  }

  return Math.round(
    healthyGrade * multiplier * 10
  ) / 10;
}

export type InjuryValuationInput = {
  baseValue: number;
  availability: BltiInjuryAvailability;
  retrievedAt: string;
  sourceAgreementVerified: boolean;
  expectedGamesMissed?: number | null;
  remainingFantasyGames: number;
};

export function evaluateInjuryValuation(
  input: InjuryValuationInput,
  now = Date.now()
) {
  if (
    !Number.isFinite(input.baseValue) ||
    input.baseValue < 0 ||
    input.baseValue > 100
  ) {
    throw new Error("Invalid BLTI base valuation.");
  }

  const age =
    now - Date.parse(input.retrievedAt);

  const fresh =
    Number.isFinite(age) &&
    age >= 0 &&
    age <= 48 * 60 * 60 * 1000;

  const games = input.remainingFantasyGames;
  const missed = input.expectedGamesMissed;

  const verified =
    fresh &&
    input.sourceAgreementVerified &&
    Number.isInteger(games) &&
    games > 0 &&
    typeof missed === "number" &&
    Number.isFinite(missed) &&
    missed >= 0 &&
    missed <= games &&
    input.availability !== "unknown";

  const adjustmentEligible =
    verified &&
    [
      "out",
      "doubtful",
      "injured-reserve",
      "unavailable",
    ].includes(input.availability);

  const availabilityFactor =
    adjustmentEligible &&
    typeof missed === "number"
      ? (games - missed) / games
      : 1;

  const adjustedValue =
    Math.round(
      input.baseValue *
      availabilityFactor *
      10
    ) / 10;

  return {
    baseValue: input.baseValue,
    adjustedValue,
    availability: input.availability,
    availabilityFactor,
    adjustment: Math.round(
      (adjustedValue - input.baseValue) * 10
    ) / 10,
    fresh,
    adjustmentEligible,
    officialRulingsEnabled: false,
  };
}

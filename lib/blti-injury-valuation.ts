import type {
  BltiInjuryAvailability,
} from "./blti-player-injury-evidence";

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

  const age = now - Date.parse(input.retrievedAt);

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
    adjustmentEligible && typeof missed === "number"
      ? (games - missed) / games
      : 1;

  const adjustedValue =
    Math.round(
      input.baseValue * availabilityFactor * 10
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

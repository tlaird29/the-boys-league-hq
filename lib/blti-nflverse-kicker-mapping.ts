
import type {
  BltiKickerStats,
} from "./blti-special-teams-scoring";

export function mapBltiNflverseKickerStats(
  statistics: Record<string, number>
): BltiKickerStats {
  function read(key: string) {
    const value = statistics[key];

    if (
      typeof value !== "number" ||
      !Number.isFinite(value) ||
      !Number.isInteger(value) ||
      value < 0
    ) {
      throw new Error(
        `Missing or invalid kicker statistic: ${key}`
      );
    }

    return value;
  }

  const made = read("fg_made");

  const yards = read("fg_made_distance");

  const result: BltiKickerStats = {
    extraPointsMade: read("pat_made"),

    extraPointsMissed:
      read("pat_missed") +
      read("pat_blocked"),

    fieldGoalsTotalYards: yards,

    fieldGoalsMade0to19:
      read("fg_made_0_19"),

    fieldGoalsMade20to29:
      read("fg_made_20_29"),

    fieldGoalsMade30to39:
      read("fg_made_30_39"),

    fieldGoalsMade40to49:
      read("fg_made_40_49"),

    fieldGoalsMade50Plus:
      read("fg_made_50_59") +
      read("fg_made_60_"),

    fieldGoalsMissed0to19:
      read("fg_missed_0_19"),

    fieldGoalsMissed20to29:
      read("fg_missed_20_29"),

    fieldGoalsMissed30to39:
      read("fg_missed_30_39"),

    fieldGoalsMissed40to49:
      read("fg_missed_40_49"),

    fieldGoalsMissed50Plus:
      read("fg_missed_50_59") +
      read("fg_missed_60_"),
  };

  const distanceCategoryTotal =
    result.fieldGoalsMade0to19 +
    result.fieldGoalsMade20to29 +
    result.fieldGoalsMade30to39 +
    result.fieldGoalsMade40to49 +
    result.fieldGoalsMade50Plus;

  if (distanceCategoryTotal !== made) {
    throw new Error(
      "Field goal category totals do not reconcile."
    );
  }

  if (
    (made === 0 && yards !== 0) ||
    (made > 0 && yards === 0)
  ) {
    throw new Error(
      "Field goal yardage does not reconcile."
    );
  }

  const attemptedPATs =
    read("pat_att");

  if (
    result.extraPointsMade +
      result.extraPointsMissed !==
    attemptedPATs
  ) {
    throw new Error(
      "Extra point attempts do not reconcile."
    );
  }

  return result;
}

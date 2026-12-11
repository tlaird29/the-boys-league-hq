import {
  calculateSeasonAwardStatistics,
} from "./season-award-statistics";

import type {
  SeasonAwardsInput,
} from "./season-awards";

export function reconcileSeasonAwards(
  input: SeasonAwardsInput
) {
  const statistics =
    calculateSeasonAwardStatistics(input);

  const issues: string[] = [
    ...statistics.issues,
  ];

  function result() {
    return {
      season: input.season,
      verified:
        statistics.verified &&
        issues.length === 0,
      issues,
      statistics,
      readyForPublication: false,
      automaticPublicationEnabled: false,
    };
  }

  if (!statistics.verified) {
    return result();
  }

  const managers = statistics.managers;

  const weekly = statistics.weekly;

  const ids = new Set(
    managers.map(manager => manager.managerId)
  );

  if (ids.size !== managers.length) {
    issues.push(
      "Duplicate manager statistics."
    );
  }

  const seenWeeks = new Set<number>();

  for (const week of weekly) {
    if (seenWeeks.has(week.week)) {
      issues.push(
        `Duplicate week ${week.week}.`
      );
    }

    seenWeeks.add(week.week);

    if (
      week.highestScore < week.lowestScore ||
      !Number.isFinite(week.highestScore) ||
      !Number.isFinite(week.lowestScore)
    ) {
      issues.push(
        `Invalid week ${week.week} scores.`
      );
    }

    for (const recipients of [
      week.goatManagerIds,
      week.bumManagerIds,
    ]) {
      if (
        recipients.length === 0 ||
        new Set(recipients).size !==
          recipients.length ||
        recipients.some(id => !ids.has(id))
      ) {
        issues.push(
          `Invalid week ${week.week} recipients.`
        );
      }
    }
  }

  for (const manager of managers) {
    const count = (
      type: "goat" | "bum",
      playoffs: boolean
    ) =>
      weekly.filter(week =>
        week.isPlayoffs === playoffs &&
        (
          type === "goat"
            ? week.goatManagerIds
            : week.bumManagerIds
        ).includes(manager.managerId)
      ).length;

    if (
      count("goat", false) !==
        manager.regularSeasonGoatAwards ||
      count("bum", false) !==
        manager.regularSeasonBumAwards ||
      count("goat", true) !==
        manager.playoffGoatAwards ||
      count("bum", true) !==
        manager.playoffBumAwards
    ) {
      issues.push(
        `${manager.managerId}: weekly trophy totals mismatch.`
      );
    }

    if (
      manager.weeklyGoatAwards !==
        manager.regularSeasonGoatAwards +
        manager.playoffGoatAwards ||
      manager.weeklyBumAwards !==
        manager.regularSeasonBumAwards +
        manager.playoffBumAwards
    ) {
      issues.push(
        `${manager.managerId}: combined trophy totals mismatch.`
      );
    }
  }

  for (const type of [
    "goat",
    "bum",
  ] as const) {
    const field =
      type === "goat"
        ? "regularSeasonGoatAwards"
        : "regularSeasonBumAwards";

    const maximum = Math.max(
      ...managers.map(manager => manager[field])
    );

    const expected = managers
      .filter(manager =>
        manager[field] === maximum
      )
      .map(manager => manager.managerId)
      .sort();

    const award = statistics.awards.find(
      item => item.id === `${type}-of-year`
    );

    const actual =
      award?.recipients
        .map(recipient => recipient.managerId)
        .sort() ?? [];

    if (
      award?.status !== "calculated" ||
      JSON.stringify(actual) !==
        JSON.stringify(expected) ||
      award.recipients.some(
        recipient => recipient.value !== maximum
      )
    ) {
      issues.push(
        `${type.toUpperCase()} of the Year does not reconcile.`
      );
    }
  }

  const champion =
    statistics.awards.find(
      award => award.id === "champion"
    );

  const firstPlace =
    managers.filter(
      manager => manager.finalRank === 1
    );

  if (
    firstPlace.length !== 1 ||
    champion?.recipients.length !== 1 ||
    champion.recipients[0].managerId !==
      firstPlace[0].managerId
  ) {
    issues.push(
      "Championship award does not reconcile."
    );
  }

  return result();
}
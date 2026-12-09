
import {
  getExpectedTrophySeasons,
} from "./manager-trophy-source-provider";

import {
  refreshManagerTrophyArchive,
  type ManagerTrophyArchive,
} from "./manager-trophy-refresh";

export function verifyHistoricalArchiveCoverage(
  archive: ManagerTrophyArchive,
  lastCompletedSeason: number
) {

  const expectedSeasons =
    getExpectedTrophySeasons(
      lastCompletedSeason
    );

  const issues: string[] = [];

  if (!expectedSeasons.length) {

    return {
      complete: false,
      expectedSeasons,
      issues: ["Invalid historical season range."],
    };
  }

  try {

    const verified =
      refreshManagerTrophyArchive(
        archive,
        {},
        true
      );

    if (verified.status !== "unchanged") {

      return {
        complete: false,
        expectedSeasons,
        issues: ["Invalid archive revisions."],
      };
    }

    const categories = [
      {
        name: "Weekly awards",
        entries: verified.archive.weekly,
      },
      {
        name: "Annual awards",
        entries: verified.archive.annual,
      },
      {
        name: "Manager superlatives",
        entries: verified.archive.superlatives,
      },
    ];

    for (const category of categories) {

      const seasons =
        category.entries.map(
          entry => entry.edition.season
        );

      for (const season of expectedSeasons) {

        const count =
          seasons.filter(
            value => value === season
          ).length;

        if (count !== 1) {

          issues.push(
            `${category.name}: incomplete coverage for ${season}.`
          );
        }
      }

      for (const season of seasons) {

        if (
          !expectedSeasons.includes(season)
        ) {

          issues.push(
            `${category.name}: unexpected season ${season}.`
          );
        }
      }
    }

  } catch {

    issues.push(
      "Historical archive verification failed."
    );
  }

  return {

    complete: issues.length === 0,

    expectedSeasons,

    issues: [...new Set(issues)],
  };
}

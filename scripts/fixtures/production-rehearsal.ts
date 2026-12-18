import {
  createFictionalSeason,
  createDocumentaryTestInput,
} from "../../lib/documentary-test-data";

import {
  buildSeasonProgression,
} from "../../lib/season-progression";

import type {
  CompletedSeason,
} from "../../lib/championship-history";

import type {
  NewsletterActivation,
  NewsletterWeekEvidence,
} from "../../lib/newsletter-forward-only";

import type {
  SeasonRolloverInput,
} from "../../lib/automatic-season-rollover";

export const REHEARSAL_YEAR = 2020;
export const REHEARSAL_FIRST_NEWSLETTER = 3;
export const REHEARSAL_FINAL_WEEK = 17;

export function createProductionRehearsal() {
  const season = createFictionalSeason(
    REHEARSAL_YEAR,
    "dominant"
  );

  const progression =
    buildSeasonProgression(season);

  if (
    !progression.verified ||
    progression.snapshots.length !== 14
  ) {
    throw new Error(
      "Fictional season progression is incomplete."
    );
  }

  const championship = season.games.find(
    game =>
      game.week === REHEARSAL_FINAL_WEEK &&
      game.isPlayoffs
  );

  if (!championship?.winnerManagerId) {
    throw new Error(
      "Fictional championship is missing."
    );
  }

  const champion =
    championship.winnerManagerId;

  const runnerUp =
    championship.a.managerId === champion
      ? championship.b.managerId
      : championship.a.managerId;

  const regularStandings =
    progression.snapshots[13];

  // Simulate final standings from the fictional
  // championship and remaining placements.
  const finalOrder = [
    champion,
    runnerUp,
    ...regularStandings
      .map(row => row.managerId)
      .filter(
        id => id !== champion && id !== runnerUp
      ),
  ];

  const finalSeason: CompletedSeason = {
    season: REHEARSAL_YEAR,
    finished: true,
    standingsVerified: true,

    standings: finalOrder.map(
      (managerId, index) => ({
        managerId,
        teamName: `Demo ${managerId}`,
        rank: index + 1,
      })
    ),
  };

  // Wednesday at 16:00 UTC corresponds
  // to the existing Boise delivery window.
  const firstWednesday =
    Date.parse("2020-09-16T16:00:00Z");

  const weekDuration =
    7 * 24 * 60 * 60 * 1000;

  const activation: NewsletterActivation = {
    year: REHEARSAL_YEAR,
    week: REHEARSAL_FIRST_NEWSLETTER,

    activatedAt: new Date(
      firstWednesday +
        (REHEARSAL_FIRST_NEWSLETTER - 1) *
          weekDuration
    ).toISOString(),
  };

  const weeklyEditions = Array.from(
    { length: 14 },
    (_, index) => {
      const week = index + 1;

      const now = new Date(
        firstWednesday +
          index * weekDuration
      );

      const evidence: NewsletterWeekEvidence = {
        year: REHEARSAL_YEAR,
        week,

        scheduledEditionDate:
          now.toISOString().slice(0, 10),

        sourceVerified: true,
        scoringFinal: true,
        seasonActive: true,
      };

      return {
        week,
        now,
        evidence,
      };
    }
  );

  const rolloverTime =
    new Date("2021-08-15T16:00:00Z");

  const rollover: SeasonRolloverInput = {
    registeredSeasons: [
      {
        season: REHEARSAL_YEAR,
        leagueKey: "999001.l.999001",
        status: "active",
        archiveVerified: true,
      },
    ],

    discoveredSeasons: [
      {
        season: REHEARSAL_YEAR + 1,
        leagueKey: "999002.l.999002",
        leagueName: "Fictional Test League",
        gameCode: "nfl",
        teamCount: 10,

        commissionerVerified: true,
        continuityVerified: true,
        sourceAuthorized: true,
        finished: false,

        retrievedAt:
          rolloverTime.toISOString(),
      },
    ],

    // These flags exist only in the
    // fictional in-memory test.
    sourceAuthorized: true,
    retentionAuthorized: true,
    executionEnabled: true,

    now: rolloverTime.getTime(),
  };

  return {
    fictional: true as const,
    season,
    progression,
    finalSeason,
    champion,
    runnerUp,
    activation,
    weeklyEditions,
    documentaryInput: {
      ...createDocumentaryTestInput(),
      current: season,
    },
    rollover,
    rolloverTime,
  };
}
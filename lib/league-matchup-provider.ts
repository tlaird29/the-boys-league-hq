
import "server-only";

import {
  getLeagueDataSnapshot,
  getPublishableLeagueRecords,
  type LeagueHistoricalRecords,
} from "./league-data-provider";

import type {
  HistoricalGame,
} from "./lifetime-records";

export type LeagueMatchupSnapshot = {
  verified: boolean;

  publicationAuthorized: boolean;

  games: readonly HistoricalGame[];

  records: LeagueHistoricalRecords | null;

  message: string;
};

export async function getLeagueMatchupSnapshot():
  Promise<LeagueMatchupSnapshot> {
  const snapshot =
    await getLeagueDataSnapshot();

  const records =
    getPublishableLeagueRecords(
      snapshot
    );

  if (!records) {
    return {
      verified: false,

      publicationAuthorized: false,

      games: [],

      records: null,

      message:
        "Awaiting verified and authorized " +
        "historical league data.",
    };
  }

  // Calculated career records do not
  // replace individual official matchups.
  //
  // The historical pipeline must supply
  // its verified matchup collection
  // before rivalry calculations are enabled.

  return {
    verified: false,

    publicationAuthorized: false,

    games: [],

    records,

    message:
      "Career records are available, but " +
      "individual matchup integration " +
      "remains pending.",
  };
}

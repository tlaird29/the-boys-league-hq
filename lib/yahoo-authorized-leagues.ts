export const YAHOO_PRIVATE_ACCESS_POLICY = Object.freeze({
  version: "1.1.0",
  effectiveDate: "2026-12-01",
  personalRetrieval: true,
  commissionerOnly: true,
  historicalRetention: false,
  calculatedStatisticsRetention: false,
  leaguePublication: false,
  automaticImport: false,
  aiProcessing: false,
  newsletterDelivery: false,
  documentaryProduction: false,
  commercialUse: false,
  maximumRequestsPerPreview: 2,
  attributionRequired: true,
});

export type AuthorizedYahooLeague = {
  season: number;
  leagueKey: string;
  name: string;
  maximumWeek: number;
};

export const AUTHORIZED_YAHOO_LEAGUES:
  readonly Readonly<AuthorizedYahooLeague>[] =
  Object.freeze([
    Object.freeze({
      season: 2026,
      leagueKey: "470.l.90718",
      name: "THE BOYS",
      maximumWeek: 18,
    }),
    Object.freeze({
      season: 2025,
      leagueKey: "461.l.55902",
      name: "THE BOYS",
      maximumWeek: 18,
    }),
    Object.freeze({
      season: 2024,
      leagueKey: "449.l.406941",
      name: "THE BOYS",
      maximumWeek: 18,
    }),
    Object.freeze({
      season: 2023,
      leagueKey: "423.l.586149",
      name: "THE BOYS",
      maximumWeek: 18,
    }),
    Object.freeze({
      season: 2022,
      leagueKey: "414.l.401230",
      name: "THE BOYS",
      maximumWeek: 18,
    }),
    Object.freeze({
      season: 2021,
      leagueKey: "406.l.905998",
      name: "THE BOYS",
      maximumWeek: 18,
    }),
    Object.freeze({
      season: 2020,
      leagueKey: "399.l.1059764",
      name: "THE BOYS",
      maximumWeek: 17,
    }),
  ]);

export function getAuthorizedYahooLeague(
  leagueKey: string
) {
  return (
    AUTHORIZED_YAHOO_LEAGUES.find(
      league => league.leagueKey === leagueKey
    ) ?? null
  );
}

export function getAuthorizedYahooSeason(
  season: number
) {
  return (
    AUTHORIZED_YAHOO_LEAGUES.find(
      league => league.season === season
    ) ?? null
  );
}

export function assertPrivateYahooRetrieval(
  leagueKey: string,
  week: number,
  now = new Date()
) {
  if (
    !YAHOO_PRIVATE_ACCESS_POLICY.personalRetrieval
  ) {
    throw new Error(
      "Private Yahoo retrieval is disabled."
    );
  }

  if (
    !Number.isFinite(now.getTime()) ||
    now.getTime() <
      Date.parse("2026-12-01T08:00:00Z")
  ) {
    throw new Error(
      "Yahoo access agreement is not yet effective."
    );
  }

  const league =
    getAuthorizedYahooLeague(leagueKey);

  if (!league) {
    throw new Error(
      "This league is not authorized for retrieval."
    );
  }

  if (
    !Number.isInteger(week) ||
    week < 1 ||
    week > league.maximumWeek
  ) {
    throw new Error(
      "Invalid fantasy football week."
    );
  }

  return league;
}
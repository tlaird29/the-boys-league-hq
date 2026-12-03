import Link from "next/link";

import { commissioner } from "../../../lib/server-auth";

import {
  AUTHORIZED_YAHOO_LEAGUES,
} from "../../../lib/yahoo-authorized-leagues";

import {
  retrievePrivateYahooScoreboard,
} from "../../../lib/yahoo-private-scoreboard";

import type {
  YahooScoreboard,
} from "../../../lib/yahoo-scoreboard";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";
export const revalidate = 0;
export const fetchCache = "force-no-store";
export const maxDuration = 60;

type PageProps = {
  searchParams: Promise<{
    league?: string;
    week?: string;
  }>;
};

const inputStyle = {
  display: "block",
  width: "100%",
  padding: 12,
  marginTop: 8,
  borderRadius: 8,
  border: "1px solid #999",
  color: "#111",
  background: "#fff",
};

export default async function YahooMatchupsPage({
  searchParams,
}: PageProps) {
  const user = await commissioner();

  if (!user) {
    return (
      <main className="shell">
        <div className="kicker">
          THE BOYS • COMMISSIONER
        </div>

        <h1>SIGN IN REQUIRED</h1>

        <Link href="/login" className="button">
          COMMISSIONER SIGN IN
        </Link>
      </main>
    );
  }

  const params = await searchParams;

  const leagueKey =
    typeof params.league === "string"
      ? params.league
      : "";

  const week =
    typeof params.week === "string"
      ? Number(params.week)
      : 12;

  let scoreboard: YahooScoreboard | null = null;
  let errorMessage = "";

  if (leagueKey) {
    try {
      scoreboard =
        await retrievePrivateYahooScoreboard(
          leagueKey,
          week
        );
    } catch (error) {
      errorMessage =
        error instanceof Error
          ? error.message
          : "Yahoo retrieval failed.";
    }
  }

  const teams = scoreboard
    ? scoreboard.games.flatMap(
        game => [game.a, game.b]
      )
    : [];

  const rankedTeams = [...teams].sort(
    (a, b) => b.points - a.points
  );

  const completeAwardCoverage =
    Boolean(scoreboard?.scoringFinal) &&
    rankedTeams.length === 10 &&
    new Set(
      rankedTeams.map(team => team.key)
    ).size === 10;

  const highest = completeAwardCoverage
    ? rankedTeams[0].points
    : null;

  const lowest = completeAwardCoverage
    ? rankedTeams[rankedTeams.length - 1].points
    : null;

  const goats = rankedTeams.filter(
    team => highest !== null &&
      team.points === highest
  );

  const bums = rankedTeams.filter(
    team => lowest !== null &&
      team.points === lowest
  );

  const totalPoints = teams.reduce(
    (sum, team) => sum + team.points,
    0
  );

  const averagePoints = teams.length
    ? totalPoints / teams.length
    : null;

  return (
    <main className="shell">
      <div className="kicker">
        THE BOYS • LIVE YAHOO INTEGRATION
      </div>

      <h1>LIVE MATCHUP CENTER</h1>

      <p className="muted">
        Private commissioner access to real
        THE BOYS fantasy football results.
      </p>

      <section
        className="card"
        style={{
          marginTop: 24,
          borderLeft: "5px solid #16834b",
        }}
      >
        <h2>PRIVATE LIVE RETRIEVAL</h2>

        <p>
          Read-only Yahoo access is enabled
          for verified THE BOYS league keys.
        </p>

        <p className="muted">
          Matchup data and calculated statistics
          are not permanently retained or
          published to league members.
        </p>
      </section>

      <section
        className="card"
        style={{ marginTop: 20 }}
      >
        <h2>SELECT SEASON AND WEEK</h2>

        <form
          method="GET"
          action="/commissioner/yahoo-matchups"
          style={{
            display: "grid",
            gap: 16,
          }}
        >
          <label>
            <strong>Fantasy Season</strong>

            <select
              name="league"
              defaultValue={
                leagueKey ||
                AUTHORIZED_YAHOO_LEAGUES[0].leagueKey
              }
              style={inputStyle}
              required
            >
              {AUTHORIZED_YAHOO_LEAGUES.map(
                league => (
                  <option
                    key={league.leagueKey}
                    value={league.leagueKey}
                  >
                    {league.season} — {league.name}
                  </option>
                )
              )}
            </select>
          </label>

          <label>
            <strong>Fantasy Week</strong>

            <select
              name="week"
              defaultValue={String(week)}
              style={inputStyle}
              required
            >
              {Array.from(
                { length: 18 },
                (_, index) => index + 1
              ).map(number => (
                <option
                  key={number}
                  value={number}
                >
                  Week {number}
                </option>
              ))}
            </select>
          </label>

          <button
            type="submit"
            className="button"
          >
            RETRIEVE YAHOO MATCHUPS
          </button>
        </form>

        <p
          className="muted"
          style={{ marginTop: 16 }}
        >
          Only verified THE BOYS seasons
          appear in this selector.
        </p>
      </section>

      {errorMessage && (
        <section
          className="card"
          style={{
            marginTop: 20,
            borderLeft: "5px solid #dc2626",
          }}
        >
          <h2>DATA NOT AVAILABLE</h2>

          <p>{errorMessage}</p>

          <p className="muted">
            No official records were saved.
          </p>
        </section>
      )}

      {scoreboard && (
        <>
          <section
            className="card"
            style={{ marginTop: 20 }}
          >
            <div className="label">
              LIVE DATA • COMMISSIONER ONLY
            </div>

            <h2>
              {scoreboard.season} — WEEK{" "}
              {scoreboard.week}
            </h2>

            <p>
              League: {scoreboard.leagueName}
            </p>

            <p>
              Matchups retrieved:{" "}
              {scoreboard.games.length}
            </p>

            <p>
              Team appearances: {teams.length}
            </p>

            <p>
              Scoring status:{" "}
              <strong>
                {scoreboard.scoringFinal
                  ? "REPORTED COMPLETE"
                  : "NOT VERIFIED"}
              </strong>
            </p>

            <p className="muted">
              Retrieved:{" "}
              {new Date(
                scoreboard.retrievedAt
              ).toLocaleString(
                "en-US",
                {
                  timeZone: "America/Boise",
                }
              )}{" "}
              Mountain Time
            </p>

            {scoreboard.warnings.map(
              warning => (
                <p key={warning}>
                  ⚠️ {warning}
                </p>
              )
            )}
          </section>

          {completeAwardCoverage && (
            <div
              className="grid"
              style={{ marginTop: 20 }}
            >
              <section className="card span6">
                <div className="label">
                  LIVE CALCULATION
                </div>

                <h2>🐐 GOAT OF THE WEEK</h2>

                {goats.map(team => (
                  <div key={team.key}>
                    <h3>{team.name}</h3>

                    <strong>
                      {team.points.toFixed(2)} PTS
                    </strong>
                  </div>
                ))}
              </section>

              <section className="card span6">
                <div className="label">
                  LIVE CALCULATION
                </div>

                <h2>🗑️ BUM OF THE WEEK</h2>

                {bums.map(team => (
                  <div key={team.key}>
                    <h3>{team.name}</h3>

                    <strong>
                      {team.points.toFixed(2)} PTS
                    </strong>
                  </div>
                ))}
              </section>
            </div>
          )}

          <section
            className="card"
            style={{ marginTop: 20 }}
          >
            <h2>WEEKLY SCORING SUMMARY</h2>

            <p>
              Retrieved team points:{" "}
              <strong>
                {totalPoints.toFixed(2)}
              </strong>
            </p>

            <p>
              Average retrieved team score:{" "}
              <strong>
                {averagePoints === null
                  ? "Unavailable"
                  : averagePoints.toFixed(2)}
              </strong>
            </p>

            <p className="muted">
              These calculations reflect only
              the matchups returned by Yahoo.
            </p>
          </section>

          <div
            className="grid"
            style={{ marginTop: 20 }}
          >
            {scoreboard.games.map(game => (
              <section
                className="card span6"
                key={
                  `${game.a.key}-${game.b.key}`
                }
              >
                <div className="label">
                  WEEK {game.week}
                  {game.isPlayoffs
                    ? " • PLAYOFFS"
                    : ""}
                </div>

                {[game.a, game.b].map(team => (
                  <div
                    key={team.key}
                    style={{
                      display: "flex",
                      justifyContent: "space-between",
                      gap: 16,
                      padding: "16px 0",
                      borderBottom:
                        "1px solid rgba(128,128,128,0.3)",
                    }}
                  >
                    <strong>{team.name}</strong>

                    <strong>
                      {team.points.toFixed(2)}
                    </strong>
                  </div>
                ))}

                <p
                  className="muted"
                  style={{ marginTop: 16 }}
                >
                  {scoreboard.scoringFinal
                    ? "Higher scoring team: "
                    : "Current leader: "}

                  {game.a.points === game.b.points
                    ? "Tied"
                    : game.a.points > game.b.points
                      ? game.a.name
                      : game.b.name}
                </p>

                <p className="muted">
                  Margin:{" "}
                  {Math.abs(
                    game.a.points -
                    game.b.points
                  ).toFixed(2)}
                </p>
              </section>
            ))}
          </div>

          <section
            className="card"
            style={{ marginTop: 20 }}
          >
            <h2>WEEKLY TEAM RANKINGS</h2>

            {rankedTeams.map((team, index) => (
              <div
                key={`${team.key}-${index}`}
                style={{
                  display: "flex",
                  justifyContent: "space-between",
                  gap: 16,
                  padding: "12px 0",
                  borderBottom:
                    "1px solid rgba(128,128,128,0.3)",
                }}
              >
                <span>
                  {rankedTeams.findIndex(
                    entry =>
                      entry.points === team.points
                  ) + 1}. {team.name}
                </span>

                <strong>
                  {team.points.toFixed(2)}
                </strong>
              </div>
            ))}
          </section>
        </>
      )}

      <section
        className="card"
        style={{ marginTop: 20 }}
      >
        <h2>DATA PROTECTION</h2>

        <p className="muted">
          Permanent historical storage,
          calculated statistics retention,
          automatic imports, AI processing,
          newsletter delivery and league-wide
          publication remain disabled.
        </p>

        <p className="muted">
          All live calculations are temporary
          and intended for private commissioner
          analysis.
        </p>
      </section>

      <div
        style={{
          display: "flex",
          flexWrap: "wrap",
          gap: 12,
          marginTop: 24,
        }}
      >
        <Link
          href="/commissioner"
          className="button"
        >
          BACK TO COMMISSIONER HQ
        </Link>

        <Link
          href="/commissioner/yahoo-status"
          className="button"
          prefetch={false}
        >
          CONNECTION CHECK
        </Link>

        <Link
          href="/commissioner/yahoo-leagues"
          className="button"
          prefetch={false}
        >
          LEAGUE DISCOVERY
        </Link>
      </div>

      <footer
        style={{
          marginTop: 32,
          padding: "16px 0",
        }}
      >
        <a
          href="https://fantasy.yahoo.com/"
          target="_blank"
          rel="noopener noreferrer"
        >
          Fantasy data provided by Yahoo Fantasy
        </a>
      </footer>
    </main>
  );
}
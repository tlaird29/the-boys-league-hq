import Link from "next/link";

import { commissioner } from "../../../lib/server-auth";

import {
  AUTHORIZED_YAHOO_LEAGUES,
} from "../../../lib/yahoo-authorized-leagues";

import {
  retrieveLiveSeasonStatistics,
} from "../../../lib/yahoo-live-season";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";
export const revalidate = 0;
export const fetchCache = "force-no-store";
export const maxDuration = 60;

type PageProps = {
  searchParams: Promise<{
    league?: string;
    start?: string;
    end?: string;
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

const tableStyle = {
  width: "100%",
  borderCollapse: "collapse" as const,
  whiteSpace: "nowrap" as const,
};

const cellStyle = {
  padding: "12px",
  textAlign: "left" as const,
  borderBottom:
    "1px solid rgba(128,128,128,0.3)",
};

export default async function YahooStatisticsPage({
  searchParams,
}: PageProps) {
  const user = await commissioner();

  if (!user) {
    return (
      <main className="shell">
        <h1>SIGN IN REQUIRED</h1>

        <Link
          href="/login"
          className="button"
        >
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

  const startWeek =
    typeof params.start === "string"
      ? Number(params.start)
      : 1;

  const endWeek =
    typeof params.end === "string"
      ? Number(params.end)
      : 3;

  let result: Awaited<
    ReturnType<
      typeof retrieveLiveSeasonStatistics
    >
  > | null = null;

  let errorMessage = "";

  if (leagueKey) {
    try {
      result =
        await retrieveLiveSeasonStatistics(
          leagueKey,
          startWeek,
          endWeek
        );
    } catch (error) {
      errorMessage =
        error instanceof Error
          ? error.message
          : "Live statistical retrieval failed.";
    }
  }

  const statistics = result?.statistics;

  return (
    <main className="shell">
      <div className="kicker">
        THE BOYS • COMMISSIONER ANALYTICS
      </div>

      <h1>LIVE SEASON STATISTICS</h1>

      <p className="muted">
        Calculate historical team records
        directly from authorized Yahoo
        matchup results.
      </p>

      <section
        className="card"
        style={{ marginTop: 24 }}
      >
        <div className="label">
          PRIVATE LIVE ANALYSIS
        </div>

        <h2>SELECT HISTORICAL COVERAGE</h2>

        <form
          method="GET"
          action="/commissioner/yahoo-statistics"
          style={{
            display: "grid",
            gap: 16,
          }}
        >
          <label>
            <strong>Season</strong>

            <select
              name="league"
              defaultValue={
                leagueKey ||
                AUTHORIZED_YAHOO_LEAGUES[0]
                  .leagueKey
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
                    {league.season} — THE BOYS
                  </option>
                )
              )}
            </select>
          </label>

          <div
            style={{
              display: "grid",
              gridTemplateColumns:
                "repeat(2, minmax(0, 1fr))",
              gap: 16,
            }}
          >
            <label>
              <strong>Starting Week</strong>

              <input
                name="start"
                type="number"
                min={1}
                max={18}
                step={1}
                defaultValue={startWeek}
                style={{
                  ...inputStyle,
                  boxSizing: "border-box",
                }}
                required
              />
            </label>

            <label>
              <strong>Ending Week</strong>

              <input
                name="end"
                type="number"
                min={1}
                max={18}
                step={1}
                defaultValue={endWeek}
                style={{
                  ...inputStyle,
                  boxSizing: "border-box",
                }}
                required
              />
            </label>
          </div>

          <p className="muted">
            Select up to three consecutive
            weeks. Only complete, verified
            ten-team scoring weeks enter
            the statistical calculations.
          </p>

          <button
            type="submit"
            className="button"
          >
            CALCULATE LIVE STATISTICS
          </button>
        </form>
      </section>

      {errorMessage && (
        <section
          className="card"
          style={{ marginTop: 20 }}
        >
          <h2>RETRIEVAL UNAVAILABLE</h2>

          <p>{errorMessage}</p>
        </section>
      )}

      {result && statistics && (
        <>
          <section
            className="card"
            style={{ marginTop: 20 }}
          >
            <div className="label">
              LIVE COVERAGE REPORT
            </div>

            <h2>
              {result.season} — WEEKS{" "}
              {startWeek}–{endWeek}
            </h2>

            <p>
              Coverage status:{" "}
              <strong>
                {result.coverageComplete
                  ? "REQUESTED WEEKS VERIFIED"
                  : "INCOMPLETE COVERAGE"}
              </strong>
            </p>

            <p>
              Weeks requested:{" "}
              {result.requestedWeeks.join(", ")}
            </p>

            <p>
              Weeks verified:{" "}
              {statistics.verifiedWeeks.join(", ")
                || "None"}
            </p>

            <p>
              Unverified weeks:{" "}
              {result.unverifiedWeeks.join(", ")
                || "None"}
            </p>

            <p>
              Matchups analyzed:{" "}
              {statistics.totalMatchups}
            </p>

            <p>
              Teams analyzed:{" "}
              {statistics.standings.length}
            </p>

            {[
              ...result.retrievalIssues,
              ...statistics.issues,
            ].map((issue, index) => (
              <p key={index}>
                ⚠️ {issue}
              </p>
            ))}

            <p className="muted">
              Results cover only the selected
              verified weeks. They are not
              official Yahoo standings or
              complete career records.
            </p>
          </section>

          {statistics.standings.length > 0 && (
            <>
              <section
                className="card"
                style={{ marginTop: 20 }}
              >
                <h2>CALCULATED TEAM RECORDS</h2>

                <div
                  style={{ overflowX: "auto" }}
                >
                  <table style={tableStyle}>
                    <thead>
                      <tr>
                        {[
                          "Team",
                          "GP",
                          "W",
                          "L",
                          "T",
                          "PF",
                          "PA",
                          "PPG",
                          "DIFF",
                        ].map(label => (
                          <th
                            key={label}
                            style={cellStyle}
                          >
                            {label}
                          </th>
                        ))}
                      </tr>
                    </thead>

                    <tbody>
                      {statistics.standings.map(
                        team => (
                          <tr key={team.key}>
                            <td style={cellStyle}>
                              <strong>
                                {team.name}
                              </strong>
                            </td>

                            {[
                              team.games,
                              team.wins,
                              team.losses,
                              team.ties,
                              team.pointsFor.toFixed(2),
                              team.pointsAgainst.toFixed(2),
                              team.pointsPerGame.toFixed(2),
                              team.pointDifferential.toFixed(2),
                            ].map((value, index) => (
                              <td
                                key={index}
                                style={cellStyle}
                              >
                                {value}
                              </td>
                            ))}
                          </tr>
                        )
                      )}
                    </tbody>
                  </table>
                </div>
              </section>

              <section
                className="card"
                style={{ marginTop: 20 }}
              >
                <h2>SCORING AND STREAK RECORDS</h2>

                <div
                  style={{ overflowX: "auto" }}
                >
                  <table style={tableStyle}>
                    <thead>
                      <tr>
                        {[
                          "Team",
                          "High",
                          "Low",
                          "Win Streak",
                          "Loss Streak",
                          "GOAT",
                          "BUM",
                        ].map(label => (
                          <th
                            key={label}
                            style={cellStyle}
                          >
                            {label}
                          </th>
                        ))}
                      </tr>
                    </thead>

                    <tbody>
                      {statistics.standings.map(
                        team => (
                          <tr key={team.key}>
                            <td style={cellStyle}>
                              <strong>
                                {team.name}
                              </strong>
                            </td>

                            {[
                              team.highestScore.toFixed(2),
                              team.lowestScore.toFixed(2),
                              team.longestWinningStreak,
                              team.longestLosingStreak,
                              team.goatAwards,
                              team.bumAwards,
                            ].map((value, index) => (
                              <td
                                key={index}
                                style={cellStyle}
                              >
                                {value}
                              </td>
                            ))}
                          </tr>
                        )
                      )}
                    </tbody>
                  </table>
                </div>
              </section>

              <section
                className="card"
                style={{ marginTop: 20 }}
              >
                <h2>WEEKLY TROPHY HISTORY</h2>

                {statistics.weeklyAwards.map(
                  award => (
                    <div
                      key={award.week}
                      style={{
                        padding: "16px 0",
                        borderBottom:
                          "1px solid rgba(128,128,128,0.3)",
                      }}
                    >
                      <div className="label">
                        WEEK {award.week}
                      </div>

                      <h3>🐐 GOAT OF THE WEEK</h3>

                      {award.goats.map(team => (
                        <p key={team.key}>
                          {team.name} —{" "}
                          {team.points.toFixed(2)}
                        </p>
                      ))}

                      <h3>🗑️ BUM OF THE WEEK</h3>

                      {award.bums.map(team => (
                        <p key={team.key}>
                          {team.name} —{" "}
                          {team.points.toFixed(2)}
                        </p>
                      ))}
                    </div>
                  )
                )}
              </section>

              <section
                className="card"
                style={{ marginTop: 20 }}
              >
                <h2>HEAD-TO-HEAD RESULTS</h2>

                {statistics.rivalries.map(
                  rivalry => (
                    <div
                      key={
                        `${rivalry.firstKey}-` +
                        rivalry.secondKey
                      }
                      style={{
                        padding: "12px 0",
                        borderBottom:
                          "1px solid rgba(128,128,128,0.3)",
                      }}
                    >
                      <strong>
                        {rivalry.firstName}
                        {" vs. "}
                        {rivalry.secondName}
                      </strong>

                      <p>
                        {rivalry.firstWins}
                        {" – "}
                        {rivalry.secondWins}
                        {" – "}
                        {rivalry.ties}
                        {" • "}
                        {rivalry.games} games
                      </p>
                    </div>
                  )
                )}
              </section>
            </>
          )}
        </>
      )}

      <section
        className="card"
        style={{ marginTop: 20 }}
      >
        <h2>DATA AND ACCURACY POLICY</h2>

        <p className="muted">
          All statistics are calculated
          temporarily for private commissioner
          analysis. Historical retention,
          AI processing and league-wide
          publication remain disabled.
        </p>

        <p className="muted">
          Manager identities, official playoff
          results and complete season coverage
          require additional verification.
          Streaks and awards apply only to
          the selected verified weeks.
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
          prefetch={false}
        >
          COMMISSIONER HQ
        </Link>

        <Link
          href="/commissioner/yahoo-matchups"
          className="button"
          prefetch={false}
        >
          LIVE MATCHUP CENTER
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
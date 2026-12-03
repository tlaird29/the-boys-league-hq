import Link from "next/link";

import {
  commissioner,
} from "../../../lib/server-auth";

import {
  AUTHORIZED_YAHOO_LEAGUES,
} from "../../../lib/yahoo-authorized-leagues";

import {
  retrievePrivateYahooLeagueSettings,
} from "../../../lib/yahoo-private-league-settings";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";
export const revalidate = 0;
export const fetchCache = "force-no-store";
export const maxDuration = 60;

type PageProps = {
  searchParams: Promise<{
    league?: string;
  }>;
};

const cardStyle = {
  marginTop: 20,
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
  boxSizing: "border-box" as const,
};

const cellStyle = {
  padding: 12,
  textAlign: "left" as const,
  borderBottom:
    "1px solid rgba(128,128,128,0.3)",
};

function display(
  value: string | number | boolean | null
) {
  if (value === null) {
    return "Unavailable";
  }

  if (typeof value === "boolean") {
    return value ? "Yes" : "No";
  }

  return String(value);
}

export default async function YahooSettingsPage({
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
          prefetch={false}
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

  let result: Awaited<
    ReturnType<
      typeof retrievePrivateYahooLeagueSettings
    >
  > | null = null;

  let errorMessage = "";

  if (leagueKey) {
    try {
      result =
        await retrievePrivateYahooLeagueSettings(
          leagueKey
        );
    } catch {
      errorMessage =
        "League settings could not be retrieved " +
        "or validated. Check your Yahoo connection " +
        "and wait before trying again.";
    }
  }

  return (
    <main className="shell">
      <div className="kicker">
        THE BOYS • COMMISSIONER ANALYTICS
      </div>

      <h1>YAHOO LEAGUE SETTINGS</h1>

      <p className="muted">
        Retrieve historical league
        configuration directly from Yahoo.
      </p>

      <section
        className="card"
        style={cardStyle}
      >
        <div className="label">
          PRIVATE LIVE VERIFICATION
        </div>

        <h2>SELECT SEASON</h2>

        <form
          method="GET"
          action="/commissioner/yahoo-settings"
          style={{
            display: "grid",
            gap: 16,
          }}
        >
          <label>
            <strong>Historical Season</strong>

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

          <p className="muted">
            Each retrieval uses no more
            than two Fantasy API requests.
            No historical data is saved.
          </p>

          <button
            type="submit"
            className="button"
          >
            VERIFY LEAGUE SETTINGS
          </button>
        </form>
      </section>

      {errorMessage && (
        <section
          className="card"
          style={cardStyle}
        >
          <h2>SETTINGS UNAVAILABLE</h2>

          <p>{errorMessage}</p>
        </section>
      )}

      {result && (
        <>
          <section
            className="card"
            style={cardStyle}
            data-testid="yahoo-settings-result"
          >
            <div className="label">
              LIVE SETTINGS REPORT
            </div>

            <h2>
              {result.season} — THE BOYS
            </h2>

            <p>
              League identity:{" "}
              <strong>VERIFIED</strong>
            </p>

            <p>
              Season boundaries:{" "}
              <strong>
                {result.boundariesVerified
                  ? "VALIDATED"
                  : "PARTIAL"}
              </strong>
            </p>

            <p>
              Fantasy API requests:{" "}
              <strong>
                {result.fantasyApiRequests}
              </strong>
            </p>

            <div
              style={{ overflowX: "auto" }}
            >
              <table
                style={{
                  width: "100%",
                  borderCollapse: "collapse",
                }}
              >
                <tbody>
                  {[
                    [
                      "Number of teams",
                      result.settings.numberOfTeams,
                    ],
                    [
                      "Starting week",
                      result.settings.startWeek,
                    ],
                    [
                      "Final regular-season week",
                      result.settings.regularSeasonEndWeek,
                    ],
                    [
                      "Playoff starting week",
                      result.settings.playoffStartWeek,
                    ],
                    [
                      "League ending week",
                      result.settings.endWeek,
                    ],
                    [
                      "Playoff teams",
                      result.settings.numberOfPlayoffTeams,
                    ],
                    [
                      "Yahoo current week",
                      result.settings.currentWeek,
                    ],
                    [
                      "League reported finished",
                      result.settings.leagueFinished,
                    ],
                    [
                      "Playoffs enabled",
                      result.settings.playoffsEnabled,
                    ],
                    [
                      "Scoring type",
                      result.settings.scoringType,
                    ],
                  ].map(([label, value]) => (
                    <tr key={String(label)}>
                      <th style={cellStyle}>
                        {label}
                      </th>

                      <td style={cellStyle}>
                        {display(value)}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>

            {result.issues.map(
              (issue, index) => (
                <p key={index}>
                  ⚠️ {issue}
                </p>
              )
            )}
          </section>

          <section
            className="card"
            style={cardStyle}
          >
            <h2>SCORING CONFIGURATION</h2>

            <p>
              Numeric scoring modifiers found:
              {" "}
              <strong>
                {result.scoring.modifierCount}
              </strong>
            </p>

            <p>
              Unique modifier identifiers:
              {" "}
              <strong>
                {result.scoring.uniqueScoringModifiers
                  ? "YES"
                  : "NO"}
              </strong>
            </p>

            {result.scoring.issues.map(
              (issue, index) => (
                <p key={index}>
                  ⚠️ {issue}
                </p>
              )
            )}

            <div
              style={{ overflowX: "auto" }}
            >
              <table
                style={{
                  width: "100%",
                  borderCollapse: "collapse",
                }}
              >
                <thead>
                  <tr>
                    <th style={cellStyle}>
                      Yahoo Stat ID
                    </th>

                    <th style={cellStyle}>
                      Point Modifier
                    </th>
                  </tr>
                </thead>

                <tbody>
                  {result.scoring.modifiers.map(
                    (modifier, index) => (
                      <tr
                        key={
                          `${modifier.statId}-${index}`
                        }
                      >
                        <td style={cellStyle}>
                          {modifier.statId}
                        </td>

                        <td style={cellStyle}>
                          {modifier.value}
                        </td>
                      </tr>
                    )
                  )}
                </tbody>
              </table>
            </div>

            <p className="muted">
              Scoring identifiers must be
              mapped to verified Yahoo stat
              definitions before individual
              scoring rules are confirmed.
            </p>
          </section>

          <section
            className="card"
            style={cardStyle}
          >
            <h2>SEASON ANALYSIS READINESS</h2>

            <p>
              League identity:
              {" "}
              <strong>VERIFIED</strong>
            </p>

            <p>
              Championship week:
              {" "}
              <strong>UNVERIFIED</strong>
            </p>

            <p>
              Completed scoring weeks:
              {" "}
              <strong>UNVERIFIED</strong>
            </p>

            <p>
              Championship and consolation
              brackets:
              {" "}
              <strong>UNVERIFIED</strong>
            </p>

            <p>
              Full-season live retrieval:
              {" "}
              <strong>DISABLED</strong>
            </p>

            <p>
              Historical data writes:
              {" "}
              <strong>
                {result.historicalDataWrites}
              </strong>
            </p>
          </section>
        </>
      )}

      <section
        className="card"
        style={cardStyle}
      >
        <h2>DATA ACCESS POLICY</h2>

        <p className="muted">
          League settings are retrieved
          temporarily for private commissioner
          use. Historical retention, automated
          imports, AI processing and league-wide
          publication remain disabled.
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
          href="/commissioner/yahoo-full-season"
          className="button"
          prefetch={false}
        >
          FULL-SEASON ANALYSIS
        </Link>

        <Link
          href="/commissioner/yahoo-statistics"
          className="button"
          prefetch={false}
        >
          LIVE STATISTICS
        </Link>

        <Link
          href="/commissioner"
          className="button"
          prefetch={false}
        >
          COMMISSIONER HQ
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
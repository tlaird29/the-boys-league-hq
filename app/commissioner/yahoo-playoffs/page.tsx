import Link from "next/link";

import {
  commissioner,
} from "../../../lib/server-auth";

import {
  AUTHORIZED_YAHOO_LEAGUES,
} from "../../../lib/yahoo-authorized-leagues";

import {
  verifyPrivateYahooPlayoffWeek,
} from "../../../lib/yahoo-private-playoff-verification";

export const dynamic = "force-dynamic";
export const revalidate = 0;

export const metadata = {
  title: "Playoff Verification | The Boys League HQ",
  robots: {
    index: false,
    follow: false,
  },
};

type PageProps = {
  searchParams: Promise<{
    league?: string;
    week?: string;
    verify?: string;
  }>;
};

const inputStyle = {
  display: "block",
  width: "100%",
  padding: "12px",
  marginTop: "8px",
  border: "1px solid #d1d5db",
  borderRadius: "8px",
  background: "#fff",
  color: "#111",
  boxSizing: "border-box" as const,
};

export default async function YahooPlayoffsPage({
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

  const defaultLeague =
    AUTHORIZED_YAHOO_LEAGUES.find(
      league => league.season === 2025
    ) ?? AUTHORIZED_YAHOO_LEAGUES[0];

  const leagueKey =
    typeof params.league === "string"
      ? params.league
      : defaultLeague.leagueKey;

  const week =
    typeof params.week === "string"
      ? Number(params.week)
      : 17;

  let result: Awaited<
    ReturnType<
      typeof verifyPrivateYahooPlayoffWeek
    >
  > | null = null;

  let errorMessage = "";

  if (params.verify === "1") {
    try {
      result =
        await verifyPrivateYahooPlayoffWeek(
          leagueKey,
          week
        );
    } catch {
      errorMessage =
        "The Yahoo playoff preview could not " +
        "be verified. Check the selected season " +
        "and week before trying again.";
    }
  }

  return (
    <main className="shell">
      <div className="kicker">
        THE BOYS • COMMISSIONER ANALYTICS
      </div>

      <h1>PLAYOFF SOURCE VERIFICATION</h1>

      <p className="muted">
        Inspect official Yahoo postseason
        matchup evidence without storing
        historical data or publishing
        championship results.
      </p>

      <section
        className="card"
        style={{ marginTop: 24 }}
      >
        <div className="label">
          PRIVATE YAHOO PREVIEW
        </div>

        <h2>SELECT A COMPLETED PLAYOFF WEEK</h2>

        <form
          method="GET"
          action="/commissioner/yahoo-playoffs"
          style={{
            display: "grid",
            gap: 16,
          }}
        >
          <input
            type="hidden"
            name="verify"
            value="1"
          />

          <label>
            <strong>Season</strong>

            <select
              name="league"
              defaultValue={leagueKey}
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

          <label>
            <strong>Scoring Week</strong>

            <input
              name="week"
              type="number"
              min={1}
              max={18}
              step={1}
              defaultValue={week}
              style={inputStyle}
              required
            />
          </label>

          <p className="muted">
            Select one completed postseason
            week. This preview uses no more
            than two Fantasy API requests.
          </p>

          <button
            type="submit"
            className="button"
          >
            VERIFY PLAYOFF SOURCE
          </button>
        </form>
      </section>

      {errorMessage && (
        <section
          className="card"
          style={{ marginTop: 20 }}
        >
          <h2>VERIFICATION UNAVAILABLE</h2>

          <p>{errorMessage}</p>
        </section>
      )}

      {result && (
        <>
          <section
            className="card"
            style={{ marginTop: 20 }}
          >
            <div className="label">
              LIVE SOURCE SAMPLE
            </div>

            <h2>
              {result.season} — WEEK {result.week}
            </h2>

            <p>
              League identity:{" "}
              <strong>
                {result.leagueIdentityVerified
                  ? "VERIFIED"
                  : "UNVERIFIED"}
              </strong>
            </p>

            <p>
              Scoring week:{" "}
              <strong>
                {result.weekVerified
                  ? "VERIFIED"
                  : "UNVERIFIED"}
              </strong>
            </p>

            <p>
              Sample extraction:{" "}
              <strong>
                {result.sampleExtractionVerified
                  ? "VERIFIED"
                  : "INCOMPLETE EVIDENCE"}
              </strong>
            </p>

            <p>
              Observed matchups:{" "}
              <strong>
                {result.observedMatchupCount}
              </strong>
            </p>

            <p>
              Extracted matchups:{" "}
              <strong>
                {result.extractedMatchupCount}
              </strong>
            </p>
          </section>

          <section
            className="card"
            style={{ marginTop: 20 }}
          >
            <h2>BRACKET CLASSIFICATION</h2>

            <p>
              Championship indicators:{" "}
              <strong>
                {result.championshipMatchupCount}
              </strong>
            </p>

            <p>
              Consolation indicators:{" "}
              <strong>
                {result.consolationMatchupCount}
              </strong>
            </p>

            <p>
              Unknown bracket classifications:{" "}
              <strong>
                {result.unknownBracketCount}
              </strong>
            </p>

            <p>
              Completed matchups:{" "}
              <strong>
                {result.completedMatchupCount}
              </strong>
            </p>

            <p>
              Official winner identifiers:{" "}
              <strong>
                {result.officialWinnerCount}
              </strong>
            </p>

            <p className="muted">
              These counts reflect the current
              extraction rules. They do not
              independently establish the
              complete championship bracket.
            </p>
          </section>

          <section
            className="card"
            style={{ marginTop: 20 }}
          >
            <h2>SOURCE EVIDENCE ISSUES</h2>

            {result.issues.length === 0 ? (
              <p>
                No extraction issues detected
                in this sample.
              </p>
            ) : (
              result.issues.map(
                (issue, index) => (
                  <p key={index}>
                    ⚠️ {issue}
                  </p>
                )
              )
            )}
          </section>

          <section
            className="card"
            style={{ marginTop: 20 }}
          >
            <h2>REQUEST BUDGET</h2>

            <p>
              Fantasy API requests:{" "}
              <strong>
                {result.fantasyApiRequests}
                {" / "}
                {result.requestBudget}
              </strong>
            </p>

            <p>
              Request budget respected:{" "}
              <strong>
                {result.requestBudgetRespected
                  ? "YES"
                  : "NO"}
              </strong>
            </p>

            <p>
              Historical data writes:{" "}
              <strong>
                {result.historicalDataWrites}
              </strong>
            </p>
          </section>

          <section
            className="card"
            style={{ marginTop: 20 }}
          >
            <h2>CHAMPIONSHIP READINESS</h2>

            <p>
              Complete source schema:{" "}
              <strong>UNVERIFIED</strong>
            </p>

            <p>
              Championship progression:{" "}
              <strong>UNVERIFIED</strong>
            </p>

            <p>
              Official champion:{" "}
              <strong>UNVERIFIED</strong>
            </p>

            <p>
              Full-season retrieval:{" "}
              <strong>DISABLED</strong>
            </p>

            <p>
              Championship publication:{" "}
              <strong>DISABLED</strong>
            </p>
          </section>
        </>
      )}

      <section
        className="card"
        style={{ marginTop: 20 }}
      >
        <h2>DATA ACCESS POLICY</h2>

        <p className="muted">
          Yahoo data is processed temporarily
          for private commissioner use.
          Historical retention, automated
          imports, AI processing and
          league-wide publication remain
          disabled.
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
          href="/commissioner/yahoo-settings"
          className="button"
          prefetch={false}
        >
          LEAGUE SETTINGS
        </Link>

        <Link
          href="/commissioner/yahoo-statistics"
          className="button"
          prefetch={false}
        >
          LIVE STATISTICS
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
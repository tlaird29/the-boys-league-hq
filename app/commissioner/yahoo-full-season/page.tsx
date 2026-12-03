import Link from "next/link";

import {
  commissioner,
} from "../../../lib/server-auth";

import {
  AUTHORIZED_YAHOO_LEAGUES,
  getAuthorizedYahooLeague,
} from "../../../lib/yahoo-authorized-leagues";

import {
  createSeasonCoveragePlan,
} from "../../../lib/yahoo-season-coverage";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";
export const revalidate = 0;
export const fetchCache = "force-no-store";

type PageProps = {
  searchParams: Promise<{
    league?: string;
    start?: string;
    regularEnd?: string;
    championship?: string;
    completed?: string;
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
  boxSizing: "border-box" as const,
};

const cardStyle = {
  marginTop: 20,
};

const tableStyle = {
  width: "100%",
  borderCollapse: "collapse" as const,
};

const cellStyle = {
  padding: 12,
  textAlign: "left" as const,
  borderBottom:
    "1px solid rgba(128,128,128,0.3)",
};

function readInteger(
  value: unknown
): number {
  if (
    typeof value !== "string" ||
    !/^\d+$/.test(value)
  ) {
    throw new Error(
      "Enter valid season week boundaries."
    );
  }

  const parsed = Number(value);

  if (!Number.isSafeInteger(parsed)) {
    throw new Error(
      "Invalid week number."
    );
  }

  return parsed;
}

export default async function YahooFullSeasonPage({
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

  let plan: ReturnType<
    typeof createSeasonCoveragePlan
  > | null = null;

  let errorMessage = "";

  if (leagueKey) {
    try {
      const league =
        getAuthorizedYahooLeague(leagueKey);

      if (!league) {
        throw new Error(
          "This league is not authorized."
        );
      }

      plan = createSeasonCoveragePlan({
        season: league.season,

        startWeek:
          readInteger(params.start),

        regularSeasonEndWeek:
          readInteger(params.regularEnd),

        championshipWeek:
          readInteger(params.championship),

        completedThroughWeek:
          readInteger(params.completed),
      });
    } catch (error) {
      errorMessage =
        error instanceof Error
          ? error.message
          : "Season planning failed.";
    }
  }

  return (
    <main className="shell">
      <div className="kicker">
        THE BOYS • COMMISSIONER ANALYTICS
      </div>

      <h1>FULL-SEASON ANALYSIS</h1>

      <p className="muted">
        Prepare complete season coverage
        for historical statistical analysis.
      </p>

      <section
        className="card"
        style={cardStyle}
      >
        <div className="label">
          PRIVATE • PLANNING MODE
        </div>

        <h2>SEASON COVERAGE PLANNER</h2>

        <p className="muted">
          Season boundaries must be checked
          against actual league settings.
          This planner does not retrieve
          Yahoo matchup information.
        </p>

        <form
          method="GET"
          action="/commissioner/yahoo-full-season"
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
                "repeat(auto-fit, minmax(180px, 1fr))",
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
                defaultValue={
                  params.start ?? "1"
                }
                style={inputStyle}
                required
              />
            </label>

            <label>
              <strong>
                Final Regular-Season Week
              </strong>

              <input
                name="regularEnd"
                type="number"
                min={1}
                max={17}
                step={1}
                defaultValue={
                  params.regularEnd ?? ""
                }
                placeholder="Verify league settings"
                style={inputStyle}
                required
              />
            </label>

            <label>
              <strong>Championship Week</strong>

              <input
                name="championship"
                type="number"
                min={2}
                max={18}
                step={1}
                defaultValue={
                  params.championship ?? ""
                }
                placeholder="Verify league settings"
                style={inputStyle}
                required
              />
            </label>

            <label>
              <strong>
                Completed Through Week
              </strong>

              <input
                name="completed"
                type="number"
                min={0}
                max={18}
                step={1}
                defaultValue={
                  params.completed ?? ""
                }
                placeholder="Last completed week"
                style={inputStyle}
                required
              />
            </label>
          </div>

          <button
            type="submit"
            className="button"
          >
            PREPARE SEASON COVERAGE
          </button>
        </form>
      </section>

      {errorMessage && (
        <section
          className="card"
          style={cardStyle}
        >
          <h2>INVALID SEASON COVERAGE</h2>

          <p>{errorMessage}</p>
        </section>
      )}

      {plan && (
        <>
          <section
            className="card"
            style={cardStyle}
            data-testid="season-coverage-summary"
          >
            <div className="label">
              PLANNED COVERAGE • NOT VERIFIED
            </div>

            <h2>
              {plan.season} SEASON ANALYSIS
            </h2>

            <p>
              Regular-season weeks:{" "}
              <strong>
                {plan.expectedRegularSeasonWeeks}
              </strong>
            </p>

            <p>
              Postseason weeks:{" "}
              <strong>
                {plan.expectedPlayoffWeeks}
              </strong>
            </p>

            <p>
              Planned completed weeks:{" "}
              <strong>
                {plan.eligibleWeekCount}
              </strong>
            </p>

            <p>
              Remaining weeks:{" "}
              <strong>
                {plan.remainingWeekCount}
              </strong>
            </p>

            <p>
              Season boundary status:{" "}
              <strong>
                {plan.seasonReportedComplete
                  ? "USER-REPORTED COMPLETE"
                  : "USER-REPORTED IN PROGRESS"}
              </strong>
            </p>

            <p className="muted">
              These boundaries were supplied
              manually and have not been
              verified against Yahoo.
            </p>
          </section>

          <section
            className="card"
            style={cardStyle}
          >
            <h2>RETRIEVAL BATCH PLAN</h2>

            <div style={{ overflowX: "auto" }}>
              <table style={tableStyle}>
                <thead>
                  <tr>
                    {[
                      "Batch",
                      "Phase",
                      "Weeks",
                      "Status",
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
                  {plan.batches.map(
                    (batch, index) => (
                      <tr key={index}>
                        <td style={cellStyle}>
                          {index + 1}
                        </td>

                        <td style={cellStyle}>
                          {batch.phase ===
                            "regular-season"
                            ? "Regular season"
                            : "Postseason"}
                        </td>

                        <td style={cellStyle}>
                          {batch.startWeek}
                          {" – "}
                          {batch.endWeek}
                        </td>

                        <td style={cellStyle}>
                          Planned
                        </td>
                      </tr>
                    )
                  )}
                </tbody>
              </table>
            </div>

            {plan.batches.length === 0 && (
              <p className="muted">
                No completed weeks were
                selected for planning.
              </p>
            )}

            <p className="muted">
              No retrieval batches have
              been executed.
            </p>
          </section>

          <section
            className="card"
            style={cardStyle}
          >
            <h2>API REQUEST BUDGET</h2>

            <p>
              Previous retrieval estimate:{" "}
              <strong>
                {plan.estimatedExistingApiRequests}
              </strong>
            </p>

            <p>
              Current three-week batch estimate:{" "}
              <strong>
                {plan.eligibleWeekCount +
                  plan.batches.length}
              </strong>
            </p>

            <p>
              Future single-session estimate:{" "}
              <strong>
                {plan.estimatedOptimizedApiRequests}
              </strong>
            </p>

            <p>
              Actual Yahoo requests:{" "}
              <strong>0</strong>
            </p>

            <p className="muted">
              Estimates exclude OAuth refreshes
              and additional league settings
              verification requests.
              Full-season retrieval is disabled.
            </p>
          </section>
        </>
      )}

      <section
        className="card"
        style={cardStyle}
      >
        <h2>STATISTICAL ENGINE</h2>

        <p>
          Regular-season calculations:
          {" "}
          <strong>TESTED</strong>
        </p>

        <p>
          Scoring reconciliation:
          {" "}
          <strong>TESTED</strong>
        </p>

        <p>
          Weekly trophy calculations:
          {" "}
          <strong>TESTED</strong>
        </p>

        <p>
          Historical season boundaries:
          {" "}
          <strong>UNVERIFIED</strong>
        </p>

        <p>
          Official playoff results:
          {" "}
          <strong>UNVERIFIED</strong>
        </p>

        <p>
          Full-season live retrieval:
          {" "}
          <strong>DISABLED</strong>
        </p>

        <p className="muted">
          Statistical engine tests use
          fictional fixtures. Actual season
          results are not displayed here.
        </p>
      </section>

      <section
        className="card"
        style={cardStyle}
      >
        <h2>DATA ACCESS POLICY</h2>

        <p>
          Commissioner-only access.
        </p>

        <p>
          Permanent historical storage,
          automatic retrieval, AI processing
          and league-wide publication remain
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
          Yahoo Fantasy
        </a>
      </footer>
    </main>
  );
}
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

function verificationLabel(
  verified: boolean
) {
  return verified
    ? "VERIFIED"
    : "UNVERIFIED";
}

function ruleStatus(
  definitionVerified: boolean,
  actualValue: number | null,
  expectedValue: number,
  verified: boolean
) {
  if (!definitionVerified || actualValue === null) {
    return "UNVERIFIED";
  }

  if (actualValue !== expectedValue) {
    return "DIFFERS FROM EXPECTED";
  }

  return verificationLabel(verified);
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
        Retrieve historical league configuration
        and verify scoring rules directly from Yahoo.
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
            Each retrieval uses no more than two
            Fantasy API requests. Scoring definitions
            are extracted from the existing response.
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

            <div style={{ overflowX: "auto" }}>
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
                      "Completion status",
                      result.settings.completionStatus,
                    ],
                    [
                      "Completed-through candidate",
                      result.settings.completedThroughCandidate,
                    ],
                    [
                      "Playoffs enabled",
                      result.settings.playoffsEnabled,
                    ],
                    [
                      "Scoring type",
                      result.settings.scoringType,
                    ],
                    [
                      "Postseason weeks",
                      result.settings.postseasonWeeks,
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

            <p className="muted">
              The completed-through candidate is
              provisional until individual scoring
              weeks are verified.
            </p>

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
            data-testid="yahoo-core-scoring"
          >
            <div className="label">
              LIVE SCORING VERIFICATION
            </div>

            <h2>CORE LEAGUE SCORING</h2>

            <div style={{ overflowX: "auto" }}>
              <table
                style={{
                  width: "100%",
                  borderCollapse: "collapse",
                }}
              >
                <thead>
                  <tr>
                    <th style={cellStyle}>
                      Scoring Rule
                    </th>
                    <th style={cellStyle}>
                      Expected
                    </th>
                    <th style={cellStyle}>
                      Yahoo Value
                    </th>
                    <th style={cellStyle}>
                      Verification
                    </th>
                  </tr>
                </thead>

                <tbody>
                  <tr>
                    <td style={cellStyle}>
                      Points per reception
                    </td>

                    <td style={cellStyle}>1</td>

                    <td style={cellStyle}>
                      {display(
                        result.scoringDefinitions
                          .receptions.actualValue
                      )}
                    </td>

                    <td style={cellStyle}>
                      <strong>
                        {ruleStatus(
                          result.scoringDefinitions
                            .receptions.definitionVerified,
                          result.scoringDefinitions
                            .receptions.actualValue,
                          1,
                          result.scoringDefinitions
                            .fullPprVerified
                        )}
                      </strong>
                    </td>
                  </tr>

                  <tr>
                    <td style={cellStyle}>
                      Passing touchdown points
                    </td>

                    <td style={cellStyle}>6</td>

                    <td style={cellStyle}>
                      {display(
                        result.scoringDefinitions
                          .passingTouchdowns.actualValue
                      )}
                    </td>

                    <td style={cellStyle}>
                      <strong>
                        {ruleStatus(
                          result.scoringDefinitions
                            .passingTouchdowns.definitionVerified,
                          result.scoringDefinitions
                            .passingTouchdowns.actualValue,
                          6,
                          result.scoringDefinitions
                            .sixPointPassingTouchdownsVerified
                        )}
                      </strong>
                    </td>
                  </tr>
                </tbody>
              </table>
            </div>

            <p>
              Expected core scoring:{" "}
              <strong>
                {verificationLabel(
                  result.scoringDefinitions
                    .expectedCoreScoringVerified
                )}
              </strong>
            </p>

            <p className="muted">
              Historical seasons may have different
              scoring rules. Differences are reported,
              not automatically corrected.
            </p>
          </section>

          <section
            className="card"
            style={cardStyle}
            data-testid="yahoo-scoring-definitions"
          >
            <h2>SCORING CONFIGURATION</h2>

            <p>
              Numeric scoring modifiers found:{" "}
              <strong>
                {result.scoring.modifierCount}
              </strong>
            </p>

            <p>
              Unique modifier identifiers:{" "}
              <strong>
                {result.scoring.uniqueScoringModifiers
                  ? "YES"
                  : "NO"}
              </strong>
            </p>

            <p>
              Stat definition containers:{" "}
              <strong>
                {result.scoringDefinitions
                  .definitionContainerCount}
              </strong>
            </p>

            <p>
              Source stat definitions found:{" "}
              <strong>
                {result.scoringDefinitions
                  .definitionCount}
              </strong>
            </p>

            <p>
              Mapped scoring modifiers:{" "}
              <strong>
                {result.scoringDefinitions.mappedCount}
                {" / "}
                {result.scoring.modifierCount}
              </strong>
            </p>

            <p>
              Unmapped scoring modifiers:{" "}
              <strong>
                {result.scoringDefinitions.unmappedCount}
              </strong>
            </p>

            <p>
              Invalid definition entries:{" "}
              <strong>
                {result.scoringDefinitions
                  .invalidDefinitionEntries}
              </strong>
            </p>

            <p>
              Complete scoring definition mapping:{" "}
              <strong>
                {verificationLabel(
                  result.scoringDefinitions
                    .allDefinitionsVerified
                )}
              </strong>
            </p>

            <p>
              Additional Fantasy API requests:{" "}
              <strong>
                {result.scoringDefinitions
                  .additionalFantasyApiRequests}
              </strong>
            </p>

            {!result.scoringDefinitions
              .sourceDefinitionsAvailable && (
              <p>
                ⚠️ Stat definitions were not available
                in the existing settings response.
                Numeric scoring modifiers remain
                visible but are not independently
                identified.
              </p>
            )}

            {[
              ...result.scoring.issues,
              ...result.scoringDefinitions.issues,
            ].map((issue, index) => (
              <p key={index}>
                ⚠️ {issue}
              </p>
            ))}

            <div style={{ overflowX: "auto" }}>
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
                      Scoring Rule
                    </th>

                    <th style={cellStyle}>
                      Point Modifier
                    </th>

                    <th style={cellStyle}>
                      Definition
                    </th>
                  </tr>
                </thead>

                <tbody>
                  {result.scoringDefinitions.rows.map(
                    (row, index) => (
                      <tr
                        key={`${row.statId}-${index}`}
                      >
                        <td style={cellStyle}>
                          {row.statId}
                        </td>

                        <td style={cellStyle}>
                          {row.name ?? "Unmapped"}
                        </td>

                        <td style={cellStyle}>
                          {row.value}
                        </td>

                        <td style={cellStyle}>
                          {row.verified
                            ? "Mapped"
                            : "Unverified"}
                        </td>
                      </tr>
                    )
                  )}
                </tbody>
              </table>
            </div>

            <p className="muted">
              Scoring definitions are matched by
              source-provided stat identifiers.
              No guessed stat mappings are used.
            </p>
          </section>

          <section
            className="card"
            style={cardStyle}
          >
            <h2>PLAYOFF CONFIGURATION</h2>

            <p>
              Eight-team championship format:{" "}
              <strong>
                {result.playoffConfiguration
                  .eightTeamBracketCompatible
                  ? "COMPATIBLE"
                  : "UNVERIFIED"}
              </strong>
            </p>

            <p>
              Expected championship matchup counts:{" "}
              <strong>
                {result.playoffConfiguration
                  .expectedChampionshipRoundCounts
                  .join(" / ") || "Unavailable"}
              </strong>
            </p>

            <p>
              Championship week candidate:{" "}
              <strong>
                {display(
                  result.settings
                    .championshipWeekCandidate
                )}
              </strong>
            </p>

            <p className="muted">
              The configured playoff format does
              not establish the actual championship
              bracket or winner.
            </p>
          </section>

          <section
            className="card"
            style={cardStyle}
          >
            <h2>SEASON ANALYSIS READINESS</h2>

            <p>
              League identity:{" "}
              <strong>VERIFIED</strong>
            </p>

            <p>
              Scoring definitions:{" "}
              <strong>
                {verificationLabel(
                  result.scoringDefinitions
                    .allDefinitionsVerified
                )}
              </strong>
            </p>

            <p>
              Championship week:{" "}
              <strong>UNVERIFIED</strong>
            </p>

            <p>
              Completed scoring weeks:{" "}
              <strong>UNVERIFIED</strong>
            </p>

            <p>
              Championship and consolation brackets:{" "}
              <strong>UNVERIFIED</strong>
            </p>

            <p>
              Full-season live retrieval:{" "}
              <strong>DISABLED</strong>
            </p>

            <p>
              Historical data writes:{" "}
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
          League settings are retrieved temporarily
          for private commissioner use. Historical
          retention, automated imports, AI processing
          and league-wide publication remain disabled.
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
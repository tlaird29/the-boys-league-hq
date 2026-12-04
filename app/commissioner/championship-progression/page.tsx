import Link from "next/link";

import {
  commissioner,
} from "../../../lib/server-auth";

import {
  runChampionshipProgressionDemo,
  fictionalTeamName,
  type ProgressionDemoScenario,
} from "../../../lib/yahoo-championship-progression-demo";

export const dynamic = "force-dynamic";
export const revalidate = 0;

export const metadata = {
  title:
    "Championship Progression | The Boys League HQ",

  robots: {
    index: false,
    follow: false,
  },
};

type PageProps = {
  searchParams: Promise<{
    scenario?: string;
  }>;
};

const SCENARIOS: {
  value: ProgressionDemoScenario;
  label: string;
}[] = [
  {
    value: "valid",
    label: "Valid championship progression",
  },
  {
    value: "missing-winner",
    label: "Missing official winner",
  },
  {
    value: "invalid-advancement",
    label: "Invalid team advancement",
  },
  {
    value: "unfinished-final",
    label: "Unfinished championship",
  },
];

const cardStyle = {
  marginTop: 20,
  padding: 20,
};

export default async function
ChampionshipProgressionPage({
  searchParams,
}: PageProps) {
  const user = await commissioner();

  if (!user) {
    return (
      <main className="shell">
        <h1>COMMISSIONER SIGN IN REQUIRED</h1>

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

  const scenario =
    SCENARIOS.find(
      item =>
        item.value === params.scenario
    )?.value ?? "valid";

  const result =
    runChampionshipProgressionDemo(
      scenario
    );

  return (
    <main className="shell progression-hq">
      <div className="kicker">
        THE BOYS • COMMISSIONER ANALYTICS
      </div>

      <h1>CHAMPIONSHIP PROGRESSION</h1>

      <p className="muted">
        Verify championship advancement,
        placement games and postseason
        evidence through the integrated
        calculation pipeline.
      </p>

      <section
        className="card"
        style={cardStyle}
      >
        <div className="label">
          PREPRODUCTION DEMONSTRATION
        </div>

        <h2>FICTIONAL DATA ONLY</h2>

        <p>
          All teams, scores and winners
          displayed on this page are
          fictional test fixtures.
        </p>

        <p className="muted">
          This dashboard does not retrieve
          Yahoo information, identify real
          historical champions or publish
          league records.
        </p>

        <form
          method="GET"
          action="/commissioner/championship-progression"
          className="progression-form"
        >
          <label>
            <strong>
              Verification scenario
            </strong>

            <select
              name="scenario"
              defaultValue={scenario}
            >
              {SCENARIOS.map(item => (
                <option
                  key={item.value}
                  value={item.value}
                >
                  {item.label}
                </option>
              ))}
            </select>
          </label>

          <button
            className="button"
            type="submit"
          >
            RUN FICTIONAL VERIFICATION
          </button>
        </form>
      </section>

      <section
        className="card"
        style={cardStyle}
      >
        <h2>PIPELINE VERIFICATION</h2>

        <p>
          Source:{" "}
          <strong>FICTIONAL FIXTURE</strong>
        </p>

        <p>
          Postseason extraction:{" "}
          <strong>
            {result.extractionComplete
              ? "PASSED"
              : "INCOMPLETE"}
          </strong>
        </p>

        <p>
          Championship progression:{" "}
          <strong>
            {result.demonstrationPassed
              ? "RECONCILED"
              : "REJECTED"}
          </strong>
        </p>

        <div className="progression-metrics">
          <article>
            <span>Observed matchups</span>

            <strong>
              {result.observedMatchupCount}
            </strong>
          </article>

          <article>
            <span>Extracted matchups</span>

            <strong>
              {result.extractedMatchupCount}
            </strong>
          </article>

          <article>
            <span>Championship games</span>

            <strong>
              {result.championshipMatchupCount}
            </strong>
          </article>

          <article>
            <span>Placement games</span>

            <strong>
              {result.placementMatchupCount}
            </strong>
          </article>
        </div>
      </section>

      <section
        className="card"
        style={cardStyle}
      >
        <h2>WEEKLY EXTRACTION EVIDENCE</h2>

        <div className="progression-grid">
          {result.weeklyEvidence.map(
            week => (
              <article
                key={week.week}
                className="progression-panel"
              >
                <h3>WEEK {week.week}</h3>

                <p>
                  Extraction:{" "}
                  <strong>
                    {week.evidenceComplete
                      ? "PASSED"
                      : "INCOMPLETE"}
                  </strong>
                </p>

                <p>
                  Matchups:{" "}
                  <strong>
                    {week.extractedMatchupCount}
                    {" / "}
                    {week.observedMatchupCount}
                  </strong>
                </p>

                <p>
                  Playoff-marked games:{" "}
                  <strong>
                    {week.playoffMarkedMatchupCount}
                  </strong>
                </p>

                <p>
                  Explicit consolation:{" "}
                  <strong>
                    {week.explicitConsolationMatchupCount}
                  </strong>
                </p>
              </article>
            )
          )}
        </div>
      </section>

      {result.demonstrationPassed && (
        <>
          <section
            className="card"
            style={cardStyle}
          >
            <h2>CHAMPIONSHIP BRACKET</h2>

            <p className="muted">
              Fictional championship games
              identified by verified winner
              advancement within the test
              fixture.
            </p>

            <div className="progression-grid">
              {result.rounds.map(round => {
                const games =
                  result.classifiedMatchups
                    .filter(
                      game =>
                        game.week ===
                          round.week &&
                        game.progressionRole ===
                          "championship-advancement"
                    );

                return (
                  <article
                    key={round.week}
                    className="progression-panel"
                  >
                    <div className="label">
                      WEEK {round.week}
                    </div>

                    <h3>
                      {round.round.toUpperCase()}
                    </h3>

                    <p className="muted">
                      {round.championshipMatchupCount}
                      {" championship games"}
                    </p>

                    {games.map(game => (
                      <div
                        className="progression-matchup"
                        key={
                          game.teamKeys.join("-")
                        }
                      >
                        {game.teamKeys.map(
                          (key, index) => {
                            const winner =
                              key ===
                              game.officialWinnerTeamKey;

                            return (
                              <div
                                key={key}
                                className={
                                  winner
                                    ? "progression-team progression-winner"
                                    : "progression-team"
                                }
                              >
                                <span>
                                  {fictionalTeamName(key)}

                                  {winner && (
                                    <small>
                                      {" • WINNER"}
                                    </small>
                                  )}
                                </span>

                                <strong>
                                  {game.scores[index]
                                    .toFixed(2)}
                                </strong>
                              </div>
                            );
                          }
                        )}
                      </div>
                    ))}

                    <p>
                      Advancing teams:{" "}
                      <strong>
                        {round.advancingTeamKeys.length}
                      </strong>
                    </p>

                    <p>
                      Placement games:{" "}
                      <strong>
                        {round.placementMatchupCount}
                      </strong>
                    </p>
                  </article>
                );
              })}
            </div>
          </section>

          <section
            className="card"
            style={cardStyle}
          >
            <h2>PLACEMENT GAME RECONCILIATION</h2>

            <p className="muted">
              These fictional games involve
              teams eliminated from championship
              contention. Original playoff
              indicators remain unchanged.
            </p>

            {result.classifiedMatchups
              .filter(
                game =>
                  game.progressionRole ===
                  "placement"
              )
              .map(game => (
                <div
                  className="progression-placement"
                  key={
                    `${game.week}-` +
                    game.teamKeys.join("-")
                  }
                >
                  <div>
                    <div className="label">
                      WEEK {game.week} • PLACEMENT
                    </div>

                    <strong>
                      {fictionalTeamName(
                        game.teamKeys[0]
                      )}

                      {" vs. "}

                      {fictionalTeamName(
                        game.teamKeys[1]
                      )}
                    </strong>
                  </div>

                  <span>
                    {game.scores[0].toFixed(2)}
                    {" – "}
                    {game.scores[1].toFixed(2)}
                  </span>
                </div>
              ))}
          </section>

          <section
            className="card"
            style={cardStyle}
          >
            <div className="label">
              FICTIONAL RESULT — NOT LEAGUE HISTORY
            </div>

            <h2>DEMONSTRATION CHAMPION</h2>

            <div className="progression-champion">
              <h2>
                {result.fictionalChampion}
              </h2>

              <p>
                Runner-up:{" "}
                <strong>
                  {result.fictionalRunnerUp}
                </strong>
              </p>
            </div>
          </section>
        </>
      )}

      <section
        className="card"
        style={cardStyle}
      >
        <h2>VALIDATION ISSUES</h2>

        {result.issues.length === 0 ? (
          <p>
            No issues detected in the
            fictional test fixture.
          </p>
        ) : (
          <>
            <p>
              Championship output has been
              suppressed because the evidence
              could not be reconciled.
            </p>

            {result.issues.map(
              (issue, index) => (
                <p key={index}>
                  {issue}
                </p>
              )
            )}
          </>
        )}
      </section>

      <section
        className="card"
        style={cardStyle}
      >
        <h2>PRODUCTION READINESS</h2>

        <p>
          Fictional pipeline:{" "}
          <strong>
            {result.demonstrationPassed
              ? "VERIFIED"
              : "REJECTED"}
          </strong>
        </p>

        <p>
          Live championship evidence:{" "}
          <strong>UNVERIFIED</strong>
        </p>

        <p>
          Official historical champion:{" "}
          <strong>UNVERIFIED</strong>
        </p>

        <p>
          Live postseason retrieval:{" "}
          <strong>DISABLED ON THIS PAGE</strong>
        </p>

        <p>
          Historical storage:{" "}
          <strong>DISABLED</strong>
        </p>

        <p>
          Championship publication:{" "}
          <strong>DISABLED</strong>
        </p>

        <p>
          Yahoo API requests:{" "}
          <strong>
            {result.yahooRequests}
          </strong>
        </p>

        <p>
          Database writes:{" "}
          <strong>
            {result.databaseWrites}
          </strong>
        </p>
      </section>

      <nav
        className="progression-nav"
        aria-label="Commissioner analytics"
      >
        <Link
          href="/commissioner"
          className="button"
          prefetch={false}
        >
          COMMISSIONER HQ
        </Link>

        <Link
          href="/commissioner/yahoo-playoffs"
          className="button"
          prefetch={false}
        >
          PLAYOFF SOURCE VERIFICATION
        </Link>

        <Link
          href="/commissioner/yahoo-settings"
          className="button"
          prefetch={false}
        >
          LEAGUE SETTINGS
        </Link>
      </nav>

      <style>{`
        .progression-hq {
          min-width: 0;
        }

        .progression-form {
          display: grid;
          gap: 16px;
          margin-top: 20px;
        }

        .progression-form select {
          display: block;
          width: 100%;
          margin-top: 8px;
          padding: 12px;
          box-sizing: border-box;
          border: 1px solid #d1d5db;
          border-radius: 8px;
          background: #ffffff;
          color: #111111;
        }

        .progression-grid {
          display: grid;
          grid-template-columns:
            repeat(3, minmax(0, 1fr));
          gap: 16px;
          margin-top: 20px;
        }

        .progression-metrics {
          display: grid;
          grid-template-columns:
            repeat(4, minmax(0, 1fr));
          gap: 12px;
          margin-top: 20px;
        }

        .progression-metrics article {
          border: 1px solid #d9e2dd;
          border-radius: 8px;
          padding: 16px;
          min-width: 0;
        }

        .progression-metrics span {
          display: block;
          font-size: 13px;
        }

        .progression-metrics strong {
          display: block;
          font-size: 30px;
          margin-top: 8px;
        }

        .progression-panel {
          min-width: 0;
          padding: 16px;
          border: 1px solid #d9e2dd;
          border-radius: 8px;
        }

        .progression-matchup {
          border: 1px solid #d9e2dd;
          border-radius: 6px;
          margin: 14px 0;
          overflow: hidden;
        }

        .progression-team {
          display: flex;
          align-items: center;
          justify-content: space-between;
          gap: 8px;
          padding: 12px;
          font-size: 13px;
        }

        .progression-team span {
          overflow-wrap: anywhere;
        }

        .progression-team small {
          font-size: 10px;
          font-weight: 800;
        }

        .progression-winner {
          background: #d9f5e9;
          color: #104e35;
          font-weight: 700;
        }

        .progression-placement {
          display: flex;
          align-items: center;
          justify-content: space-between;
          flex-wrap: wrap;
          gap: 12px;
          border-bottom: 1px solid #d9e2dd;
          padding: 16px 0;
        }

        .progression-champion {
          padding: 24px;
          margin-top: 16px;
          background: #10271e;
          color: #ffffff;
          border-radius: 8px;
          text-align: center;
        }

        .progression-champion h2 {
          color: #48d6a8;
        }

        .progression-nav {
          display: flex;
          flex-wrap: wrap;
          gap: 12px;
          margin: 24px 0;
        }

        @media (max-width: 900px) {
          .progression-grid {
            grid-template-columns:
              minmax(0, 1fr);
          }

          .progression-metrics {
            grid-template-columns:
              repeat(2, minmax(0, 1fr));
          }
        }

        @media (max-width: 600px) {
          .progression-nav > * {
            width: 100%;
            box-sizing: border-box;
            text-align: center;
          }
        }
      `}</style>
    </main>
  );
}
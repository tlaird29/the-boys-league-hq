import Link from "next/link";

import {
  commissioner,
} from "../../../lib/server-auth";

import {
  CAREER_DEMO_SCENARIOS,
  CAREER_SORT_OPTIONS,
  runHistoricalCareerDemo,
  sortDemoCareers,
  type DemoManagerCareer,
} from "../../../lib/historical-career-demo";

export const dynamic = "force-dynamic";
export const revalidate = 0;

export const metadata = {
  title: "Career Statistics | The Boys League HQ",
  robots: {
    index: false,
    follow: false,
  },
};

type PageProps = {
  searchParams: Promise<{
    scenario?: string;
    sort?: string;
    manager?: string;
  }>;
};

function number(value: number | null) {
  return value === null
    ? "—"
    : value.toLocaleString("en-US", {
        minimumFractionDigits: 2,
        maximumFractionDigits: 2,
      });
}

function percentage(value: number | null) {
  return value === null
    ? "—"
    : `${value.toFixed(2)}%`;
}

function record(value: {
  wins: number;
  losses: number;
  ties: number;
}) {
  return `${value.wins}-${value.losses}-${value.ties}`;
}

function CareerTable({
  careers,
}: {
  careers: readonly DemoManagerCareer[];
}) {
  return (
    <div className="career-table-wrap">
      <table className="career-table">
        <thead>
          <tr>
            <th>Rank</th>
            <th>Manager</th>
            <th>Seasons</th>
            <th>Games</th>
            <th>W-L-T</th>
            <th>Win %</th>
            <th>PF</th>
            <th>PA</th>
            <th>PPG</th>
            <th>Point Diff.</th>
          </tr>
        </thead>

        <tbody>
          {careers.map((manager, index) => (
            <tr key={manager.managerId}>
              <td>{index + 1}</td>

              <td>
                <strong>
                  {manager.managerName}
                </strong>
              </td>

              <td>{manager.seasonsPlayed}</td>

              <td>{manager.totals.games}</td>

              <td>{record(manager.totals)}</td>

              <td>
                {percentage(
                  manager.totals.winningPercentage
                )}
              </td>

              <td>
                {number(manager.totals.pointsFor)}
              </td>

              <td>
                {number(manager.totals.pointsAgainst)}
              </td>

              <td>
                {number(manager.totals.pointsPerGame)}
              </td>

              <td>
                {number(
                  manager.totals.pointDifferential
                )}
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

export default async function
CareerStatisticsPage({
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
    CAREER_DEMO_SCENARIOS.find(
      item => item.value === params.scenario
    )?.value ?? "valid";

  const sort =
    CAREER_SORT_OPTIONS.find(
      item => item.value === params.sort
    )?.value ?? "wins";

  const result =
    runHistoricalCareerDemo(scenario);

  const careers = sortDemoCareers(
    result.activeManagerCareers,
    sort
  );

  const selectedManager =
    careers.find(
      manager =>
        manager.managerId === params.manager
    ) ?? careers[0];

  const champions =
    result.careers.reduce(
      (total, manager) =>
        total + manager.championships,
      0
    );

  const playoffAppearances =
    result.careers.reduce(
      (total, manager) =>
        total + manager.playoffAppearances,
      0
    );

  const teamGameRecords =
    result.careers.reduce(
      (total, manager) =>
        total + manager.totals.games,
      0
    );

  const leaders = [
    {
      label: "Lifetime wins",
      manager: sortDemoCareers(careers, "wins")[0],
      value: (m: DemoManagerCareer) =>
        String(m.totals.wins),
    },
    {
      label: "Winning percentage",
      manager: sortDemoCareers(careers, "percentage")[0],
      value: (m: DemoManagerCareer) =>
        percentage(m.totals.winningPercentage),
    },
    {
      label: "Career points",
      manager: sortDemoCareers(careers, "points")[0],
      value: (m: DemoManagerCareer) =>
        number(m.totals.pointsFor),
    },
    {
      label: "Career PPG",
      manager: sortDemoCareers(careers, "ppg")[0],
      value: (m: DemoManagerCareer) =>
        number(m.totals.pointsPerGame),
    },
    {
      label: "Championships",
      manager: sortDemoCareers(careers, "championships")[0],
      value: (m: DemoManagerCareer) =>
        String(m.championships),
    },
    {
      label: "Playoff wins",
      manager: sortDemoCareers(careers, "playoff-wins")[0],
      value: (m: DemoManagerCareer) =>
        String(m.championship.wins),
    },
    {
      label: "GOAT awards",
      manager: sortDemoCareers(careers, "goat")[0],
      value: (m: DemoManagerCareer) =>
        String(m.goatAwards),
    },
    {
      label: "BUM awards",
      manager: sortDemoCareers(careers, "bum")[0],
      value: (m: DemoManagerCareer) =>
        String(m.bumAwards),
    },
    {
      label: "Longest winning streak",
      manager: sortDemoCareers(careers, "win-streak")[0],
      value: (m: DemoManagerCareer) =>
        String(m.longestWinningStreak),
    },
    {
      label: "Longest losing streak",
      manager: sortDemoCareers(careers, "loss-streak")[0],
      value: (m: DemoManagerCareer) =>
        String(m.longestLosingStreak),
    },
  ];

  return (
    <main className="shell career-hq">
      <div className="kicker">
        THE BOYS • COMMISSIONER ANALYTICS
      </div>

      <h1>ALL-TIME CAREER STATISTICS</h1>

      <p className="muted">
        Historical manager records,
        championships, scoring leaders
        and lifetime rivalries.
      </p>

      <section className="card career-card">
        <div className="label">
          PREPRODUCTION DEMONSTRATION
        </div>

        <h2>FICTIONAL DATA ONLY</h2>

        <p>
          All scores, results, championships,
          awards and historical participation
          dates are simulated. Manager names
          come from the existing league
          directory.
        </p>

        <p>
          These are not official league
          records and are not published
          to the Record Book.
        </p>

        <form
          method="GET"
          action="/commissioner/career-statistics"
          className="career-form"
        >
          <label>
            Verification scenario

            <select
              name="scenario"
              defaultValue={scenario}
            >
              {CAREER_DEMO_SCENARIOS.map(item => (
                <option
                  key={item.value}
                  value={item.value}
                >
                  {item.label}
                </option>
              ))}
            </select>
          </label>

          <label>
            Sort career leaderboard

            <select
              name="sort"
              defaultValue={sort}
            >
              {CAREER_SORT_OPTIONS.map(item => (
                <option
                  key={item.value}
                  value={item.value}
                >
                  {item.label}
                </option>
              ))}
            </select>
          </label>

          {selectedManager && (
            <label>
              Individual manager

              <select
                name="manager"
                defaultValue={
                  selectedManager.managerId
                }
              >
                {careers.map(manager => (
                  <option
                    key={manager.managerId}
                    value={manager.managerId}
                  >
                    {manager.managerName}
                  </option>
                ))}
              </select>
            </label>
          )}

          <button
            type="submit"
            className="button"
          >
            UPDATE CAREER STATISTICS
          </button>
        </form>
      </section>

      <section className="card career-card">
        <h2>STATISTICAL VERIFICATION</h2>

        <p>
          Fictional calculation status:{" "}
          <strong>
            {result.verified
              ? "VERIFIED"
              : "BLOCKED"}
          </strong>
        </p>

        <div className="career-metrics">
          {[
            ["Seasons analyzed", result.seasonsAnalyzed],
            ["Completed seasons", result.completedSeasonCount],
            ["Matchups analyzed", result.gamesAnalyzed],
            ["Team game records", teamGameRecords],
            ["Current managers", careers.length],
            ["Former managers", result.formerManagerCareers.length],
            ["Championships", champions],
            ["Playoff appearances", playoffAppearances],
          ].map(([label, value]) => (
            <article key={label}>
              <span>{label}</span>
              <strong>{value}</strong>
            </article>
          ))}
        </div>
      </section>

      {!result.verified ? (
        <section className="card career-card">
          <h2>CAREER AGGREGATION BLOCKED</h2>

          <p>
            Historical evidence must be
            complete and reconciled before
            career statistics can be displayed.
          </p>

          {result.issues.map((issue, index) => (
            <p key={index}>{issue}</p>
          ))}
        </section>
      ) : (
        <>
          <section className="card career-card">
            <h2>ALL-TIME RECORD HOLDERS</h2>

            <p className="muted">
              Current managers only.
              Tied leaders are displayed together.
            </p>

            <div className="career-leaders">
              {leaders.map(item => {
                const leader = item.manager;

                if (!leader) return null;

                const value = item.value(leader);

                const tied = careers.filter(
                  manager =>
                    item.value(manager) === value
                );

                return (
                  <article key={item.label}>
                    <div className="label">
                      {item.label}
                    </div>

                    <strong className="career-leader-value">
                      {value}
                    </strong>

                    <p>
                      {tied.map(
                        manager => manager.managerName
                      ).join(" • ")}
                    </p>
                  </article>
                );
              })}
            </div>
          </section>

          <section className="card career-card">
            <h2>ALL-TIME MANAGER STANDINGS</h2>

            <p className="muted">
              Includes regular-season,
              championship-bracket and
              placement matchups.
              Sorted by{" "}
              {CAREER_SORT_OPTIONS.find(
                item => item.value === sort
              )?.label.toLowerCase()}.
            </p>

            <CareerTable careers={careers} />
          </section>

          <section className="card career-card">
            <h2>PLAYOFF & CHAMPIONSHIP RECORDS</h2>

            <p className="muted">
              Playoff records include
              championship-bracket games only.
              Placement games are counted separately.
            </p>

            <div className="career-table-wrap">
              <table className="career-table">
                <thead>
                  <tr>
                    <th>Manager</th>
                    <th>Playoff appearances</th>
                    <th>Playoff W-L-T</th>
                    <th>Playoff Win %</th>
                    <th>Finals</th>
                    <th>Titles</th>
                    <th>Runner-up</th>
                    <th>Placement W-L-T</th>
                  </tr>
                </thead>

                <tbody>
                  {sortDemoCareers(
                    careers,
                    "championships"
                  ).map(manager => (
                    <tr key={manager.managerId}>
                      <td>
                        <strong>
                          {manager.managerName}
                        </strong>
                      </td>

                      <td>
                        {manager.playoffAppearances}
                      </td>

                      <td>
                        {record(manager.championship)}
                      </td>

                      <td>
                        {percentage(
                          manager.championship
                            .winningPercentage
                        )}
                      </td>

                      <td>
                        {manager.championshipAppearances}
                      </td>

                      <td>{manager.championships}</td>

                      <td>{manager.runnerUpFinishes}</td>

                      <td>
                        {record(manager.placement)}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </section>

          <section className="card career-card">
            <h2>CAREER AWARDS & STREAKS</h2>

            <p className="muted">
              GOAT is the highest weekly score.
              BUM is the lowest weekly score.
              Tied awards are shared.
              Streaks reset between seasons.
            </p>

            <div className="career-table-wrap">
              <table className="career-table">
                <thead>
                  <tr>
                    <th>Manager</th>
                    <th>GOAT awards</th>
                    <th>BUM awards</th>
                    <th>Longest W streak</th>
                    <th>Longest L streak</th>
                    <th>Best season</th>
                    <th>Worst season</th>
                  </tr>
                </thead>

                <tbody>
                  {careers.map(manager => (
                    <tr key={manager.managerId}>
                      <td>
                        <strong>
                          {manager.managerName}
                        </strong>
                      </td>

                      <td>{manager.goatAwards}</td>

                      <td>{manager.bumAwards}</td>

                      <td>
                        {manager.longestWinningStreak}
                      </td>

                      <td>
                        {manager.longestLosingStreak}
                      </td>

                      <td>
                        {manager.bestSeason?.season ?? "—"}
                      </td>

                      <td>
                        {manager.worstSeason?.season ?? "—"}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>

            <p className="muted">
              Best and worst seasons are
              determined by regular-season
              winning percentage, then PPG.
              Incomplete seasons are excluded.
            </p>
          </section>

          {selectedManager && (
            <section className="card career-card">
              <div className="label">
                INDIVIDUAL MANAGER HISTORY
              </div>

              <h2>
                {selectedManager.managerName}
              </h2>

              <div className="career-metrics">
                {[
                  [
                    "Career record",
                    record(selectedManager.totals),
                  ],
                  [
                    "Regular-season record",
                    record(selectedManager.regular),
                  ],
                  [
                    "Career PPG",
                    number(
                      selectedManager.totals.pointsPerGame
                    ),
                  ],
                  [
                    "Championships",
                    selectedManager.championships,
                  ],
                ].map(([label, value]) => (
                  <article key={label}>
                    <span>{label}</span>
                    <strong>{value}</strong>
                  </article>
                ))}
              </div>

              <h3>SEASON-BY-SEASON RESULTS</h3>

              <div className="career-table-wrap">
                <table className="career-table">
                  <thead>
                    <tr>
                      <th>Season</th>
                      <th>Status</th>
                      <th>Regular W-L-T</th>
                      <th>Playoff W-L-T</th>
                      <th>Total W-L-T</th>
                      <th>PF</th>
                      <th>PPG</th>
                      <th>GOAT</th>
                      <th>BUM</th>
                    </tr>
                  </thead>

                  <tbody>
                    {selectedManager.seasons.map(
                      season => (
                        <tr key={season.season}>
                          <td>
                            <strong>
                              {season.season}
                            </strong>
                          </td>

                          <td>
                            {season.completed
                              ? "Complete"
                              : "In progress"}
                          </td>

                          <td>
                            {record(season.regular)}
                          </td>

                          <td>
                            {record(season.championship)}
                          </td>

                          <td>
                            {record(season.totals)}
                          </td>

                          <td>
                            {number(
                              season.totals.pointsFor
                            )}
                          </td>

                          <td>
                            {number(
                              season.totals.pointsPerGame
                            )}
                          </td>

                          <td>{season.goatAwards}</td>

                          <td>{season.bumAwards}</td>
                        </tr>
                      )
                    )}
                  </tbody>
                </table>
              </div>
            </section>
          )}

          <section className="card career-card">
            <h2>LIFETIME HEAD-TO-HEAD MATRIX</h2>

            <p className="muted">
              Each cell shows the row
              manager&apos;s wins, losses
              and ties against the column
              manager.
              Former managers are excluded.
            </p>

            <div className="career-table-wrap">
              <table className="career-table career-matrix">
                <thead>
                  <tr>
                    <th>Manager</th>

                    {careers.map(manager => (
                      <th key={manager.managerId}>
                        {manager.managerName}
                      </th>
                    ))}
                  </tr>
                </thead>

                <tbody>
                  {careers.map(row => (
                    <tr key={row.managerId}>
                      <th>{row.managerName}</th>

                      {careers.map(column => {
                        if (
                          row.managerId ===
                          column.managerId
                        ) {
                          return (
                            <td
                              key={column.managerId}
                              className="career-self"
                            >
                              —
                            </td>
                          );
                        }

                        const rivalry =
                          result.activeManagerRivalries.find(
                            item =>
                              (
                                item.managerA ===
                                  row.managerId &&
                                item.managerB ===
                                  column.managerId
                              ) ||
                              (
                                item.managerB ===
                                  row.managerId &&
                                item.managerA ===
                                  column.managerId
                              )
                          );

                        if (!rivalry) {
                          return (
                            <td key={column.managerId}>
                              —
                            </td>
                          );
                        }

                        const stats =
                          rivalry.managerA ===
                          row.managerId
                            ? rivalry.recordA
                            : rivalry.recordB;

                        const className =
                          stats.wins > stats.losses
                            ? "career-positive"
                            : stats.losses > stats.wins
                              ? "career-negative"
                              : "";

                        return (
                          <td
                            key={column.managerId}
                            className={className}
                          >
                            {record(stats)}
                          </td>
                        );
                      })}
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </section>

          <section className="card career-card">
            <details>
              <summary>
                <strong>
                  FORMER MANAGER HISTORICAL AUDIT
                </strong>
              </summary>

              <p className="muted">
                Former managers are separated
                from current leaderboards.
                Historical games against former
                managers remain included in
                current managers&apos; career totals.
              </p>

              <CareerTable
                careers={result.formerManagerCareers}
              />
            </details>
          </section>
        </>
      )}

      <section className="card career-card">
        <h2>PRODUCTION READINESS</h2>

        <p>
          Fictional career calculation:{" "}
          <strong>
            {result.verified
              ? "VERIFIED"
              : "BLOCKED"}
          </strong>
        </p>

        <p>
          Actual historical statistics:{" "}
          <strong>UNVERIFIED</strong>
        </p>

        <p>
          Production career statistics:{" "}
          <strong>DISABLED</strong>
        </p>

        <p>
          Historical retention:{" "}
          <strong>DISABLED</strong>
        </p>

        <p>
          Record Book publication:{" "}
          <strong>DISABLED</strong>
        </p>

        <p>
          Live Yahoo retrieval:{" "}
          <strong>DISABLED ON THIS PAGE</strong>
        </p>

        <p>
          Yahoo API requests:{" "}
          <strong>{result.yahooRequests}</strong>
        </p>

        <p>
          Database writes:{" "}
          <strong>{result.databaseWrites}</strong>
        </p>
      </section>

      <nav
        className="career-nav"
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
          href="/commissioner/manager-identities"
          className="button"
          prefetch={false}
        >
          MANAGER IDENTITY REVIEW
        </Link>

        <Link
          href="/commissioner/championship-progression"
          className="button"
          prefetch={false}
        >
          CHAMPIONSHIP PROGRESSION
        </Link>
      </nav>

      <style>{`
        .career-hq {
          min-width: 0;
        }

        .career-card {
          padding: 20px;
          margin-top: 20px;
          min-width: 0;
        }

        .career-form {
          display: grid;
          gap: 16px;
          margin-top: 20px;
        }

        .career-form label {
          font-weight: 700;
          font-size: 13px;
        }

        .career-form select {
          display: block;
          width: 100%;
          box-sizing: border-box;
          padding: 12px;
          margin-top: 8px;
          border: 1px solid #d1d5db;
          border-radius: 8px;
          background: #ffffff;
          color: #111111;
        }

        .career-metrics,
        .career-leaders {
          display: grid;
          grid-template-columns:
            repeat(4, minmax(0, 1fr));
          gap: 12px;
          margin: 20px 0;
        }

        .career-metrics article,
        .career-leaders article {
          min-width: 0;
          padding: 16px;
          border: 1px solid #d9e2dd;
          border-radius: 8px;
        }

        .career-metrics span {
          display: block;
          font-size: 12px;
        }

        .career-metrics strong,
        .career-leader-value {
          display: block;
          font-size: 25px;
          margin-top: 8px;
          overflow-wrap: anywhere;
        }

        .career-leaders p {
          margin-bottom: 0;
          font-size: 13px;
          font-weight: 700;
        }

        .career-table-wrap {
          max-width: 100%;
          overflow-x: auto;
          margin-top: 16px;
        }

        .career-table {
          width: 100%;
          border-collapse: collapse;
          font-size: 13px;
          text-align: left;
        }

        .career-table th,
        .career-table td {
          padding: 12px;
          border-bottom: 1px solid #d9e2dd;
          white-space: nowrap;
        }

        .career-table th {
          font-size: 11px;
          text-transform: uppercase;
        }

        .career-matrix td {
          text-align: center;
        }

        .career-positive {
          background: #d8f3e4;
          color: #14532d;
          font-weight: 700;
        }

        .career-negative {
          background: #fee2e2;
          color: #991b1b;
          font-weight: 700;
        }

        .career-self {
          background: #e5e7eb;
          color: #6b7280;
        }

        .career-card summary {
          cursor: pointer;
        }

        .career-nav {
          display: flex;
          flex-wrap: wrap;
          gap: 12px;
          margin: 24px 0;
        }

        @media (max-width: 900px) {
          .career-metrics,
          .career-leaders {
            grid-template-columns:
              repeat(2, minmax(0, 1fr));
          }
        }

        @media (max-width: 600px) {
          .career-card {
            padding: 14px;
          }

          .career-metrics article,
          .career-leaders article {
            padding: 12px;
          }

          .career-metrics strong,
          .career-leader-value {
            font-size: 20px;
          }

          .career-nav > * {
            width: 100%;
            box-sizing: border-box;
            text-align: center;
          }
        }
      `}</style>
    </main>
  );
}
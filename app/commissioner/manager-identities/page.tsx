import Link from "next/link";

import {
  commissioner,
} from "../../../lib/server-auth";

import {
  MANAGER_REVIEW_SCENARIOS,
  MANAGER_REVIEW_OPTIONS,
  runHistoricalManagerReviewDemo,
} from "../../../lib/historical-manager-review-demo";

import type {
  ReconciledManagerCareer,
} from "../../../lib/historical-manager-reconciliation";

export const dynamic = "force-dynamic";
export const revalidate = 0;

export const metadata = {
  title:
    "Manager Identity Review | The Boys League HQ",

  robots: {
    index: false,
    follow: false,
  },
};

type PageProps = {
  searchParams: Promise<{
    scenario?: string;
    manager?: string;
  }>;
};

function CareerTable({
  careers,
}: {
  careers: readonly ReconciledManagerCareer[];
}) {
  return (
    <div className="identity-table-wrap">
      <table className="identity-table">
        <thead>
          <tr>
            <th>Manager</th>
            <th>Seasons</th>
            <th>First</th>
            <th>Latest</th>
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

              <td>
                {manager.seasonsPlayed}
              </td>

              <td>
                {manager.firstSeason}
              </td>

              <td>
                {manager.latestSeason}
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

export default async function
ManagerIdentityReviewPage({
  searchParams,
}: PageProps) {
  const user = await commissioner();

  if (!user) {
    return (
      <main className="shell">
        <h1>
          COMMISSIONER SIGN IN REQUIRED
        </h1>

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
    MANAGER_REVIEW_SCENARIOS.find(
      item =>
        item.value === params.scenario
    )?.value ?? "valid";

  const managerId =
    MANAGER_REVIEW_OPTIONS.find(
      manager =>
        manager.id === params.manager
    )?.id;

  const result =
    runHistoricalManagerReviewDemo(
      scenario,
      managerId
    );

  return (
    <main className="shell identity-hq">
      <div className="kicker">
        THE BOYS • COMMISSIONER ANALYTICS
      </div>

      <h1>MANAGER IDENTITY REVIEW</h1>

      <p className="muted">
        Reconcile historical team ownership
        across seasons before calculating
        career records.
      </p>

      <section className="card identity-card">
        <div className="label">
          PREPRODUCTION DEMONSTRATION
        </div>

        <h2>FICTIONAL DATA ONLY</h2>

        <p>
          Manager names come from the
          existing league directory.
          All historical team assignments,
          participation dates and account
          identifiers are simulated.
        </p>

        <p className="muted">
          No actual historical ownership
          is established by this page.
          Confirmations are temporary
          demonstrations and are not saved.
        </p>

        <form
          method="GET"
          action="/commissioner/manager-identities"
          className="identity-form"
        >
          <label>
            <strong>
              Verification scenario
            </strong>

            <select
              name="scenario"
              defaultValue={scenario}
            >
              {MANAGER_REVIEW_SCENARIOS.map(
                item => (
                  <option
                    key={item.value}
                    value={item.value}
                  >
                    {item.label}
                  </option>
                )
              )}
            </select>
          </label>

          <button
            type="submit"
            className="button"
          >
            RUN IDENTITY REVIEW
          </button>
        </form>
      </section>

      <section className="card identity-card">
        <h2>IDENTITY VERIFICATION</h2>

        <p>
          Source:{" "}
          <strong>FICTIONAL FIXTURE</strong>
        </p>

        <p>
          Historical reconciliation:{" "}
          <strong>
            {result.verified
              ? "VERIFIED"
              : "NEEDS REVIEW"}
          </strong>
        </p>

        <div className="identity-metrics">
          <article>
            <span>Verified seasons</span>

            <strong>
              {result.verifiedSeasonCount}
              {" / "}
              {result.expectedSeasonCount}
            </strong>
          </article>

          <article>
            <span>Resolved assignments</span>

            <strong>
              {result.resolvedTeamAssignments}
              {" / "}
              {result.expectedTeamAssignments}
            </strong>
          </article>

          <article>
            <span>Unresolved teams</span>

            <strong>
              {result.unresolvedTeams}
            </strong>
          </article>

          <article>
            <span>Conflicts</span>

            <strong>
              {result.issues.length}
            </strong>
          </article>
        </div>
      </section>

      {result.confirmationAccepted && (
        <section className="card identity-card">
          <h2>CONFIRMATION ACCEPTED</h2>

          <p>
            The selected manager matches
            the fictional fixture.
            The complete demonstration
            has been reconciled.
          </p>

          <p className="muted">
            No confirmation has been
            saved to a database.
          </p>
        </section>
      )}

      {result.unresolvedTeams > 0 && (
        <section className="card identity-card">
          <h2>COMMISSIONER REVIEW QUEUE</h2>

          {result.seasonAudits.flatMap(
            audit =>
              audit.unresolved.map(
                item => {
                  const suggestion =
                    MANAGER_REVIEW_OPTIONS.find(
                      manager =>
                        manager.id ===
                        item.suggestedManagerId
                    );

                  return (
                    <article
                      className="identity-panel"
                      key={item.team.teamKey}
                    >
                      <div className="label">
                        SEASON {audit.season}
                      </div>

                      <h3>
                        {item.team.teamName}
                      </h3>

                      <p>{item.reason}</p>

                      <p>
                        Suggested manager:{" "}
                        <strong>
                          {suggestion?.name ??
                            "None"}
                        </strong>
                      </p>

                      <p className="muted">
                        Display-name matches
                        are suggestions only.
                      </p>

                      {scenario ===
                        "unresolved" && (
                        <form
                          method="GET"
                          action="/commissioner/manager-identities"
                          className="identity-form"
                        >
                          <input
                            type="hidden"
                            name="scenario"
                            value="unresolved"
                          />

                          <label>
                            <strong>
                              Select manager
                            </strong>

                            <select
                              name="manager"
                              defaultValue=""
                              required
                            >
                              <option
                                value=""
                                disabled
                              >
                                Select a manager
                              </option>

                              {MANAGER_REVIEW_OPTIONS.map(
                                manager => (
                                  <option
                                    key={manager.id}
                                    value={manager.id}
                                  >
                                    {manager.name}
                                    {manager.active
                                      ? ""
                                      : " (Former)"}
                                  </option>
                                )
                              )}
                            </select>
                          </label>

                          <button
                            type="submit"
                            className="button"
                          >
                            SIMULATE CONFIRMATION
                          </button>
                        </form>
                      )}
                    </article>
                  );
                }
              )
          )}
        </section>
      )}

      <section className="card identity-card">
        <h2>SEASON-BY-SEASON OWNERSHIP</h2>

        {result.expectedSeasons.map(
          season => {
            const audit =
              result.seasonAudits.find(
                item =>
                  item.season === season
              );

            return (
              <details
                key={season}
                className="identity-season"
              >
                <summary>
                  <strong>{season}</strong>

                  <span>
                    {!audit
                      ? "MISSING"
                      : audit.verified
                        ? "VERIFIED"
                        : "NEEDS REVIEW"}

                    {audit
                      ? ` • ${audit.teamsResolved}/10`
                      : ""}
                  </span>
                </summary>

                {audit ? (
                  <div className="identity-table-wrap">
                    <table className="identity-table">
                      <thead>
                        <tr>
                          <th>Fictional team</th>
                          <th>Manager</th>
                          <th>Type</th>
                          <th>Evidence</th>
                        </tr>
                      </thead>

                      <tbody>
                        {audit.resolved.map(
                          team => (
                            <tr
                              key={team.teamKey}
                            >
                              <td>
                                {team.teamName}
                              </td>

                              <td>
                                <strong>
                                  {team.managerName}
                                </strong>
                              </td>

                              <td>
                                {team.activeManager
                                  ? "Current"
                                  : "Former"}
                              </td>

                              <td>
                                {team.verifiedBy ===
                                "yahoo-guid"
                                  ? "Simulated GUID"
                                  : "Demo confirmation"}
                              </td>
                            </tr>
                          )
                        )}

                        {audit.unresolved.map(
                          item => (
                            <tr
                              key={
                                item.team.teamKey
                              }
                            >
                              <td>
                                {item.team.teamName}
                              </td>

                              <td>
                                UNRESOLVED
                              </td>

                              <td>Unknown</td>

                              <td>
                                Review required
                              </td>
                            </tr>
                          )
                        )}
                      </tbody>
                    </table>

                    {audit.conflicts.map(
                      (issue, index) => (
                        <p key={index}>
                          {issue}
                        </p>
                      )
                    )}
                  </div>
                ) : (
                  <p>
                    Historical season
                    evidence is missing.
                  </p>
                )}
              </details>
            );
          }
        )}
      </section>

      {result.verified ? (
        <>
          <section className="card identity-card">
            <h2>CURRENT MANAGER HISTORY</h2>

            <p className="muted">
              Fictional participation
              records for current managers.
            </p>

            <CareerTable
              careers={
                result.activeManagerCareers
              }
            />
          </section>

          <section className="card identity-card">
            <h2>FORMER MANAGER HISTORY</h2>

            <p className="muted">
              Former managers are retained
              separately for demonstration
              reconciliation and excluded
              from active-manager careers.
            </p>

            <CareerTable
              careers={
                result.formerManagerCareers
              }
            />
          </section>

          <section className="card identity-card">
            <h2>HISTORICAL TEAM NAME CHANGES</h2>

            <p className="muted">
              Different fictional team
              names remain connected to
              one stable manager identity.
            </p>

            {result.activeManagerCareers.map(
              manager => (
                <details
                  className="identity-season"
                  key={manager.managerId}
                >
                  <summary>
                    <strong>
                      {manager.managerName}
                    </strong>

                    <span>
                      {manager.seasonsPlayed}
                      {" seasons"}
                    </span>
                  </summary>

                  {manager.teamHistory.map(
                    membership => (
                      <div
                        className="identity-history"
                        key={membership.teamKey}
                      >
                        <strong>
                          {membership.season}
                        </strong>

                        <span>
                          {membership.teamName}
                        </span>
                      </div>
                    )
                  )}
                </details>
              )
            )}
          </section>
        </>
      ) : (
        <section className="card identity-card">
          <h2>CAREER AGGREGATION BLOCKED</h2>

          <p>
            Complete historical identity
            verification is required
            before manager career records
            can be calculated.
          </p>
        </section>
      )}

      <section className="card identity-card">
        <h2>VALIDATION ISSUES</h2>

        {result.issues.length === 0 &&
        result.unresolvedTeams === 0 ? (
          <p>
            No issues detected in the
            fictional fixture.
          </p>
        ) : (
          <>
            {result.issues.map(
              (issue, index) => (
                <p key={index}>
                  {issue}
                </p>
              )
            )}

            {result.unresolvedTeams > 0 && (
              <p>
                {result.unresolvedTeams}
                {" unresolved team identities."}
              </p>
            )}
          </>
        )}
      </section>

      <section className="card identity-card">
        <h2>PRODUCTION READINESS</h2>

        <p>
          Fictional identity pipeline:{" "}
          <strong>
            {result.verified
              ? "VERIFIED"
              : "NEEDS REVIEW"}
          </strong>
        </p>

        <p>
          Fictional career aggregation:{" "}
          <strong>
            {result.careerAggregationReady
              ? "READY"
              : "BLOCKED"}
          </strong>
        </p>

        <p>
          Actual historical ownership:{" "}
          <strong>UNVERIFIED</strong>
        </p>

        <p>
          Production career aggregation:{" "}
          <strong>DISABLED</strong>
        </p>

        <p>
          Persistent confirmations:{" "}
          <strong>DISABLED</strong>
        </p>

        <p>
          Historical storage:{" "}
          <strong>DISABLED</strong>
        </p>

        <p>
          Live Yahoo retrieval:{" "}
          <strong>DISABLED ON THIS PAGE</strong>
        </p>

        <p>
          Publication:{" "}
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
        className="identity-nav"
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
          href="/commissioner/championship-progression"
          className="button"
          prefetch={false}
        >
          CHAMPIONSHIP PROGRESSION
        </Link>

        <Link
          href="/commissioner/season-analysis"
          className="button"
          prefetch={false}
        >
          SEASON ANALYSIS
        </Link>
      </nav>

      <style>{`
        .identity-hq {
          min-width: 0;
        }

        .identity-card {
          margin-top: 20px;
          padding: 20px;
        }

        .identity-form {
          display: grid;
          gap: 16px;
          margin-top: 18px;
        }

        .identity-form select {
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

        .identity-metrics {
          display: grid;
          grid-template-columns:
            repeat(4, minmax(0, 1fr));
          gap: 12px;
          margin-top: 20px;
        }

        .identity-metrics article {
          min-width: 0;
          padding: 16px;
          border: 1px solid #d9e2dd;
          border-radius: 8px;
        }

        .identity-metrics span {
          display: block;
          font-size: 13px;
        }

        .identity-metrics strong {
          display: block;
          margin-top: 8px;
          font-size: 26px;
        }

        .identity-panel {
          padding: 16px;
          margin-top: 16px;
          border: 1px solid #d9e2dd;
          border-radius: 8px;
        }

        .identity-season {
          margin-top: 12px;
          border: 1px solid #d9e2dd;
          border-radius: 8px;
          overflow: hidden;
        }

        .identity-season summary {
          display: flex;
          align-items: center;
          justify-content: space-between;
          gap: 12px;
          padding: 16px;
          cursor: pointer;
          flex-wrap: wrap;
        }

        .identity-season summary span {
          font-size: 12px;
          font-weight: 700;
        }

        .identity-season > p {
          padding: 0 16px;
        }

        .identity-table-wrap {
          overflow-x: auto;
          max-width: 100%;
        }

        .identity-table {
          width: 100%;
          border-collapse: collapse;
          font-size: 13px;
          text-align: left;
        }

        .identity-table th,
        .identity-table td {
          padding: 12px;
          border-bottom: 1px solid #d9e2dd;
        }

        .identity-table th {
          font-size: 11px;
          text-transform: uppercase;
        }

        .identity-history {
          display: flex;
          justify-content: space-between;
          gap: 12px;
          flex-wrap: wrap;
          padding: 12px 16px;
          border-top: 1px solid #d9e2dd;
          font-size: 13px;
        }

        .identity-nav {
          display: flex;
          flex-wrap: wrap;
          gap: 12px;
          margin: 24px 0;
        }

        @media (max-width: 850px) {
          .identity-metrics {
            grid-template-columns:
              repeat(2, minmax(0, 1fr));
          }
        }

        @media (max-width: 600px) {
          .identity-card {
            padding: 16px;
          }

          .identity-metrics strong {
            font-size: 22px;
          }

          .identity-nav > * {
            width: 100%;
            box-sizing: border-box;
            text-align: center;
          }
        }
      `}</style>
    </main>
  );
}
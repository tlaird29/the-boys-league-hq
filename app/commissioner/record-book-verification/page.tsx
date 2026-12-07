
import Link from "next/link";

import {
  commissioner,
} from "../../../lib/server-auth";

import {
  getLeagueDataSnapshot,
  getRecordBookPublicationReview,
} from "../../../lib/league-data-provider";

import {
  getHistoricalAccessPolicy,
} from "../../../lib/historical-access-policy";

import {
  auditHistoricalIntegration,
} from "../../../lib/historical-integration-audit";

import {
  LEAGUE_START_YEAR,
} from "../../../lib/league-managers";

export const dynamic = "force-dynamic";
export const revalidate = 0;

export const metadata = {
  title: "Record Book Verification | The Boys League HQ",
  robots: {
    index: false,
    follow: false,
  },
};

export default async function RecordBookVerificationPage() {
  const user = await commissioner();

  if (!user) {
    return (
      <main className="shell">
        <h1>COMMISSIONER SIGN IN REQUIRED</h1>

        <Link
          href="/login"
          className="button"
        >
          COMMISSIONER SIGN IN
        </Link>
      </main>
    );
  }

  const snapshot =
    await getLeagueDataSnapshot();

  const policy =
    getHistoricalAccessPolicy();

  const publicationReview =
    getRecordBookPublicationReview(snapshot);

  // Current development target.
  // Future season rollover must use verified
  // league-season discovery, not calendar year.

  const targetSeason = 2026;

  const audit =
    auditHistoricalIntegration({
      startSeason: LEAGUE_START_YEAR,
      targetSeason,

      throughSeason:
        snapshot.throughSeason,

      permissions:
        policy.permissions,

      source:
        snapshot.source,

      status:
        snapshot.status,

      verified:
        snapshot.verified,

      publicationAuthorized:
        snapshot.publicationAuthorized,

      seasonsVerified:
        snapshot.seasonsVerified,

      matchupsVerified:
        snapshot.matchupsVerified,

      completedChampionships:
        snapshot.completedChampionships,

      coveragePercentage:
        snapshot.coveragePercentage,

      recordsAvailable:
        snapshot.records !== null,
    });

  const metrics = [
    ["Source", snapshot.source],

    [
      "Verified seasons",
      snapshot.seasonsVerified,
    ],

    [
      "Verified matchups",
      snapshot.matchupsVerified,
    ],

    [
      "Completed championships",
      snapshot.completedChampionships,
    ],

    [
      "Excluded consolation matchups",
      snapshot.excludedConsolationMatchups,
    ],

    [
      "Coverage",
      `${snapshot.coveragePercentage}%`,
    ],

    [
      "Publication authorization",
      snapshot.publicationAuthorized
        ? "Confirmed"
        : "Not confirmed",
    ],
  ];

  return (
    <main className="shell">
      <div className="kicker">
        THE BOYS • COMMISSIONER ANALYTICS
      </div>

      <h1>RECORD BOOK VERIFICATION</h1>

      <section className="card">
        <h2>Historical Source Readiness</h2>

        <p>Status: {snapshot.status}</p>
        <p>{snapshot.message}</p>

        <div
          style={{
            display: "grid",
            gridTemplateColumns:
              "repeat(auto-fit, minmax(200px, 1fr))",
            gap: 16,
            margin: "24px 0",
          }}
        >
          {metrics.map(([label, value]) => (
            <div
              key={label}
              style={{
                background: "#14251f",
                color: "#ffffff",
                padding: 20,
                borderRadius: 12,
              }}
            >
              <div
                style={{
                  color: "#48d6a8",
                  fontSize: 12,
                }}
              >
                {label}
              </div>

              <h2>{value}</h2>
            </div>
          ))}
        </div>

        {snapshot.issues.map((issue, index) => (
          <p key={index}>{issue}</p>
        ))}
      </section>

      <section
        className="card"
        style={{ marginTop: 20 }}
      >
        <div className="kicker">
          HISTORICAL INTEGRATION AUDIT
        </div>

        <h2>PRODUCTION READINESS</h2>

        <p>
          Historical target: {LEAGUE_START_YEAR}
          {" – "}
          {targetSeason}
        </p>

        <div
          style={{
            display: "grid",
            gridTemplateColumns:
              "repeat(auto-fit, minmax(160px, 1fr))",
            gap: 12,
            margin: "20px 0",
          }}
        >
          {[
            [
              "Requirements passed",
              `${audit.passedRequirements}/${audit.totalRequirements}`,
            ],
            [
              "Requirements pending",
              audit.pendingRequirements.length,
            ],
            [
              "Expected seasons",
              audit.expectedSeasons,
            ],
            [
              "Previous championships",
              audit.expectedCompletedChampionships,
            ],
            [
              "Audit status",
              audit.status,
            ],
          ].map(([label, value]) => (
            <div
              key={label}
              style={{
                background: "#14251f",
                color: "#ffffff",
                borderRadius: 12,
                padding: 18,
              }}
            >
              <div
                style={{
                  color: "#48d6a8",
                  fontSize: 12,
                }}
              >
                {label}
              </div>

              <h2>{value}</h2>
            </div>
          ))}
        </div>

        <div
          role="progressbar"
          aria-label="Audit requirements passed"
          aria-valuemin={0}
          aria-valuemax={100}
          aria-valuenow={audit.readinessPercentage}
          style={{
            background: "#e4ece7",
            height: 12,
            borderRadius: 8,
            overflow: "hidden",
          }}
        >
          <div
            style={{
              width:
                `${audit.readinessPercentage}%`,
              height: "100%",
              background: "#48d6a8",
            }}
          />
        </div>

        <p className="muted">
          {audit.readinessPercentage}% of audit
          requirements satisfied. This measures
          production requirements, not historical
          data coverage or development completion.
        </p>

        <div style={{ marginTop: 24 }}>
          {audit.requirements.map(requirement => (
            <div
              key={requirement.id}
              style={{
                display: "flex",
                justifyContent: "space-between",
                alignItems: "center",
                gap: 16,
                padding: "16px 0",
                borderBottom: "1px solid #e4ece7",
              }}
            >
              <div>
                <strong>
                  {requirement.label}
                </strong>

                <p
                  className="muted"
                  style={{
                    fontSize: 13,
                    margin: "5px 0 0",
                  }}
                >
                  {requirement.description}
                </p>
              </div>

              <span
                style={{
                  fontSize: 11,
                  fontWeight: 800,
                  borderRadius: 8,
                  padding: "8px 12px",
                  whiteSpace: "nowrap",

                  background:
                    requirement.passed
                      ? "#dff5e9"
                      : "#fff1d6",

                  color:
                    requirement.passed
                      ? "#197655"
                      : "#916515",
                }}
              >
                {requirement.passed
                  ? "PASSED"
                  : "PENDING"}
              </span>
            </div>
          ))}
        </div>
      </section>

      <section
        className="card"
        style={{ marginTop: 20 }}
      >
        <h2>Publication Gate</h2>

        <h3>
          {publicationReview.allowed
            ? "PUBLICATION APPROVED"
            : "PUBLICATION BLOCKED"}
        </h3>

        {publicationReview.issues.length > 0 && (
          <ul>
            {publicationReview.issues.map(issue => (
              <li key={issue}>
                {issue}
              </li>
            ))}
          </ul>
        )}

        <p>
          Audit results are informational.
          They do not grant authorization,
          change permissions or publish records.
        </p>
      </section>

      <section
        className="card"
        style={{ marginTop: 20 }}
      >
        <h2>Official Calculation Rules</h2>

        <ul>
          <li>
            Historical records begin in 2020.
          </li>

          <li>
            Regular-season matchups count.
          </li>

          <li>
            Championship-bracket matchups count.
          </li>

          <li>
            Consolation games are excluded.
          </li>

          <li>
            Active-manager rankings exclude
            former managers.
          </li>

          <li>
            Games against former managers count.
          </li>

          <li>
            Streaks may span consecutive seasons.
          </li>

          <li>
            Unverified records remain unpublished.
          </li>
        </ul>

        <p>
          This read-only dashboard does not
          retrieve Yahoo data, persist historical
          records or authorize publication.
          Fictional career demonstrations are
          not official records.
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
          href="/commissioner/career-statistics"
          className="button"
          prefetch={false}
        >
          CAREER STATISTICS DEMONSTRATION
        </Link>

        <Link
          href="/records"
          className="button"
          prefetch={false}
        >
          RECORD BOOK
        </Link>
      </div>
    </main>
  );
}

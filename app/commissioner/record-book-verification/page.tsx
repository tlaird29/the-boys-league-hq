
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
  ACTIVE_MANAGERS,
} from "../../../lib/league-managers";

import { getSeasonRecaps } from "../../season-recaps";
import { historicalDirectoryTarget, reviewHistoricalCollections } from "../../../lib/historical-collections-review";
import { getPublishedDocumentaryReadiness, loadAuthorizedSeasonArchive } from "../../../lib/published-documentary-service";
import { adaptPublishedSeasonArchive } from "../../../lib/published-season-presentation";
import { getAnnualAwardDatabaseAccess, readPublishedAnnualAwards } from "../../../lib/annual-award-database-service";
import { getHistoricalDatabaseRuntime } from "../../../lib/historical-database-runtime";
import { getManagerTrophyProfile, type ManagerTrophyArchiveLoader } from "../../../lib/manager-trophy-profile-provider";
import { reconcileLifetimeManagerTrophies } from "../../../lib/manager-lifetime-trophy-reconciliation";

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

  // Display/audit target only: the directory date does not verify a season,
  // authorize a rollover or make any historical records publishable.
  const now = new Date();
  const targetSeason = historicalDirectoryTarget(now);

  const records = publicationReview.allowed ? snapshot.records : null;
  const database = records ? getHistoricalDatabaseRuntime() : null;
  const loader = database?.trophyArchive;
  let archivePromise: ReturnType<ManagerTrophyArchiveLoader> | undefined;
  const loadTrophyArchive: ManagerTrophyArchiveLoader | undefined = loader
    ? () => (archivePromise ??= loader())
    : undefined;
  const collections = await reviewHistoricalCollections({
    seasons: getSeasonRecaps(now).map(recap => recap.year),
    managerIds: ACTIVE_MANAGERS.map(manager => manager.id),
    recordBookAllowed: publicationReview.allowed && records !== null,
    archiveReadEnabled: getPublishedDocumentaryReadiness().archiveReadEnabled,
    annualReadAllowed: getAnnualAwardDatabaseAccess().readAllowed,
    readArchive: async season => adaptPublishedSeasonArchive(
      await loadAuthorizedSeasonArchive(season), season
    ),
    readAnnual: readPublishedAnnualAwards,
    readTrophy: async managerId => reconcileLifetimeManagerTrophies(
      await getManagerTrophyProfile({
        records,
        managerId,
        lastCompletedSeason: snapshot.throughSeason ?? LEAGUE_START_YEAR - 1,
        publicationAuthorized: publicationReview.allowed,
        loadArchive: loadTrophyArchive,
      })
    ),
  });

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
          Directory-based audit target: {LEAGUE_START_YEAR}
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

      <section className="card" style={{ marginTop: 20 }}>
        <h2>Historical Collection Verification</h2>
        <p>
          Read-only availability from the existing authorized readers. Blocked means
          a read or publication-verification prerequisite is not met; unavailable means a verified projection could not
          be obtained (not necessarily an empty database). A directory entry alone
          does not establish a completed season.
        </p>
        <p><strong>Record Book:</strong> {collections.recordBook}</p>
        <h3>Season archives and annual awards</h3>
        <div style={{ overflowX: "auto" }}>
          <table style={{ width: "100%", textAlign: "left", lineHeight: 1.8 }}>
            <thead><tr><th scope="col">Season</th><th scope="col">Archive</th><th scope="col">Annual awards</th></tr></thead>
            <tbody>
              {collections.seasons.map(row => (
                <tr key={row.season}>
                  <th scope="row"><Link href={`/seasons/${row.season}`} prefetch={false}>{row.season}</Link></th>
                  <td>{row.archive}</td><td>{row.annualAwards}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        <h3>Manager lifetime trophy cases</h3>
        <div style={{ overflowX: "auto" }}>
          <table style={{ width: "100%", textAlign: "left", lineHeight: 1.8 }}>
            <thead><tr>
              <th scope="col">Manager</th><th scope="col">Championship</th>
              <th scope="col">Annual</th><th scope="col">Weekly</th>
              <th scope="col">Superlative</th><th scope="col">Lifetime</th>
            </tr></thead>
            <tbody>{collections.managers.map(row => (
              <tr key={row.managerId}>
                <th scope="row"><Link href={`/managers/${row.managerId}`} prefetch={false}>
                  {ACTIVE_MANAGERS.find(manager => manager.id === row.managerId)?.name ?? row.managerId}
                </Link></th>
                <td>{row.coverage.championship}</td><td>{row.coverage.annual}</td>
                <td>{row.coverage.weekly}</td><td>{row.coverage.superlative}</td>
                <td>{row.lifetime}</td>
              </tr>
            ))}</tbody>
          </table>
        </div>
        <p className="muted">
          Only reconciled and complete lifetime collections are marked available.
          Availability does not change approvals or authorize publication.
        </p>
        <div style={{ display: "flex", flexWrap: "wrap", gap: 12 }}>
          <Link href="/seasons" className="button" prefetch={false}>Season Archives</Link>
          <Link href="/awards" className="button" prefetch={false}>Awards</Link>
          <Link href="/rafters" className="button" prefetch={false}>Rafters</Link>
          <Link href="/managers" className="button" prefetch={false}>Managers</Link>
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

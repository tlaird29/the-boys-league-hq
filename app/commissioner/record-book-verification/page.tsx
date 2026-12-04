
import Link from "next/link";
import { commissioner } from "../../../lib/server-auth";
import { getLeagueDataSnapshot } from "../../../lib/league-data-provider";

export const dynamic = "force-dynamic";
export const revalidate = 0;

export const metadata = {
  title: "Record Book Verification | The Boys League HQ",
  robots: { index: false, follow: false },
};

export default async function RecordBookVerificationPage() {
  const user = await commissioner();

  if (!user) {
    return (
      <main className="shell">
        <h1>COMMISSIONER SIGN IN REQUIRED</h1>
        <Link href="/login" className="button">
          COMMISSIONER SIGN IN
        </Link>
      </main>
    );
  }

  const snapshot = await getLeagueDataSnapshot();

  const metrics = [
    ["Source", snapshot.source],
    ["Verified seasons", snapshot.seasonsVerified],
    ["Verified matchups", snapshot.matchupsVerified],
    ["Completed championships", snapshot.completedChampionships],
    ["Excluded consolation matchups", snapshot.excludedConsolationMatchups],
    ["Coverage", `${snapshot.coveragePercentage}%`],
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
              <div style={{ color: "#48d6a8", fontSize: 12 }}>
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

      <section className="card">
        <h2>Official Calculation Rules</h2>
        <ul>
          <li>Historical records begin in 2020.</li>
          <li>Regular-season matchups count.</li>
          <li>Championship-bracket matchups count.</li>
          <li>Consolation games are excluded.</li>
          <li>Active-manager rankings exclude former managers.</li>
          <li>Games against former managers count.</li>
          <li>Streaks may span consecutive seasons.</li>
          <li>Unverified records remain unpublished.</li>
        </ul>

        <p>
          This read-only dashboard does not retrieve
          Yahoo data, persist historical records,
          or authorize publication. Fictional career
          demonstrations are not official records.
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

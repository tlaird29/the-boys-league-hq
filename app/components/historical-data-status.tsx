
import type {
  LeagueDataSnapshot,
} from "../../lib/league-data-provider";

type Props = {
  snapshot: LeagueDataSnapshot;
};

export default function HistoricalDataStatus({
  snapshot,
}: Props) {
  const published =
    snapshot.status === "verified" &&
    snapshot.source === "yahoo" &&
    snapshot.verified === true &&
    snapshot.publicationAuthorized === true &&
    snapshot.coveragePercentage === 100 &&
    snapshot.records !== null;

  const metrics = [
    {
      label: "SEASONS VERIFIED",

      value: published
        ? String(snapshot.seasonsVerified)
        : "—",
    },
    {
      label: "OFFICIAL MATCHUPS",

      value: published
        ? snapshot.matchupsVerified.toLocaleString(
            "en-US"
          )
        : "—",
    },
    {
      label: "CHAMPIONSHIPS",

      value: published
        ? String(
            snapshot.completedChampionships
          )
        : "—",
    },
    {
      label: "HISTORICAL COVERAGE",

      value: published
        ? `${snapshot.coveragePercentage}%`
        : "PENDING",
    },
  ];

  return (
    <section
      aria-label="Historical data coverage"
      style={{
        background: "#14251f",
        border: "1px solid #355347",
        borderRadius: 16,
        padding: 24,
        margin: "24px 0",
        color: "#ffffff",
      }}
    >
      <div
        style={{
          color: "#48d6a8",
          fontSize: 11,
          fontWeight: 900,
          letterSpacing: 2,
        }}
      >
        THE BOYS • OFFICIAL LEAGUE HISTORY
      </div>

      <h2
        style={{
          fontSize: "clamp(22px, 4vw, 32px)",
          margin: "12px 0",
        }}
      >
        {published
          ? "VERIFIED LEAGUE RECORDS"
          : "BUILDING THE LEGACY"}
      </h2>

      <p
        style={{
          color: "#c5d4cd",
          fontSize: 14,
          lineHeight: 1.7,
          maxWidth: 850,
        }}
      >
        {published
          ? "Official records reflect verified " +
            "regular-season and championship " +
            "matchups beginning in 2020."
          : "The historical record book will " +
            "populate after official league data " +
            "has been verified and authorized " +
            "for publication."}
      </p>

      <div
        style={{
          display: "grid",
          gridTemplateColumns:
            "repeat(auto-fit, minmax(140px, 1fr))",
          gap: 12,
          marginTop: 20,
        }}
      >
        {metrics.map(metric => (
          <div
            key={metric.label}
            style={{
              background: "#20382d",
              border: "1px solid #355347",
              borderRadius: 10,
              padding: 16,
            }}
          >
            <div
              style={{
                color: "#a9c8b8",
                fontSize: 10,
                fontWeight: 800,
                letterSpacing: 1,
              }}
            >
              {metric.label}
            </div>

            <div
              style={{
                color: "#48d6a8",
                fontSize: 26,
                fontWeight: 900,
                marginTop: 8,
              }}
            >
              {metric.value}
            </div>
          </div>
        ))}
      </div>

      <div
        style={{
          borderTop: "1px solid #355347",
          marginTop: 20,
          paddingTop: 16,
          fontSize: 12,
          color: "#a9c8b8",
          lineHeight: 1.7,
        }}
      >
        EST. 2020 • Regular season and
        championship playoffs • Consolation
        games excluded
      </div>
    </section>
  );
}

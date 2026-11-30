import Link from "next/link";

import {
  getSeasonRecaps,
} from "../../season-recaps";

import WeeklyTrophyCollection
  from "../../components/weekly-trophy-collection";

import type {
  WeeklyTrophyEdition,
} from "../../../lib/weekly-trophy-collection";

export const dynamic = "force-dynamic";

export const metadata = {
  title: "Weekly Trophy Collections | The Boys League HQ",

  description:
    "The official weekly GOAT and BUM trophy collections, manager trophy histories and historical leaderboards.",
};

// Production retrieval remains disabled until
// archive access and publication are authorized.
//
// Never substitute fictional winners or
// unverified historical data.

const authorizedEditions:
  readonly WeeklyTrophyEdition[] = [];

export default function WeeklyTrophiesPage() {
  const recaps = getSeasonRecaps();

  const latestSeason = Math.max(
    2020,
    ...recaps.map(recap => recap.year)
  );

  const seasons = Array.from(
    {
      length: latestSeason - 2020 + 1,
    },
    (_, index) => 2020 + index
  );

  return (
    <main className="shell">
      <div className="kicker">
        THE BOYS LEAGUE HQ • EST. 2020
      </div>

      <section
        style={{
          background: "#f4f0e4",
          color: "#14251f",
          border: "1px solid #c6beac",
          borderRadius: 12,
          padding: "clamp(24px, 5vw, 48px)",
          marginTop: 16,
          textAlign: "center",
        }}
      >
        <div
          style={{
            fontSize: 11,
            fontWeight: 900,
            letterSpacing: 3,
            borderBottom: "1px solid #c6beac",
            paddingBottom: 16,
          }}
        >
          THE WEEKLY RECORD OF GREATNESS
          AND DISGRACE
        </div>

        <div
          aria-hidden="true"
          style={{
            fontSize: 48,
            marginTop: 24,
          }}
        >
          🐐 🏆 💀
        </div>

        <h1
          style={{
            fontFamily: "Georgia, serif",
            fontSize: "clamp(36px, 7vw, 70px)",
            lineHeight: 1.05,
            margin: "18px 0",
          }}
        >
          THE TROPHY ROOM
        </h1>

        <div
          style={{
            height: 5,
            borderTop: "2px solid #14251f",
            borderBottom: "1px solid #14251f",
            margin: "20px 0",
          }}
        />

        <p
          style={{
            fontFamily: "Georgia, serif",
            fontSize: 18,
            lineHeight: 1.8,
            maxWidth: 760,
            margin: "20px auto",
          }}
        >
          Every week, somebody earns bragging
          rights. Somebody else earns a permanent
          reminder that setting a lineup is
          apparently harder than it looks.
          This is where both legacies live.
        </p>

        <div
          style={{
            fontSize: 12,
            fontWeight: 900,
            letterSpacing: 1,
          }}
        >
          2020–{latestSeason}
          {" • "}
          OFFICIAL TEAM TROPHY COLLECTION
        </div>
      </section>

      <nav
        aria-label="Awards navigation"
        style={{
          display: "flex",
          flexWrap: "wrap",
          gap: 12,
          marginTop: 24,
        }}
      >
        <Link
          href="/awards"
          className="button"
        >
          Annual Awards
        </Link>

        <Link
          href="/awards/managers"
          className="button"
        >
          Manager Superlatives
        </Link>

        <Link
          href="/rafters"
          className="button"
        >
          Championship Rafters
        </Link>

        <Link
          href="/seasons"
          className="button"
        >
          Season Archives
        </Link>

        <Link
          href="/records"
          className="button"
        >
          All-Time Record Book
        </Link>
      </nav>

      <WeeklyTrophyCollection
        seasons={seasons}
        editions={authorizedEditions}
      />

      <div style={{ marginTop: 28 }}>
        <Link
          href="/"
          className="button"
        >
          🏠 League HQ
        </Link>
      </div>
    </main>
  );
}
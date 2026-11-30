import Link from "next/link";

import {
  getSeasonRecaps,
} from "../../season-recaps";

import ManagerSuperlativeCollection
  from "../../components/manager-superlative-collection";

import type {
  ManagerSuperlativeEdition,
} from "../../../lib/manager-superlative-collection";

export const dynamic = "force-dynamic";

export const metadata = {
  title:
    "Manager Superlatives | The Boys League HQ",

  description:
    "Official historical manager achievements, season records and fantasy football superlatives.",
};

// Production archive retrieval remains disabled
// until verified access and publication activation.
//
// Never display fictional historical winners.

const authorizedEditions:
  readonly ManagerSuperlativeEdition[] = [];

export default function ManagerSuperlativesPage() {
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
          THE OFFICIAL RECORD OF
          MANAGERIAL EXCELLENCE
        </div>

        <div
          aria-hidden="true"
          style={{
            fontSize: 48,
            marginTop: 24,
          }}
        >
          🏆 📊 💀
        </div>

        <h1
          style={{
            fontFamily: "Georgia, serif",
            fontSize: "clamp(36px, 7vw, 70px)",
            lineHeight: 1.05,
            margin: "18px 0",
          }}
        >
          MANAGER SUPERLATIVES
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
          Everybody has an explanation.
          Everybody has an excuse.
          Fortunately, the league has receipts.
          From dominant winning streaks to
          historically embarrassing performances,
          the numbers tell the entire story.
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
          12 OFFICIAL SUPERLATIVE CATEGORIES
        </div>
      </section>

      <nav
        aria-label="Manager superlative navigation"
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
          href="/awards/weekly"
          className="button"
        >
          Weekly Trophy Room
        </Link>

        <Link
          href="/records"
          className="button"
        >
          All-Time Record Book
        </Link>

        <Link
          href="/seasons"
          className="button"
        >
          Season Archives
        </Link>

        <Link
          href="/rafters"
          className="button"
        >
          Championship Rafters
        </Link>
      </nav>

      <ManagerSuperlativeCollection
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
import Link from "next/link";

import {
  getSeasonRecaps,
} from "../../season-recaps";

import PlayerSuperlativeCollection
  from "../../components/player-superlative-collection";

import {
  PLAYER_SUPERLATIVE_CATEGORIES,
  type PlayerSuperlativeEdition,
} from "../../../lib/player-superlative-collection";

export const dynamic = "force-dynamic";

export const metadata = {
  title:
    "Player Superlatives | The Boys League HQ",

  description:
    "Official historical fantasy player achievements, positional scoring leaders and championship playoff performances.",
};

// Production retrieval remains disabled.
//
// Only verified and authorized historical
// editions may be supplied during activation.

const authorizedEditions:
  readonly PlayerSuperlativeEdition[] = [];

export default function PlayerSuperlativesPage() {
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

  const destinations = [
    {
      href: "/awards",
      name: "Annual Awards",
    },
    {
      href: "/awards/weekly",
      name: "Weekly Trophy Room",
    },
    {
      href: "/awards/managers",
      name: "Manager Superlatives",
    },
    {
      href: "/records",
      name: "All-Time Record Book",
    },
    {
      href: "/seasons",
      name: "Season Archives",
    },
    {
      href: "/rafters",
      name: "Championship Rafters",
    },
  ];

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
          INDIVIDUAL FANTASY GREATNESS
        </div>

        <div
          aria-hidden="true"
          style={{
            fontSize: 48,
            marginTop: 24,
          }}
        >
          🏈 🏆 🔥
        </div>

        <h1
          style={{
            fontFamily: "Georgia, serif",
            fontSize: "clamp(36px, 7vw, 70px)",
            lineHeight: 1.05,
            margin: "18px 0",
          }}
        >
          PLAYER SUPERLATIVES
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
          Behind every championship run
          is somebody who carried the roster.
          Behind every questionable trade
          is somebody who probably should
          have stayed put. These are the
          players who actually delivered
          when their fantasy teams needed them.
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
          {PLAYER_SUPERLATIVE_CATEGORIES.length}
          {" OFFICIAL PLAYER SUPERLATIVES"}
        </div>
      </section>

      <nav
        aria-label="Player superlative navigation"
        style={{
          display: "flex",
          flexWrap: "wrap",
          gap: 12,
          marginTop: 24,
        }}
      >
        {destinations.map(destination => (
          <Link
            key={destination.href}
            href={destination.href}
            className="button"
          >
            {destination.name}
          </Link>
        ))}
      </nav>

      <PlayerSuperlativeCollection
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
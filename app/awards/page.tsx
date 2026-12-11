import Link from "next/link";

import {
  getSeasonRecaps,
} from "../season-recaps";

import AnnualAwardsCollection
  from "../components/annual-awards-collection";

import {
  readPublishedAnnualAwards,
} from "../../lib/annual-award-database-service";

import {
  SEASON_AWARD_DEFINITIONS,
} from "../../lib/season-award-types";

export const dynamic = "force-dynamic";

export default async function AwardsPage() {
  const recaps = getSeasonRecaps();

  const authorizedEditions =
    await readPublishedAnnualAwards();

  const automaticCount =
    SEASON_AWARD_DEFINITIONS.filter(
      award => award.method === "automatic"
    ).length;

  const reviewCount =
    SEASON_AWARD_DEFINITIONS.filter(
      award => award.method === "review"
    ).length;

  const earliestSeason = 2020;

  const latestSeason = Math.max(
    2020,
    ...recaps.map(recap => recap.year)
  );

  const destinations = [
    {
      href: "/awards/weekly",
      kicker: "WEEKLY LEAGUE HISTORY",
      title: "🐐 THE TROPHY ROOM 💀",
      description:
        "Explore weekly GOAT and BUM trophies, individual manager collections, historical scoring performances and all-time trophy leaderboards.",
      button: "ENTER THE TROPHY ROOM →",
    },
    {
      href: "/awards/managers",
      kicker: "THE NUMBERS DO NOT LIE",
      title: "🏆 MANAGER SUPERLATIVES",
      description:
        "Explore all 12 official manager superlatives, dominant streaks, scoring records, schedule difficulty and historical achievements.",
      button: "EXPLORE MANAGER RECORDS →",
    },
    {
      href: "/awards/players",
      kicker: "THE PLAYERS WHO DELIVERED",
      title: "🏈 PLAYER SUPERLATIVES",
      description:
        "Explore all 10 official player superlatives, positional scoring leaders, historic weekly performances, playoff production and fantasy manager attribution.",
      button: "EXPLORE PLAYER RECORDS →",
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
          color: "#211f19",
          border: "1px solid #c6beac",
          borderRadius: 12,
          padding: "clamp(22px, 5vw, 48px)",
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
            paddingBottom: 14,
          }}
        >
          THE OFFICIAL RECORD OF GREATNESS
          AND DISAPPOINTMENT
        </div>

        <h1
          style={{
            fontFamily: "Georgia, serif",
            fontSize: "clamp(38px, 7vw, 76px)",
            lineHeight: 1,
            margin: "28px 0 16px",
            color: "#14251f",
          }}
        >
          THE ANNUAL AWARDS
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
          Championships are celebrated.
          Legends are remembered.
          Terrible decisions are documented
          for future generations.
          Every season earns its place
          in league history.
        </p>

        <div
          style={{
            display: "flex",
            justifyContent: "center",
            flexWrap: "wrap",
            gap: 10,
            marginTop: 24,
          }}
        >
          {[
            `${earliestSeason}–${latestSeason}`,
            `${SEASON_AWARD_DEFINITIONS.length} AWARD CATEGORIES`,
            `${automaticCount} STATISTICAL AWARDS`,
            `${reviewCount} REVIEWED AWARDS`,
          ].map(label => (
            <span
              key={label}
              style={{
                background: "#14251f",
                color: "#ffffff",
                padding: "9px 14px",
                borderRadius: 5,
                fontSize: 11,
                fontWeight: 900,
                letterSpacing: 0.6,
              }}
            >
              {label}
            </span>
          ))}
        </div>
      </section>

      <section
        aria-label="Historical awards collections"
        style={{
          display: "grid",
          gridTemplateColumns:
            "repeat(auto-fit, minmax(min(100%, 300px), 1fr))",
          gap: 18,
          marginTop: 24,
        }}
      >
        {destinations.map(destination => (
          <article
            key={destination.href}
            style={{
              background:
                "linear-gradient(135deg, #263d32, #14251f)",
              color: "#ffffff",
              border: "1px solid #c9a64b",
              borderRadius: 12,
              padding: "clamp(22px, 4vw, 34px)",
              display: "flex",
              flexDirection: "column",
              alignItems: "flex-start",
            }}
          >
            <div
              style={{
                color: "#e9c875",
                fontSize: 11,
                fontWeight: 900,
                letterSpacing: 2,
              }}
            >
              {destination.kicker}
            </div>

            <h2
              style={{
                fontFamily: "Georgia, serif",
                fontSize: 30,
                margin: "12px 0",
              }}
            >
              {destination.title}
            </h2>

            <p
              style={{
                color: "#dce7df",
                fontSize: 14,
                lineHeight: 1.8,
                flex: 1,
              }}
            >
              {destination.description}
            </p>

            <Link
              href={destination.href}
              style={{
                background: "#48d6a8",
                color: "#14251f",
                padding: "14px 22px",
                borderRadius: 6,
                fontWeight: 900,
                fontSize: 14,
                textDecoration: "none",
                textAlign: "center",
                marginTop: 14,
              }}
            >
              {destination.button}
            </Link>
          </article>
        ))}
      </section>

      <AnnualAwardsCollection
        recaps={recaps}
        editions={authorizedEditions}
      />

      <section
        className="card"
        style={{ marginTop: 36 }}
      >
        <div className="label">
          THE OFFICIAL RULEBOOK
        </div>

        <h2>
          HOW GREATNESS IS DETERMINED
        </h2>

        <div
          style={{
            display: "grid",
            gridTemplateColumns:
              "repeat(auto-fit, minmax(min(100%, 240px), 1fr))",
            gap: 16,
            marginTop: 20,
          }}
        >
          <div
            style={{
              background: "#edf5f0",
              color: "#14251f",
              padding: 22,
              borderRadius: 10,
            }}
          >
            <div
              style={{
                fontSize: 38,
                fontWeight: 900,
                color: "#197655",
              }}
            >
              {automaticCount}
            </div>

            <h3>STATISTICAL AWARDS</h3>

            <p style={{ lineHeight: 1.8 }}>
              Determined from verified season
              results, official standings,
              team scoring and weekly
              trophy totals.
            </p>
          </div>

          <div
            style={{
              background: "#f4f0e4",
              color: "#211f19",
              padding: 22,
              borderRadius: 10,
            }}
          >
            <div
              style={{
                fontSize: 38,
                fontWeight: 900,
                color: "#8b6b26",
              }}
            >
              {reviewCount}
            </div>

            <h3>REVIEWED AWARDS</h3>

            <p style={{ lineHeight: 1.8 }}>
              Determined using supporting
              evidence, player impact,
              management decisions and
              commissioner approval.
            </p>
          </div>
        </div>

        <div
          style={{
            display: "grid",
            gridTemplateColumns:
              "repeat(auto-fit, minmax(min(100%, 260px), 1fr))",
            gap: 16,
            marginTop: 20,
          }}
        >
          <div
            style={{
              background: "#14251f",
              color: "#ffffff",
              padding: 22,
              borderRadius: 10,
              border: "1px solid #c9a64b",
            }}
          >
            <h3>🐐 GOAT TROPHY RULES</h3>

            <p style={{ lineHeight: 1.8 }}>
              GOAT of the Week belongs to
              the highest-scoring fantasy
              team in an eligible week.
            </p>

            <p style={{ lineHeight: 1.8 }}>
              GOAT of the Year belongs to
              the team with the most
              regular-season GOAT of the
              Week trophies.
            </p>
          </div>

          <div
            style={{
              background: "#301d1d",
              color: "#ffffff",
              padding: 22,
              borderRadius: 10,
              border: "1px solid #a43737",
            }}
          >
            <h3>💀 BUM TROPHY RULES</h3>

            <p style={{ lineHeight: 1.8 }}>
              BUM of the Week belongs to
              the lowest-scoring fantasy
              team in an eligible week.
            </p>

            <p style={{ lineHeight: 1.8 }}>
              BUM of the Year belongs to
              the team with the most
              regular-season BUM of the
              Week trophies.
            </p>
          </div>
        </div>

        <div
          className="muted"
          style={{
            fontSize: 13,
            lineHeight: 1.8,
            marginTop: 22,
          }}
        >
          <p>
            Playoff GOAT and BUM trophies
            are recorded separately and
            do not contribute to annual
            GOAT or BUM trophy totals.
          </p>

          <p>
            Other statistical awards may
            include official championship
            playoff scoring according to
            their individual definitions.
            Consolation games are excluded.
          </p>

          <p>
            Tied statistical results may
            produce shared award recipients.
            Historical team names and
            original season participants
            are preserved.
          </p>

          <p>
            Individual player superlatives
            are calculated separately using
            verified starting-lineup
            contributions. They do not
            replace weekly team GOAT or
            BUM trophies.
          </p>

          <p>
            Awards remain unpublished until
            completed-season evidence and
            publication authorization have
            been verified.
          </p>
        </div>
      </section>

      <div
        style={{
          display: "flex",
          flexWrap: "wrap",
          gap: 12,
          marginTop: 28,
        }}
      >
        <Link
          href="/awards/weekly"
          className="button"
        >
          Weekly Trophy Room
        </Link>

        <Link
          href="/awards/managers"
          className="button"
        >
          Manager Superlatives
        </Link>

        <Link
          href="/awards/players"
          className="button"
        >
          Player Superlatives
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

        <Link
          href="/records"
          className="button"
        >
          All-Time Record Book
        </Link>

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

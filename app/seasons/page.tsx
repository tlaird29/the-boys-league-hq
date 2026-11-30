import Link from "next/link";

import {
  getSeasonRecaps,
  FIRST_SEASON,
} from "../season-recaps";

import HistoricalSeasonDirectory
  from "../components/historical-season-directory";

export const dynamic = "force-dynamic";

export const metadata = {
  title:
    "Season Archives | The Boys League HQ",

  description:
    "Explore every season of The Boys Fantasy Football League, including historical standings, championship results, awards and documentaries.",
};

export default function SeasonsPage() {
  const recaps = getSeasonRecaps();

  const latest = recaps[0];

  const collections = [
    {
      href: "/awards",
      icon: "🏆",
      title: "ANNUAL AWARDS",
      description:
        "The official season honors and Hall of Shame.",
    },
    {
      href: "/awards/weekly",
      icon: "🐐",
      title: "WEEKLY TROPHY ROOM",
      description:
        "Weekly team GOAT and BUM trophies.",
    },
    {
      href: "/awards/managers",
      icon: "👑",
      title: "MANAGER SUPERLATIVES",
      description:
        "The league's greatest managerial achievements.",
    },
    {
      href: "/awards/players",
      icon: "🏈",
      title: "PLAYER SUPERLATIVES",
      description:
        "Historical individual starting-lineup achievements.",
    },
    {
      href: "/rafters",
      icon: "🏅",
      title: "CHAMPIONSHIP RAFTERS",
      description:
        "The champions who earned their place in history.",
    },
    {
      href: "/records",
      icon: "📚",
      title: "ALL-TIME RECORD BOOK",
      description:
        "Lifetime records and historic league performances.",
    },
    {
      href: "/newsletters",
      icon: "📰",
      title: "NEWSPAPER ARCHIVE",
      description:
        "Revisit the weekly stories that defined the league.",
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
          THE OFFICIAL HISTORY OF THE BOYS
        </div>

        <div
          aria-hidden="true"
          style={{
            fontSize: 48,
            marginTop: 24,
          }}
        >
          📚 🏆 🏈
        </div>

        <h1
          style={{
            fontFamily: "Georgia, serif",
            fontSize: "clamp(36px, 7vw, 76px)",
            lineHeight: 1.05,
            margin: "18px 0",
          }}
        >
          SEASON ARCHIVES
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
          Every championship.
          Every heartbreak.
          Every trade that aged like milk.
          The history of The Boys is
          preserved one season at a time.
        </p>

        <div
          style={{
            fontSize: 12,
            fontWeight: 900,
            letterSpacing: 1,
          }}
        >
          {FIRST_SEASON}–{latest.year}
          {" • "}
          {recaps.length} SEASONS
          {" • ONE LEGACY"}
        </div>
      </section>

      <section
        style={{
          background: "#14251f",
          color: "#ffffff",
          border: "1px solid #c9a64b",
          borderRadius: 12,
          padding: "clamp(24px, 5vw, 40px)",
          marginTop: 24,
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
          THE LATEST CHAPTER
        </div>

        <h2
          style={{
            fontFamily: "Georgia, serif",
            fontSize: "clamp(32px, 6vw, 56px)",
            margin: "16px 0",
          }}
        >
          {latest.year} SEASON
        </h2>

        <p
          style={{
            color: "#dce7df",
            lineHeight: 1.8,
          }}
        >
          {latest.tagline}
        </p>

        <p
          style={{
            color: "#dce7df",
            fontSize: 13,
            lineHeight: 1.7,
          }}
        >
          Official results become available
          following historical verification
          and publication authorization.
        </p>

        <Link
          href={`/seasons/${latest.year}`}
          style={{
            display: "inline-block",
            background: "#48d6a8",
            color: "#14251f",
            padding: "14px 22px",
            borderRadius: 6,
            fontWeight: 900,
            textDecoration: "none",
            marginTop: 14,
          }}
        >
          EXPLORE {latest.year} →
        </Link>
      </section>

      <HistoricalSeasonDirectory
        recaps={recaps}
      />

      <section
        aria-label="Historical collections"
        style={{ marginTop: 36 }}
      >
        <div className="label">
          THE LEAGUE LEGACY
        </div>

        <h2
          style={{
            fontFamily: "Georgia, serif",
            fontSize: "clamp(28px, 4vw, 44px)",
            margin: "12px 0 24px",
          }}
        >
          EXPLORE THE COLLECTIONS
        </h2>

        <div
          style={{
            display: "grid",
            gridTemplateColumns:
              "repeat(auto-fit, minmax(min(100%, 260px), 1fr))",
            gap: 18,
          }}
        >
          {collections.map(collection => (
            <article
              key={collection.href}
              style={{
                display: "flex",
                flexDirection: "column",
                background: "#14251f",
                color: "#ffffff",
                border: "1px solid #476055",
                borderTop: "3px solid #c9a64b",
                borderRadius: 10,
                padding: 24,
                minWidth: 0,
              }}
            >
              <div
                aria-hidden="true"
                style={{ fontSize: 36 }}
              >
                {collection.icon}
              </div>

              <h3
                style={{
                  fontFamily: "Georgia, serif",
                  fontSize: 24,
                  margin: "14px 0",
                }}
              >
                {collection.title}
              </h3>

              <p
                style={{
                  color: "#dce7df",
                  fontSize: 14,
                  lineHeight: 1.7,
                  flex: 1,
                }}
              >
                {collection.description}
              </p>

              <Link
                href={collection.href}
                style={{
                  display: "inline-block",
                  background: "#48d6a8",
                  color: "#14251f",
                  padding: "12px 16px",
                  borderRadius: 6,
                  fontWeight: 900,
                  fontSize: 13,
                  textDecoration: "none",
                  marginTop: 14,
                  textAlign: "center",
                }}
              >
                EXPLORE {collection.title} →
              </Link>
            </article>
          ))}
        </div>
      </section>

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
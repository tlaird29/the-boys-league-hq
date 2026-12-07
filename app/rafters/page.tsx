
import Link from "next/link";

import ChampionshipBanner, {
  type Championship,
} from "../components/championship-banner";

import {
  getLeagueDataSnapshot,
  getPublishableLeagueRecords,
} from "../../lib/league-data-provider";

import {
  LEAGUE_START_YEAR,
} from "../../lib/league-managers";

import {
  getSeasonRecaps,
} from "../season-recaps";

export const dynamic = "force-dynamic";

function StadiumBackdrop() {
  return (
    <svg
      viewBox="0 0 1400 900"
      preserveAspectRatio="xMidYMin slice"
      aria-hidden="true"
      style={{
        position: "absolute",
        inset: 0,
        width: "100%",
        height: "100%",
        pointerEvents: "none",
      }}
    >
      <defs>
        <linearGradient
          id="stadium-roof"
          x1="0"
          y1="0"
          x2="0"
          y2="1"
        >
          <stop stopColor="#030705" />
          <stop
            offset=".5"
            stopColor="#20352b"
          />
          <stop
            offset="1"
            stopColor="#060e09"
          />
        </linearGradient>

        <radialGradient id="stadium-glow">
          <stop
            stopColor="#b4ead9"
            stopOpacity=".22"
          />
          <stop
            offset="1"
            stopColor="#b4ead9"
            stopOpacity="0"
          />
        </radialGradient>

        <linearGradient
          id="stadium-light"
          x1="0"
          y1="0"
          x2="0"
          y2="1"
        >
          <stop
            stopColor="#e0fff0"
            stopOpacity=".2"
          />
          <stop
            offset="1"
            stopColor="#e0fff0"
            stopOpacity="0"
          />
        </linearGradient>
      </defs>

      <rect
        width="1400"
        height="900"
        fill="url(#stadium-roof)"
      />

      {Array.from(
        { length: 15 },
        (_, i) => (
          <g key={i}>
            <path
              d={`M${i * 110 - 70} 0 L700 290 L${i * 110 + 10} 0`}
              stroke="#405249"
              strokeWidth="5"
              fill="none"
              opacity=".55"
            />
          </g>
        )
      )}

      <path
        d="M-50 100 Q700 -65 1450 100"
        stroke="#637269"
        strokeWidth="12"
        fill="none"
      />

      <path
        d="M-50 160 Q700 -5 1450 160"
        stroke="#46574d"
        strokeWidth="10"
        fill="none"
      />

      {Array.from(
        { length: 25 },
        (_, i) => {
          const x = i * 60 - 30;

          const y =
            100 -
            82 *
              Math.sin(
                (i / 24) * Math.PI
              );

          return (
            <path
              key={i}
              d={`M${x} ${y} l60 60 v-60`}
              stroke="#4c5d53"
              strokeWidth="4"
              fill="none"
            />
          );
        }
      )}

      <ellipse
        cx="700"
        cy="390"
        rx="690"
        ry="430"
        fill="url(#stadium-glow)"
      />

      {[100, 400, 700, 1000, 1300].map(
        x => (
          <g key={x}>
            <path
              d={`M${x - 20} 180 H${x + 20} L${x + 190} 730 H${x - 190} Z`}
              fill="url(#stadium-light)"
            />

            <rect
              x={x - 20}
              y="171"
              width="40"
              height="9"
              rx="3"
              fill="#d9f6e8"
            />
          </g>
        )
      )}

      {Array.from(
        { length: 7 },
        (_, i) => (
          <path
            key={i}
            d={`M-50 ${650 + i * 35} Q700 ${790 + i * 22} 1450 ${650 + i * 35}`}
            stroke="#34473c"
            strokeWidth="5"
            fill="none"
            opacity=".35"
          />
        )
      )}
    </svg>
  );
}

export default async function RaftersPage() {
  const snapshot =
    await getLeagueDataSnapshot();

  const records =
    getPublishableLeagueRecords(
      snapshot
    );

  const verifiedChampions =
    records?.championshipHistory.rafters ??
    [];

  const years = [
    ...new Set(
      getSeasonRecaps()
        .map(season => season.year)
        .filter(
          year =>
            year >= LEAGUE_START_YEAR
        )
    ),
  ].sort((a, b) => a - b);

  const championships:
    Championship[] =
    years.map(year => {
      const champion =
        verifiedChampions.find(
          entry => entry.year === year
        );

      return {
        year,

        teamName:
          champion?.teamName ?? null,

        managerName:
          champion?.managerName ?? null,
      };
    });

  const confirmedCount =
    championships.filter(
      championship =>
        championship.teamName &&
        championship.managerName
    ).length;

  return (
    <main
      style={{
        maxWidth: 1500,
        margin: "auto",
        padding: "20px 14px 40px",
      }}
    >
      <section
        style={{
          position: "relative",
          isolation: "isolate",
          overflow: "hidden",
          borderRadius: 20,
          background: "#09130f",
          border: "1px solid #31483b",
          boxShadow: "0 20px 50px #0003",
          color: "#f5f7f5",
          minHeight: 650,
          padding: "85px 24px 35px",
        }}
      >
        <StadiumBackdrop />

        <div
          style={{
            position: "relative",
            textAlign: "center",
            marginBottom: 45,
          }}
        >
          <div
            style={{
              color: "#48d6a8",
              fontSize: 12,
              fontWeight: 800,
              letterSpacing: 5,
            }}
          >
            THE BOYS • EST. 2020
          </div>

          <h1
            style={{
              fontSize:
                "clamp(42px, 7vw, 96px)",
              lineHeight: 0.95,
              margin: "16px 0",
              textShadow: "0 5px 18px #000a",
            }}
          >
            CHAMPIONSHIP
            <br />
            RAFTERS
          </h1>

          <p
            style={{
              color: "#b4ead9",
              fontSize: 14,
              letterSpacing: 1,
              lineHeight: 1.6,
            }}
          >
            Legends are made on Sundays.
            <br />
            Championships live forever.
          </p>

          <div
            style={{
              marginTop: 24,
              display: "inline-block",
              padding: "10px 18px",
              border:
                "1px solid #b4ead944",
              borderRadius: 999,
              color: "#e3c77d",
              fontSize: 11,
              fontWeight: 800,
              letterSpacing: 1.5,
            }}
          >
            {records
              ? `${confirmedCount} VERIFIED CHAMPIONSHIPS`
              : "HISTORICAL VERIFICATION PENDING"}
          </div>
        </div>

        <div
          style={{
            position: "relative",
            borderTop:
              "8px solid #67766d",
            boxShadow:
              "0 -3px 0 #293b31, 0 5px 8px #0008",
            display: "grid",
            gridTemplateColumns:
              "repeat(auto-fit, minmax(min(100%, 185px), 1fr))",
            justifyItems: "center",
            alignItems: "start",
            gap: "28px 20px",
            padding: "0 8px 30px",
          }}
        >
          {championships.map(
            championship => (
              <ChampionshipBanner
                key={championship.year}
                championship={championship}
              />
            )
          )}
        </div>

        <div
          style={{
            position: "relative",
            textAlign: "center",
            borderTop:
              "1px solid #b4ead933",
            paddingTop: 25,
            marginTop: 25,
          }}
        >
          <div
            style={{
              color: "#e3c77d",
              fontSize: 22,
              letterSpacing: 10,
            }}
          >
            ★ ★ ★
          </div>

          <h2
            style={{
              marginTop: 10,
              color: "#b4ead9",
              letterSpacing: 3,
            }}
          >
            IMMORTALIZED IN THE RAFTERS
          </h2>

          <p
            style={{
              fontSize: 12,
              color: "#a9bcb1",
              lineHeight: 1.7,
            }}
          >
            Every season. Every champion.
            Every legacy.
            <br />

            Championship names are
            displayed only after official
            verification and authorization.
          </p>
        </div>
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
          href="/"
          className="button"
        >
          Back to Dashboard
        </Link>

        <Link
          href="/records"
          className="button"
        >
          Championship Records
        </Link>

        <Link
          href="/seasons"
          className="button"
        >
          Season Archives
        </Link>
      </div>
    </main>
  );
}

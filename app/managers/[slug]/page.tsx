
import Link from "next/link";
import { notFound } from "next/navigation";

import {
  ACTIVE_MANAGERS,
  LEAGUE_START_YEAR,
  findManagerById,
} from "../../../lib/league-managers";

import "../manager-profiles.css";

type Props = {
  params: Promise<{ slug: string }>;
};

const careerStats = [
  "Lifetime Wins",
  "Lifetime Losses",
  "Lifetime Win %",
  "Seasons Played",
  "Regular-Season Record",
  "Playoff Record",
  "Playoff Wins",
  "Championships",
  "Championship Appearances",
  "Playoff Appearances",
  "Lifetime Points For",
  "Lifetime Points Against",
  "Point Differential",
  "Average Points Per Game",
  "Longest Winning Streak",
  "Longest Losing Streak",
];

const ARCHIVE_TARGET_YEAR = 2026;

export function generateStaticParams() {
  return ACTIVE_MANAGERS.map(manager => ({
    slug: manager.id,
  }));
}

export async function generateMetadata({
  params,
}: Props) {
  const { slug } = await params;
  const manager = findManagerById(slug);

  return {
    title: manager
      ? `${manager.name} | The Boys League HQ`
      : "Manager Profile | The Boys League HQ",
  };
}

export default async function ManagerProfile({
  params,
}: Props) {
  const { slug } = await params;

  const manager = findManagerById(slug);

  if (!manager) {
    notFound();
  }

  const index = ACTIVE_MANAGERS.findIndex(
    item => item.id === manager.id
  );

  const previous =
    ACTIVE_MANAGERS[
      (index - 1 + ACTIVE_MANAGERS.length) %
      ACTIVE_MANAGERS.length
    ];

  const next =
    ACTIVE_MANAGERS[
      (index + 1) % ACTIVE_MANAGERS.length
    ];

  const opponents = ACTIVE_MANAGERS.filter(
    item => item.id !== manager.id
  );

  const initials = manager.name
    .split(" ")
    .map(part => part[0])
    .join("");

  const years = Array.from(
    {
      length:
        ARCHIVE_TARGET_YEAR -
        LEAGUE_START_YEAR + 1,
    },
    (_, offset) =>
      ARCHIVE_TARGET_YEAR - offset
  );

  return (
    <main className="shell manager-experience">
      <nav
        className="manager-breadcrumb"
        aria-label="Breadcrumb"
      >
        <Link href="/">League HQ</Link>
        <span>/</span>
        <Link href="/managers">Managers</Link>
        <span>/</span>
        <span>{manager.name}</span>
      </nav>

      <section className="manager-hero">
        <div className="manager-eyebrow">
          THE BOYS • MANAGER LEGACY
        </div>

        <div className="manager-profile-heading">
          <div className="manager-avatar large">
            {initials}
          </div>

          <div>
            <div className="manager-eyebrow">
              {manager.commissioner
                ? "LEAGUE COMMISSIONER"
                : "ACTIVE MANAGER"}
            </div>

            <h1>{manager.name}</h1>

            <p>
              The Boys Fantasy Football League
            </p>
          </div>
        </div>

        <div className="manager-metrics">
          <div>
            <span>CAREER WINS</span>
            <strong>—</strong>
          </div>

          <div>
            <span>CHAMPIONSHIPS</span>
            <strong>—</strong>
          </div>

          <div>
            <span>WIN PERCENTAGE</span>
            <strong>—</strong>
          </div>
        </div>

        <p className="manager-status-note">
          Official career statistics are awaiting
          verified and authorized historical data.
        </p>
      </section>

      <nav
        className="manager-section-nav"
        aria-label="Profile sections"
      >
        <a href="#career">Career Statistics</a>
        <a href="#trophies">Trophy Case</a>
        <a href="#history">Season History</a>
        <a href="#opponents">Rivalries</a>
      </nav>

      <section
        className="card manager-section"
        id="career"
      >
        <div className="label">
          THE CAREER NUMBERS
        </div>

        <h2>LIFETIME STATISTICS</h2>

        <p className="muted">
          Regular-season and championship-bracket
          games count toward official career
          statistics. Consolation games are excluded.
        </p>

        <details className="manager-details">
          <summary>
            View all career statistical categories
          </summary>

          <div className="manager-stat-grid">
            {careerStats.map(stat => (
              <div
                key={stat}
                className="manager-stat"
              >
                <span>{stat}</span>
                <strong>—</strong>
              </div>
            ))}
          </div>
        </details>

        <Link
          href="/records"
          className="button"
        >
          Explore the Record Book
        </Link>
      </section>

      <section
        className="card manager-section"
        id="trophies"
      >
        <div className="label">
          THE TROPHY CASE
        </div>

        <h2>THE HARDWARE</h2>

        <div className="manager-trophy-grid">
          {[
            ["🏆", "Championships"],
            ["🥈", "Runner-Up Finishes"],
            ["🐐", "GOAT Awards"],
            ["📋", "BUM Awards"],
          ].map(([symbol, label]) => (
            <div
              className="manager-trophy"
              key={label}
            >
              <span aria-hidden="true">
                {symbol}
              </span>

              <strong>—</strong>

              <div>{label}</div>
            </div>
          ))}
        </div>

        <p className="muted">
          Trophy totals have not yet been verified.
          A dash does not represent zero awards.
        </p>

        <div className="manager-actions">
          <Link
            href="/rafters"
            className="button"
          >
            Championship Rafters
          </Link>

          <Link
            href="/awards"
            className="button"
          >
            League Awards
          </Link>
        </div>
      </section>

      <section
        className="card manager-section"
        id="history"
      >
        <div className="label">
          YEAR BY YEAR
        </div>

        <h2>SEASON HISTORY</h2>

        <p className="muted">
          Browse the league&apos;s historical seasons.
          Individual participation and results
          remain subject to verification.
        </p>

        <div className="manager-year-grid">
          {years.map(year => (
            <div
              className="manager-year"
              key={year}
            >
              <strong>{year}</strong>
              <span>League season</span>
            </div>
          ))}
        </div>

        <Link
          href="/seasons"
          className="button"
        >
          Explore Season Archives
        </Link>
      </section>

      <section
        className="card manager-section"
        id="opponents"
      >
        <div className="label">
          KNOW YOUR OPPONENT
        </div>

        <h2>THE RIVALRY NETWORK</h2>

        <p className="muted">
          Explore the other nine active managers.
          Head-to-head results will appear after
          historical verification.
        </p>

        <div className="manager-opponent-grid">
          {opponents.map(opponent => (
            <Link
              className="manager-opponent"
              key={opponent.id}
              href={`/managers/${opponent.id}`}
            >
              <span>{opponent.name}</span>
              <span aria-hidden="true">→</span>
            </Link>
          ))}
        </div>

        <Link
          href="/rivalries"
          className="button"
        >
          League Rivalries
        </Link>
      </section>

      <nav
        className="manager-profile-pagination"
        aria-label="Browse manager profiles"
      >
        <Link
          href={`/managers/${previous.id}`}
        >
          <span>← PREVIOUS MANAGER</span>
          <strong>{previous.name}</strong>
        </Link>

        <Link
          href={`/managers/${next.id}`}
        >
          <span>NEXT MANAGER →</span>
          <strong>{next.name}</strong>
        </Link>
      </nav>

      <div className="manager-actions">
        <Link
          href="/managers"
          className="button"
        >
          All Managers
        </Link>

        <Link href="/" className="button">
          League HQ
        </Link>
      </div>
    </main>
  );
}

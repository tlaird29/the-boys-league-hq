
import Link from "next/link";
import { notFound } from "next/navigation";

import {
  ACTIVE_MANAGERS,
  LEAGUE_START_YEAR,
  findManagerById,
} from "../../../lib/league-managers";

import {
  getLeagueDataSnapshot,
  getPublishableLeagueRecords,
} from "../../../lib/league-data-provider";

import {
  getManagerProfileStatistics,
} from "../../../lib/manager-profile-statistics";

import "../manager-profiles.css";
import "../manager-career-integration.css";

export const dynamic = "force-dynamic";

type Props = {
  params: Promise<{ slug: string }>;
};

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

  const snapshot =
    await getLeagueDataSnapshot();

  const records =
    getPublishableLeagueRecords(snapshot);

  const profile =
    getManagerProfileStatistics(
      records,
      manager.id
    );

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

  const targetYear =
    records && snapshot.throughSeason
      ? Math.max(
          ARCHIVE_TARGET_YEAR,
          snapshot.throughSeason
        )
      : ARCHIVE_TARGET_YEAR;

  const years = Array.from(
    {
      length:
        targetYear -
        LEAGUE_START_YEAR + 1,
    },
    (_, offset) =>
      targetYear - offset
  );

  const trophies = [
    {
      symbol: "🏆",
      label: "Championships",
      value: profile.championships,
    },
    {
      symbol: "🥈",
      label: "Runner-Up Finishes",
      value: profile.runnerUpFinishes,
    },
    {
      symbol: "🐐",
      label: "GOAT Awards",
      value: "—",
    },
    {
      symbol: "📋",
      label: "BUM Awards",
      value: "—",
    },
  ];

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
            <strong>{profile.wins}</strong>
          </div>

          <div>
            <span>CHAMPIONSHIPS</span>
            <strong>
              {profile.championships}
            </strong>
          </div>

          <div>
            <span>WIN PERCENTAGE</span>
            <strong>
              {profile.winPercentage}
            </strong>
          </div>

        </div>

        <div className="manager-publication-status">

          <span
            className={
              profile.available
                ? "manager-data-dot ready"
                : "manager-data-dot"
            }
          />

          {profile.available
            ? "Official published career statistics"
            : "Career statistics awaiting authorized publication"}

        </div>

        <p className="manager-status-note">
          {profile.available
            ? `Verified historical coverage through ${snapshot.throughSeason}.`
            : "Unavailable statistics are displayed as dashes, not zeroes."}
        </p>

      </section>

      <nav
        className="manager-section-nav"
        aria-label="Profile sections"
      >
        <a href="#career">
          Career Statistics
        </a>
        <a href="#trophies">
          Trophy Case
        </a>
        <a href="#history">
          Season History
        </a>
        <a href="#opponents">
          Rivalries
        </a>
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

        <div className="manager-stat-grid manager-career-expanded">

          {profile.categories.map(stat => (
            <div
              key={stat.label}
              className="manager-stat"
            >
              <span>{stat.label}</span>
              <strong>{stat.value}</strong>
            </div>
          ))}

        </div>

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

          {trophies.map(trophy => (
            <div
              className="manager-trophy"
              key={trophy.label}
            >
              <span aria-hidden="true">
                {trophy.symbol}
              </span>

              <strong>{trophy.value}</strong>

              <div>{trophy.label}</div>
            </div>
          ))}

        </div>

        {profile.championshipSeasons.length > 0 && (
          <div className="manager-title-years">

            {profile.championshipSeasons.map(year => (
              <span key={year}>
                🏆 {year} CHAMPION
              </span>
            ))}

          </div>
        )}

        <p className="muted">
          Weekly GOAT and BUM trophy totals
          require separate verified awards data.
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
          Explore historical team names
          and championship seasons.
        </p>

        <div className="manager-history-timeline">

          {years.map(year => {

            const history =
              profile.teamHistory.find(
                item => item.season === year
              );

            const champion =
              profile.championshipSeasons.includes(
                year
              );

            return (
              <article
                className={
                  champion
                    ? "manager-history-row champion"
                    : "manager-history-row"
                }
                key={year}
              >

                <div className="manager-history-year">
                  {year}
                </div>

                <div className="manager-history-content">

                  {history?.teamNames.length ? (

                    history.teamNames.map(team => (
                      <strong key={team.teamName}>
                        {team.teamName}
                      </strong>
                    ))

                  ) : (

                    <span className="muted">
                      Team history unavailable
                    </span>

                  )}

                </div>

                <div className="manager-history-result">

                  {champion
                    ? "🏆 CHAMPION"
                    : history
                      ? "TEAM HISTORY"
                      : "UNAVAILABLE"}

                </div>

              </article>
            );
          })}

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
          Explore the other active managers.
          Head-to-head records are available
          through the league rivalry section
          when authorized and verified.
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

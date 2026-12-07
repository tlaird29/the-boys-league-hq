
import Link from "next/link";

import {
  ACTIVE_MANAGERS,
  LEAGUE_START_YEAR,
} from "../../lib/league-managers";

const ARCHIVE_TARGET_YEAR = 2026;

const sections = [
  {
    number: "01",
    title: "League Records",
    description:
      "The greatest performances in league history.",
    href: "#league-records",
    symbol: "🏆",
  },
  {
    number: "02",
    title: "Manager Careers",
    description:
      "Lifetime wins, scoring and career achievements.",
    href: "#manager-careers",
    symbol: "📊",
  },
  {
    number: "03",
    title: "Championships",
    description:
      "Championship history and the pursuit of glory.",
    href: "#championships",
    symbol: "👑",
  },
  {
    number: "04",
    title: "Rivalries",
    description:
      "Head-to-head records across league history.",
    href: "/rivalries",
    symbol: "⚔️",
  },
  {
    number: "05",
    title: "Player Records",
    description:
      "The all-time individual player leaderboards.",
    href: "#player-records",
    symbol: "🏈",
  },
  {
    number: "06",
    title: "Season Archives",
    description:
      "Explore the history of each league season.",
    href: "/seasons",
    symbol: "📚",
  },
];

type Props = {
  recordsAvailable: boolean;
};

export default function RecordBookOverview({
  recordsAvailable,
}: Props) {

  const seasons = Array.from(
    {
      length:
        ARCHIVE_TARGET_YEAR -
        LEAGUE_START_YEAR + 1,
    },
    (_, index) =>
      LEAGUE_START_YEAR + index
  );

  const metrics = [
    {
      value: LEAGUE_START_YEAR,
      label: "Inaugural season",
    },
    {
      value: ACTIVE_MANAGERS.length,
      label: "Active managers",
    },
    {
      value: seasons.length,
      label: "Seasons in scope",
    },
  ];

  return (
    <div className="rb-overview">

      <header className="rb-hero">

        <div className="rb-eyebrow">
          THE BOYS LEAGUE HQ
          <span> / </span>
          EST. {LEAGUE_START_YEAR}
        </div>

        <h1>THE RECORD BOOK</h1>

        <p className="rb-tagline">
          Legacies aren&apos;t given.
          They&apos;re earned.
        </p>

        <p className="rb-intro">
          The definitive home of league
          history, career achievements,
          championship legacies and
          unforgettable performances.
        </p>

        <div className="rb-metrics">

          {metrics.map(metric => (
            <div
              className="rb-metric"
              key={metric.label}
            >
              <strong>
                {metric.value}
              </strong>

              <span>
                {metric.label}
              </span>
            </div>
          ))}

        </div>

        <div className="rb-timeline">

          <div className="rb-timeline-heading">
            HISTORICAL TIMELINE
          </div>

          <div className="rb-years">

            {seasons.map(year => (
              <div
                key={year}
                className={
                  year === ARCHIVE_TARGET_YEAR
                    ? "rb-year rb-year-current"
                    : "rb-year"
                }
              >
                {year}
              </div>
            ))}

          </div>

          <p className="rb-timeline-note">
            Seasons shown represent the
            historical scope, not verified
            statistical coverage.
          </p>

        </div>

        <div
          className="rb-availability"
          role="status"
        >

          <span
            className={
              recordsAvailable
                ? "rb-status-dot rb-status-ready"
                : "rb-status-dot"
            }
          />

          {recordsAvailable
            ? "Verified career records available"
            : "Career statistics awaiting authorized publication"}

        </div>

      </header>

      <div className="rb-section-heading">

        <div className="rb-section-kicker">
          THE LEAGUE LEGACY
        </div>

        <h2>Explore the Record Book</h2>

        <p>
          Every season. Every rivalry.
          Every achievement.
        </p>

      </div>

      <nav
        className="rb-section-grid"
        aria-label="Explore Record Book"
      >

        {sections.map(section => (
          <Link
            href={section.href}
            className="rb-section-card"
            key={section.number}
          >

            <div className="rb-card-top">

              <span
                className="rb-card-symbol"
                aria-hidden="true"
              >
                {section.symbol}
              </span>

              <span className="rb-card-number">
                {section.number}
              </span>

            </div>

            <h3>
              {section.title}
            </h3>

            <p>
              {section.description}
            </p>

            <span className="rb-card-link">
              Explore section →
            </span>

          </Link>
        ))}

      </nav>

    </div>
  );
}

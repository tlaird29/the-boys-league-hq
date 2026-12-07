
import Link from "next/link";

import RecordBookOverview
  from "../components/record-book-overview";

import PlayerLeaderboards
  from "../components/player-leaderboards";

import ManagerCareerTable
  from "../components/manager-career-table";

import ChampionshipLegacy
  from "../components/championship-legacy";

import ManagerTeamHistory
  from "../components/manager-team-history";

import LeagueRecordCategories
  from "../components/league-record-categories";

import HistoricalDataStatus
  from "../components/historical-data-status";

import {
  getLeagueDataSnapshot,
  getPublishableLeagueRecords,
} from "../../lib/league-data-provider";

import "./record-book.css";

export const dynamic = "force-dynamic";

export default async function RecordsPage() {

  const snapshot =
    await getLeagueDataSnapshot();

  const records =
    getPublishableLeagueRecords(
      snapshot
    );

  return (
    <main className="shell">

      <RecordBookOverview
        recordsAvailable={Boolean(records)}
      />

      <HistoricalDataStatus
        snapshot={snapshot}
      />

      <section
        id="league-records"
        className="rb-content-section"
      >

        <LeagueRecordCategories
          records={records}
        />

      </section>

      <section
        id="manager-careers"
        className="rb-content-section"
      >

        <div className="rb-manager-banner">

          <div className="rb-eyebrow">
            THE BOYS • MANAGER LEGACY
          </div>

          <h2>
            THE ALL-TIME MANAGER RECORD BOOK
          </h2>

          <p>
            From the inaugural 2020 season
            to the present day. Career wins,
            playoff success, scoring records,
            winning streaks and championship
            accomplishments.
          </p>

          <Link
            href="/managers"
            className="button"
          >
            Explore Manager Profiles
          </Link>

        </div>

        <ManagerCareerTable
          records={records}
        />

      </section>

      <section
        id="championships"
        className="rb-content-section"
      >

        <ChampionshipLegacy
          history={
            records?.championshipHistory ??
            null
          }
        />

        <div
          style={{
            marginTop: 16,
            textAlign: "center",
          }}
        >

          <Link
            href="/rafters"
            className="button"
          >
            🏆 Visit the Championship Rafters
          </Link>

        </div>

      </section>

      <section
        id="player-records"
        className="rb-content-section"
      >

        <PlayerLeaderboards />

      </section>

      <section
        id="manager-archives"
        className="rb-content-section"
      >

        <ManagerTeamHistory
          records={records}
        />

      </section>

      <footer className="rb-rules">

        <strong>
          OFFICIAL RECORD BOOK RULES
        </strong>

        <p>
          Historical records begin with the
          2020 season. Career rankings include
          active managers only. Matchups against
          former managers count toward active
          managers&apos; career statistics.
        </p>

        <p>
          Official statistics include
          regular-season and championship-bracket
          playoff games. Consolation games are
          excluded from all official records.
        </p>

        <p>
          Individual player records reflect
          eligible starting-lineup contributions.
          Player contributions are credited to
          the fantasy manager receiving those
          points.
        </p>

        <p>
          Historical statistics remain unpublished
          until the underlying data has been
          verified and its use authorized.
        </p>

      </footer>

      <div className="rb-footer-links">

        <Link
          href="/"
          className="button"
        >
          🏠 Home / League HQ
        </Link>

        <Link
          href="/managers"
          className="button"
        >
          Manager Profiles
        </Link>

        <Link
          href="/rivalries"
          className="button"
        >
          Rivalries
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


import Link from "next/link";

import ManagerDirectory
  from "../components/manager-directory";

import {
  ACTIVE_MANAGERS,
  LEAGUE_START_YEAR,
} from "../../lib/league-managers";

import "./manager-profiles.css";

export const metadata = {
  title: "Manager Profiles | The Boys League HQ",
  description:
    "Meet the managers of The Boys fantasy football league.",
};

export default function ManagersPage() {
  return (
    <main className="shell manager-experience">
      <div className="kicker">
        THE BOYS • EST. {LEAGUE_START_YEAR}
      </div>

      <h1>MANAGER PROFILES</h1>

      <p className="muted">
        Ten managers. One league. A legacy
        still being written.
      </p>

      <section className="manager-hero">
        <div className="manager-eyebrow">
          THE BOYS • THE PEOPLE BEHIND THE TEAMS
        </div>

        <h2>MEET THE LEAGUE</h2>

        <p>
          Explore individual manager profiles,
          navigate the league&apos;s history,
          and follow the rivalries that make
          The Boys League what it is.
        </p>

        <div className="manager-metrics">
          <div>
            <span>ACTIVE MANAGERS</span>
            <strong>
              {ACTIVE_MANAGERS.length}
            </strong>
          </div>

          <div>
            <span>LEAGUE ESTABLISHED</span>
            <strong>{LEAGUE_START_YEAR}</strong>
          </div>

          <div>
            <span>LEAGUE FORMAT</span>
            <strong>REDRAFT</strong>
          </div>
        </div>
      </section>

      <ManagerDirectory />

      <div className="manager-actions">
        <Link href="/" className="button">
          League HQ
        </Link>

        <Link href="/records" className="button">
          Record Book
        </Link>

        <Link href="/rafters" className="button">
          Championship Rafters
        </Link>

        <Link href="/rivalries" className="button">
          Rivalries
        </Link>
      </div>
    </main>
  );
}

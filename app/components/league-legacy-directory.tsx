
import Link from "next/link";

import {
  ACTIVE_MANAGERS,
  LEAGUE_START_YEAR,
} from "../../lib/league-managers";

import {
  getLeagueDataSnapshot,
  getPublishableLeagueRecords,
} from "../../lib/league-data-provider";

type Props = {
  mode: "championships" | "rivalries";
};

export default async function LeagueLegacyDirectory({
  mode,
}: Props) {

  const snapshot =
    await getLeagueDataSnapshot();

  const records =
    getPublishableLeagueRecords(snapshot);

  const managers =
    ACTIVE_MANAGERS.map(manager => {

      const profile =
        records?.managerProfiles.find(
          item =>
            item.managerId === manager.id
        );

      return {
        id: manager.id,
        name: manager.name,

        championships:
          profile?.championships
            ?.championships ?? null,

        finals:
          profile?.championships
            ?.championshipAppearances ?? null,

        championshipSeasons:
          profile?.championships
            ?.championshipSeasons ?? [],
      };
    });

  const sortedManagers =
    [...managers].sort((a, b) => {

      if (
        a.championships !== null &&
        b.championships !== null
      ) {
        const difference =
          b.championships -
          a.championships;

        if (difference !== 0) {
          return difference;
        }
      }

      if (
        a.championships === null &&
        b.championships !== null
      ) {
        return 1;
      }

      if (
        a.championships !== null &&
        b.championships === null
      ) {
        return -1;
      }

      return a.name.localeCompare(b.name);
    });

  const pairings =
    ACTIVE_MANAGERS.flatMap(
      (manager, index) =>
        ACTIVE_MANAGERS
          .slice(index + 1)
          .map(opponent => ({
            first: manager,
            second: opponent,
          }))
    );

  if (mode === "championships") {

    return (
      <section
        className="legacy-directory"
        aria-labelledby="championship-directory-title"
      >

        <header className="legacy-directory-header">

          <div className="legacy-kicker">
            THE BOYS • CHAMPIONSHIP LEGACY
          </div>

          <h2 id="championship-directory-title">
            THE CHAMPIONSHIP CLUB
          </h2>

          <p>
            Explore every active manager&apos;s
            championship legacy, finals
            appearances and career profile.
          </p>

          <div className="legacy-summary-grid">

            <div>
              <strong>
                {LEAGUE_START_YEAR}
              </strong>
              <span>INAUGURAL SEASON</span>
            </div>

            <div>
              <strong>
                {ACTIVE_MANAGERS.length}
              </strong>
              <span>ACTIVE MANAGERS</span>
            </div>

            <div>
              <strong>
                {records
                  ? snapshot.completedChampionships
                  : "—"}
              </strong>
              <span>VERIFIED CHAMPIONSHIPS</span>
            </div>

          </div>

        </header>

        <div className="legacy-directory-body">

          <p className="legacy-data-note">
            {records
              ? "Official published championship statistics."
              : "Championship statistics are awaiting authorized publication. Managers are listed alphabetically until records become available."}
          </p>

          <div className="legacy-manager-grid">

            {sortedManagers.map(manager => (
              <Link
                className="legacy-manager-card"
                key={manager.id}
                href={`/managers/${manager.id}`}
              >

                <div className="legacy-manager-heading">

                  <span
                    className="legacy-avatar"
                    aria-hidden="true"
                  >
                    {manager.name
                      .split(" ")
                      .map(part => part[0])
                      .join("")}
                  </span>

                  <h3>{manager.name}</h3>

                </div>

                <div className="legacy-manager-metrics">

                  <div>
                    <strong>
                      {manager.championships ?? "—"}
                    </strong>
                    <span>CHAMPIONSHIPS</span>
                  </div>

                  <div>
                    <strong>
                      {manager.finals ?? "—"}
                    </strong>
                    <span>FINALS</span>
                  </div>

                </div>

                {manager.championshipSeasons.length > 0 && (

                  <div className="legacy-title-years">

                    {manager.championshipSeasons.map(year => (
                      <span key={year}>
                        🏆 {year}
                      </span>
                    ))}

                  </div>
                )}

                <span className="legacy-profile-link">
                  View career profile →
                </span>

              </Link>
            ))}

          </div>

        </div>

      </section>
    );
  }

  return (
    <section
      className="legacy-directory"
      aria-labelledby="rivalry-directory-title"
    >

      <header className="legacy-directory-header">

        <div className="legacy-kicker">
          THE BOYS • RIVALRY NETWORK
        </div>

        <h2 id="rivalry-directory-title">
          EVERY RIVALRY. EVERY ERA.
        </h2>

        <p>
          Explore all possible active-manager
          pairings and visit either manager&apos;s
          individual career profile.
        </p>

        <div className="legacy-summary-grid">

          <div>
            <strong>
              {ACTIVE_MANAGERS.length}
            </strong>
            <span>ACTIVE MANAGERS</span>
          </div>

          <div>
            <strong>
              {pairings.length}
            </strong>
            <span>POSSIBLE RIVALRIES</span>
          </div>

          <div>
            <strong>
              {ACTIVE_MANAGERS.length - 1}
            </strong>
            <span>OPPONENTS PER MANAGER</span>
          </div>

        </div>

      </header>

      <div className="legacy-directory-body">

        <p className="legacy-data-note">
          These pairings represent possible
          rivalries, not confirmed historical
          meetings. Official head-to-head
          results are displayed in the
          rivalry comparison above when
          authorized and verified.
        </p>

        <details className="legacy-pairing-details">

          <summary>
            Browse all {pairings.length} rivalry pairings
          </summary>

          <div className="legacy-pairing-grid">

            {pairings.map(({ first, second }) => (
              <article
                className="legacy-pairing"
                key={`${first.id}-${second.id}`}
              >

                <Link
                  href={`/managers/${first.id}`}
                >
                  {first.name}
                </Link>

                <span className="legacy-versus">
                  VS
                </span>

                <Link
                  href={`/managers/${second.id}`}
                >
                  {second.name}
                </Link>

              </article>
            ))}

          </div>

        </details>

        <div className="legacy-directory-actions">

          <Link
            href="/rivalries#comparison"
            className="button"
          >
            Compare Managers
          </Link>

          <Link
            href="/rivalries#matrix"
            className="button"
          >
            Rivalry Matrix
          </Link>

          <Link
            href="/managers"
            className="button"
          >
            Manager Directory
          </Link>

        </div>

      </div>

    </section>
  );
}

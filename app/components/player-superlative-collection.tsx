"use client";

import {
  useMemo,
  useState,
} from "react";

import {
  RECORD_POSITIONS,
} from "../../lib/player-record-types";

import {
  buildPlayerSuperlativeCollection,
  formatPlayerSuperlativeValue,
  PLAYER_SUPERLATIVE_CATEGORIES,
  type PlayerSuperlativeEdition,
  type PlayerCollectionFilters,
} from "../../lib/player-superlative-collection";

type Props = {
  seasons: readonly number[];
  editions?: readonly PlayerSuperlativeEdition[];
};

type Scope = NonNullable<
  PlayerCollectionFilters["scope"]
>;

const EMPTY_EDITIONS:
  readonly PlayerSuperlativeEdition[] = [];

function scopeLabel(scope: string) {
  if (scope === "regular-season") {
    return "REGULAR SEASON";
  }

  if (scope === "playoffs") {
    return "CHAMPIONSHIP PLAYOFFS";
  }

  return "REGULAR SEASON + PLAYOFFS";
}

export default function PlayerSuperlativeCollection({
  seasons,
  editions = EMPTY_EDITIONS,
}: Props) {
  const [season, setSeason] =
    useState<number | "all">("all");

  const [managerId, setManagerId] =
    useState("all");

  const [playerId, setPlayerId] =
    useState("all");

  const [position, setPosition] =
    useState("all");

  const [categoryId, setCategoryId] =
    useState("all");

  const [scope, setScope] =
    useState<Scope>("all");

  const collection = useMemo(
    () =>
      buildPlayerSuperlativeCollection(
        editions,
        {
          season,
          managerId,
          playerId,
          position,
          categoryId,
          scope,
        }
      ),
    [
      editions,
      season,
      managerId,
      playerId,
      position,
      categoryId,
      scope,
    ]
  );

  const seasonOptions = [
    ...new Set([
      ...seasons,
      ...collection.availableSeasons,
    ]),
  ].filter(
    year =>
      Number.isInteger(year) &&
      year >= 2020
  ).sort(
    (a, b) => b - a
  );

  const available =
    collection.selectedSeasonCount > 0;

  function resetFilters() {
    setSeason("all");
    setManagerId("all");
    setPlayerId("all");
    setPosition("all");
    setCategoryId("all");
    setScope("all");
  }

  return (
    <div className="psc-root">
      <style>{`
        .psc-root {
          margin-top: 28px;
        }

        .psc-summary {
          display: grid;
          grid-template-columns:
            repeat(auto-fit,
              minmax(min(100%, 175px), 1fr));
          gap: 14px;
          margin: 24px 0;
        }

        .psc-summary-card {
          background: #14251f;
          color: #ffffff;
          border: 1px solid #476055;
          border-top: 3px solid #c9a64b;
          border-radius: 10px;
          padding: 24px 16px;
          text-align: center;
        }

        .psc-number {
          color: #48d6a8;
          font-size: 42px;
          font-weight: 900;
          font-variant-numeric: tabular-nums;
          margin-bottom: 8px;
        }

        .psc-label {
          font-size: 11px;
          letter-spacing: 1px;
          font-weight: 900;
        }

        .psc-filters {
          display: grid;
          grid-template-columns:
            repeat(auto-fit,
              minmax(min(100%, 210px), 1fr));
          gap: 14px;
          margin: 22px 0;
        }

        .psc-filters label {
          display: flex;
          flex-direction: column;
          gap: 8px;
          font-size: 12px;
          font-weight: 800;
        }

        .psc-filters select {
          width: 100%;
          min-width: 0;
          background: #f4f0e4;
          color: #14251f;
          padding: 12px;
          border: 1px solid #c6beac;
          border-radius: 6px;
          font-size: 14px;
        }

        .psc-reset {
          background: #263d32;
          color: #ffffff;
          border: 1px solid #476055;
          border-radius: 6px;
          padding: 11px 18px;
          font-weight: 800;
          cursor: pointer;
        }

        .psc-reset:focus-visible,
        .psc-filters select:focus-visible {
          outline: 3px solid #c9a64b;
          outline-offset: 3px;
        }

        .psc-grid {
          display: grid;
          grid-template-columns:
            repeat(auto-fit,
              minmax(min(100%, 290px), 1fr));
          gap: 18px;
          margin-top: 22px;
        }

        .psc-award {
          background: #f4f0e4;
          color: #14251f;
          border: 1px solid #c6beac;
          border-top: 4px solid #197655;
          border-radius: 10px;
          padding: 22px;
          min-width: 0;
          overflow-wrap: anywhere;
        }

        .psc-icon {
          font-size: 40px;
          margin: 12px 0;
        }

        .psc-award h3 {
          font-family: Georgia, serif;
          font-size: 25px;
          margin: 12px 0;
        }

        .psc-description {
          color: #47574f;
          font-size: 14px;
          line-height: 1.7;
        }

        .psc-phase {
          display: inline-block;
          background: #e1e8df;
          color: #14251f;
          padding: 6px 9px;
          border-radius: 4px;
          font-size: 10px;
          font-weight: 900;
          margin-top: 8px;
        }

        .psc-winner {
          border-top: 1px solid #c6beac;
          padding: 18px 0 8px;
          margin-top: 12px;
        }

        .psc-player-name {
          font-size: 23px;
          font-weight: 900;
        }

        .psc-position {
          display: inline-block;
          background: #14251f;
          color: #ffffff;
          padding: 5px 9px;
          border-radius: 4px;
          font-size: 11px;
          font-weight: 900;
          margin-top: 8px;
        }

        .psc-value {
          color: #197655;
          font-size: 36px;
          font-weight: 900;
          font-variant-numeric: tabular-nums;
          margin-top: 12px;
        }

        .psc-attribution {
          background: #e5e9df;
          border-radius: 6px;
          padding: 14px;
          margin-top: 16px;
          font-size: 13px;
          line-height: 1.7;
        }

        .psc-shared {
          color: #74561b;
          font-size: 12px;
          font-weight: 900;
          margin-top: 10px;
        }

        .psc-empty {
          border: 1px dashed #9b9b8a;
          border-radius: 10px;
          text-align: center;
          padding: 26px 18px;
          line-height: 1.8;
          margin: 24px 0;
        }

        .psc-pending {
          color: #66736b;
          border-top: 1px solid #c6beac;
          padding-top: 16px;
          margin-top: 18px;
          font-size: 13px;
          font-weight: 800;
        }

        .psc-section-title {
          font-family: Georgia, serif;
          font-size: clamp(28px, 4vw, 42px);
          margin: 36px 0 12px;
        }

        .psc-note {
          font-size: 13px;
          line-height: 1.8;
        }
      `}</style>

      <section
        className="psc-summary"
        aria-label="Player superlative totals"
      >
        {[
          {
            label: "OFFICIAL CATEGORIES",
            value:
              PLAYER_SUPERLATIVE_CATEGORIES.length,
          },
          {
            label: "VERIFIED SEASONS",
            value:
              collection.availableSeasons.length,
          },
          {
            label: "MATCHING ACHIEVEMENTS",
            value:
              available
                ? collection.totalAchievements
                : "—",
          },
          {
            label: "UNIQUE WINNING PLAYERS",
            value:
              available
                ? collection.uniqueWinningPlayers
                : "—",
          },
        ].map(item => (
          <article
            className="psc-summary-card"
            key={item.label}
          >
            <div className="psc-number">
              {item.value}
            </div>

            <div className="psc-label">
              {item.label}
            </div>
          </article>
        ))}
      </section>

      <section className="card">
        <div className="label">
          EXPLORE PLAYER ACHIEVEMENTS
        </div>

        <div className="psc-filters">
          <label>
            SEASON

            <select
              value={season}
              onChange={event =>
                setSeason(
                  event.target.value === "all"
                    ? "all"
                    : Number(event.target.value)
                )
              }
            >
              <option value="all">
                All Seasons
              </option>

              {seasonOptions.map(year => (
                <option
                  key={year}
                  value={year}
                >
                  {year}
                  {!collection.availableSeasons
                    .includes(year)
                    ? " — Pending"
                    : ""}
                </option>
              ))}
            </select>
          </label>

          <label>
            FANTASY MANAGER

            <select
              value={managerId}
              onChange={event =>
                setManagerId(event.target.value)
              }
            >
              <option value="all">
                All Managers
              </option>

              {collection.managers.map(manager => (
                <option
                  key={manager.managerId}
                  value={manager.managerId}
                >
                  {manager.managerName}
                </option>
              ))}
            </select>
          </label>

          <label>
            NFL PLAYER / DEFENSE

            <select
              value={playerId}
              onChange={event =>
                setPlayerId(event.target.value)
              }
            >
              <option value="all">
                All Winning Players
              </option>

              {collection.players.map(player => (
                <option
                  key={player.playerId}
                  value={player.playerId}
                >
                  {player.playerName}
                </option>
              ))}
            </select>
          </label>

          <label>
            POSITION

            <select
              value={position}
              onChange={event =>
                setPosition(event.target.value)
              }
            >
              <option value="all">
                All Positions
              </option>

              {RECORD_POSITIONS.map(item => (
                <option
                  key={item}
                  value={item}
                >
                  {item}
                </option>
              ))}
            </select>
          </label>

          <label>
            SUPERLATIVE CATEGORY

            <select
              value={categoryId}
              onChange={event =>
                setCategoryId(event.target.value)
              }
            >
              <option value="all">
                All Categories
              </option>

              {PLAYER_SUPERLATIVE_CATEGORIES.map(
                category => (
                  <option
                    key={category.id}
                    value={category.id}
                  >
                    {category.name}
                  </option>
                )
              )}
            </select>
          </label>

          <label>
            STATISTICAL SCOPE

            <select
              value={scope}
              onChange={event =>
                setScope(
                  event.target.value as Scope
                )
              }
            >
              <option value="all">
                All Statistical Scopes
              </option>

              <option value="regular-season">
                Regular Season
              </option>

              <option value="playoffs">
                Championship Playoffs
              </option>

              <option value="combined">
                Regular Season + Playoffs
              </option>
            </select>
          </label>
        </div>

        <button
          type="button"
          className="psc-reset"
          onClick={resetFilters}
        >
          Reset Filters
        </button>

        <p
          className="psc-note"
          aria-live="polite"
        >
          {season === "all"
            ? "All available seasons"
            : String(season)}

          {" • "}

          {collection.categories.length}
          {" matching categories"}

          {available
            ? ` • ${collection.totalRecordEntries} matching record entries`
            : ""}
        </p>
      </section>

      {!available && (
        <section className="psc-empty">
          <h3>
            PLAYER SUPERLATIVES PENDING
          </h3>

          <p>
            Verified and authorized historical
            player results are not yet available
            for this selection.
          </p>

          <p>
            Official categories are displayed
            without fictional winners or
            unverified player statistics.
          </p>
        </section>
      )}

      <h2 className="psc-section-title">
        THE PLAYER RECORDS
      </h2>

      <p className="psc-note">
        Every achievement reflects points
        actually contributed to fantasy
        starting lineups. Historical manager
        attribution and team names are
        preserved.
      </p>

      {!available ? (
        <section
          className="psc-grid"
          aria-label="Pending player categories"
        >
          {collection.categories.map(category => (
            <article
              className="psc-award"
              key={category.id}
            >
              <div className="psc-label">
                OFFICIAL PLAYER SUPERLATIVE
              </div>

              <div
                className="psc-icon"
                aria-hidden="true"
              >
                {category.icon}
              </div>

              <h3>{category.name}</h3>

              <p className="psc-description">
                {category.description}
              </p>

              <span className="psc-phase">
                {scopeLabel(category.scope)}
              </span>

              <div className="psc-pending">
                AWAITING VERIFIED RESULTS
              </div>
            </article>
          ))}
        </section>
      ) : collection.entries.length === 0 ? (
        <div className="psc-empty">
          No player achievements match
          the selected filters.
        </div>
      ) : (
        <section
          className="psc-grid"
          aria-label="Historical player achievements"
        >
          {collection.entries.map(entry => {
            const definition =
              PLAYER_SUPERLATIVE_CATEGORIES.find(
                category =>
                  category.id === entry.id
              );

            return (
              <article
                className="psc-award"
                key={`${entry.season}-${entry.id}`}
              >
                <div className="psc-label">
                  {entry.season}
                  {" • PLAYER SUPERLATIVE"}
                </div>

                <div
                  className="psc-icon"
                  aria-hidden="true"
                >
                  {definition?.icon ?? "🏆"}
                </div>

                <h3>{entry.name}</h3>

                <p className="psc-description">
                  {entry.description}
                </p>

                <span className="psc-phase">
                  {scopeLabel(entry.scope)}
                </span>

                {entry.shared && (
                  <div className="psc-shared">
                    SHARED WINNING RECORD
                  </div>
                )}

                {entry.status === "unavailable" ? (
                  <div className="psc-pending">
                    NO QUALIFYING RESULT
                  </div>
                ) : (
                  entry.winners.map(winner => (
                    <div
                      className="psc-winner"
                      key={JSON.stringify([
                        winner.playerId,
                        winner.week ?? null,
                      ])}
                    >
                      <div className="psc-player-name">
                        {winner.playerName}
                      </div>

                      <span className="psc-position">
                        {winner.position}
                      </span>

                      <div className="psc-value">
                        {formatPlayerSuperlativeValue(
                          winner.value,
                          entry.unit
                        )}
                      </div>

                      <div className="psc-label">
                        {entry.unit ===
                          "% scoring variation"
                          ? "SCORING VARIATION"
                          : "FANTASY POINTS"}
                      </div>

                      <p className="psc-note">
                        {winner.starts}
                        {" starting-lineup "}
                        {winner.starts === 1
                          ? "appearance"
                          : "appearances"}
                      </p>

                      {winner.week !== undefined && (
                        <p className="psc-note">
                          Week {winner.week}
                        </p>
                      )}

                      <div className="psc-attribution">
                        <div className="psc-label">
                          CONTRIBUTING FANTASY MANAGERS
                        </div>

                        <p>
                          {winner.managerNames.join(", ")}
                        </p>

                        <div className="psc-label">
                          HISTORICAL FANTASY TEAMS
                        </div>

                        <p>
                          {winner.fantasyTeamNames.join(", ")}
                        </p>

                        {winner.managerIds.length > 1 && (
                          <strong>
                            MULTIPLE-MANAGER CONTRIBUTION
                          </strong>
                        )}
                      </div>
                    </div>
                  ))
                )}
              </article>
            );
          })}
        </section>
      )}

      <section
        className="card"
        style={{ marginTop: 32 }}
      >
        <div className="label">
          OFFICIAL PLAYER STATISTICAL RULES
        </div>

        <h2>
          PRODUCTION OVER POTENTIAL
        </h2>

        <p className="psc-note">
          Only verified starting-lineup
          contributions count toward
          player superlatives.
          Bench performances and
          consolation games are excluded.
        </p>

        <p className="psc-note">
          Positional scoring leaders,
          overall scoring leaders and
          weekly performance records
          include regular-season and
          championship-playoff games.
        </p>

        <p className="psc-note">
          Best Playoff Performer uses
          championship-playoff scoring only.
        </p>

        <p className="psc-note">
          Most Consistent Player requires
          at least eight regular-season
          starts and a positive scoring
          average. Lower relative scoring
          variation is better.
        </p>

        <p className="psc-note">
          Contributions from players who
          appeared in multiple fantasy
          managers' starting lineups are
          combined. Manager and team lists
          preserve historical attribution
          without inventing individual
          contribution totals.
        </p>

        <p className="psc-note">
          Filters display existing league
          winners. They do not recalculate
          awards for individual managers
          or positions.
        </p>

        <p className="psc-note">
          Weekly GOAT and BUM trophies
          remain separate fantasy team
          awards.
        </p>
      </section>
    </div>
  );
}
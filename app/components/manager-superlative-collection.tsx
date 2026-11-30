"use client";

import {
  useMemo,
  useState,
} from "react";

import {
  buildManagerSuperlativeCollection,
  formatManagerSuperlativeValue,
  MANAGER_SUPERLATIVE_CATEGORIES,
  type ManagerSuperlativeEdition,
} from "../../lib/manager-superlative-collection";

type Scope =
  "all" |
  "regular-season" |
  "combined";

type Props = {
  seasons: readonly number[];
  editions?: readonly ManagerSuperlativeEdition[];
};

export default function ManagerSuperlativeCollection({
  seasons,
  editions = [],
}: Props) {
  const [season, setSeason] =
    useState<number | "all">("all");

  const [managerId, setManagerId] =
    useState("all");

  const [categoryId, setCategoryId] =
    useState("all");

  const [scope, setScope] =
    useState<Scope>("all");

  const collection = useMemo(
    () =>
      buildManagerSuperlativeCollection(
        editions,
        {
          season,
          managerId,
          categoryId,
          scope,
        }
      ),
    [
      editions,
      season,
      managerId,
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
    setCategoryId("all");
    setScope("all");
  }

  return (
    <div className="msc-root">
      <style>{`
        .msc-root {
          margin-top: 28px;
        }

        .msc-summary {
          display: grid;
          grid-template-columns:
            repeat(auto-fit,
              minmax(min(100%, 180px), 1fr));
          gap: 14px;
          margin: 24px 0;
        }

        .msc-summary-card {
          background: #14251f;
          color: #ffffff;
          border: 1px solid #476055;
          border-top: 3px solid #c9a64b;
          border-radius: 10px;
          padding: 24px 16px;
          text-align: center;
        }

        .msc-number {
          font-size: 42px;
          font-weight: 900;
          color: #48d6a8;
          font-variant-numeric: tabular-nums;
          margin-bottom: 8px;
        }

        .msc-label {
          font-size: 11px;
          letter-spacing: 1px;
          font-weight: 900;
        }

        .msc-filters {
          display: grid;
          grid-template-columns:
            repeat(auto-fit,
              minmax(min(100%, 200px), 1fr));
          gap: 14px;
          margin: 22px 0;
        }

        .msc-filters label {
          display: flex;
          flex-direction: column;
          gap: 8px;
          font-size: 12px;
          font-weight: 800;
        }

        .msc-filters select {
          width: 100%;
          background: #f4f0e4;
          color: #14251f;
          padding: 12px;
          border: 1px solid #c6beac;
          border-radius: 6px;
          font-size: 14px;
        }

        .msc-reset {
          background: #263d32;
          color: #ffffff;
          border: 1px solid #476055;
          border-radius: 6px;
          padding: 11px 18px;
          font-weight: 800;
          cursor: pointer;
        }

        .msc-reset:focus-visible,
        .msc-filters select:focus-visible {
          outline: 3px solid #c9a64b;
          outline-offset: 3px;
        }

        .msc-grid {
          display: grid;
          grid-template-columns:
            repeat(auto-fit,
              minmax(min(100%, 290px), 1fr));
          gap: 18px;
          margin-top: 22px;
        }

        .msc-award {
          background: #f4f0e4;
          color: #14251f;
          border: 1px solid #c6beac;
          border-top: 4px solid #197655;
          border-radius: 10px;
          padding: 22px;
          min-width: 0;
          overflow-wrap: anywhere;
        }

        .msc-award-shame {
          border-top-color: #a43737;
        }

        .msc-icon {
          font-size: 40px;
          margin: 12px 0;
        }

        .msc-award h3 {
          font-family: Georgia, serif;
          font-size: 25px;
          margin: 12px 0;
        }

        .msc-description {
          font-size: 14px;
          line-height: 1.7;
          color: #47574f;
        }

        .msc-winner {
          border-top: 1px solid #c6beac;
          padding: 18px 0 8px;
          margin-top: 12px;
        }

        .msc-winner-name {
          font-size: 19px;
          font-weight: 900;
        }

        .msc-winner-team {
          font-size: 14px;
          margin-top: 6px;
        }

        .msc-value {
          font-size: 34px;
          font-weight: 900;
          color: #197655;
          margin-top: 12px;
          font-variant-numeric: tabular-nums;
        }

        .msc-award-shame .msc-value {
          color: #a43737;
        }

        .msc-phase {
          display: inline-block;
          background: #e1e8df;
          color: #14251f;
          padding: 6px 9px;
          border-radius: 4px;
          font-size: 10px;
          font-weight: 900;
          letter-spacing: .4px;
          margin-top: 8px;
        }

        .msc-shared {
          color: #74561b;
          font-size: 12px;
          font-weight: 900;
          margin-top: 10px;
        }

        .msc-empty {
          border: 1px dashed #9b9b8a;
          border-radius: 10px;
          text-align: center;
          padding: 26px 18px;
          line-height: 1.8;
          margin: 24px 0;
        }

        .msc-pending {
          color: #66736b;
          border-top: 1px solid #c6beac;
          padding-top: 16px;
          margin-top: 18px;
          font-size: 13px;
          font-weight: 800;
        }

        .msc-section-title {
          font-family: Georgia, serif;
          font-size: clamp(28px, 4vw, 42px);
          margin: 36px 0 12px;
        }

        .msc-note {
          font-size: 13px;
          line-height: 1.8;
        }
      `}</style>

      <section
        className="msc-summary"
        aria-label="Manager superlative totals"
      >
        {[
          {
            label: "SUPERLATIVE CATEGORIES",
            value:
              MANAGER_SUPERLATIVE_CATEGORIES.length,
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
            label: "MATCHING RECORD ENTRIES",
            value:
              available
                ? collection.totalRecordEntries
                : "—",
          },
        ].map(item => (
          <article
            className="msc-summary-card"
            key={item.label}
          >
            <div className="msc-number">
              {item.value}
            </div>

            <div className="msc-label">
              {item.label}
            </div>
          </article>
        ))}
      </section>

      <section className="card">
        <div className="label">
          EXPLORE MANAGER ACHIEVEMENTS
        </div>

        <div className="msc-filters">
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
            MANAGER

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

              {MANAGER_SUPERLATIVE_CATEGORIES.map(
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
                Regular-Season Categories
              </option>

              <option value="combined">
                Combined Matchup Records
              </option>
            </select>
          </label>
        </div>

        <button
          type="button"
          className="msc-reset"
          onClick={resetFilters}
        >
          Reset Filters
        </button>

        <p
          className="msc-note"
          aria-live="polite"
        >
          {season === "all"
            ? "All available seasons"
            : String(season)}

          {" • "}

          {collection.categories.length}
          {" matching categories"}
        </p>
      </section>

      {!available && (
        <section className="msc-empty">
          <h3>
            MANAGER SUPERLATIVES PENDING
          </h3>

          <p>
            Verified and authorized historical
            season results are not yet available
            for this selection.
          </p>

          <p>
            The official categories are displayed
            below without fictional winners or
            unverified statistics.
          </p>
        </section>
      )}

      <h2 className="msc-section-title">
        THE MANAGER RECORDS
      </h2>

      <p className="msc-note">
        Each achievement belongs to its original
        season. Shared winners are preserved.
        Repeated matchup records count as separate
        record entries, but only one achievement
        per manager, category and season.
      </p>

      {!available ? (
        <section
          className="msc-grid"
          aria-label="Pending superlative categories"
        >
          {collection.categories.map(category => (
            <article
              key={category.id}
              className="msc-award"
            >
              <div className="msc-label">
                OFFICIAL SUPERLATIVE
              </div>

              <div
                className="msc-icon"
                aria-hidden="true"
              >
                {category.icon}
              </div>

              <h3>{category.name}</h3>

              <p className="msc-description">
                {category.description}
              </p>

              <span className="msc-phase">
                {category.scope === "regular-season"
                  ? "REGULAR SEASON"
                  : "REGULAR SEASON + PLAYOFFS"}
              </span>

              <div className="msc-pending">
                AWAITING VERIFIED RESULTS
              </div>
            </article>
          ))}
        </section>
      ) : collection.entries.length === 0 ? (
        <div className="msc-empty">
          No achievements match the selected filters.
        </div>
      ) : (
        <section
          className="msc-grid"
          aria-label="Historical manager achievements"
        >
          {collection.entries.map(entry => {
            const definition =
              MANAGER_SUPERLATIVE_CATEGORIES.find(
                category =>
                  category.id === entry.id
              );

            const shame = [
              "longest-losing-streak",
              "worst-point-differential",
              "most-bum-trophies",
            ].includes(entry.id);

            return (
              <article
                key={`${entry.season}-${entry.id}`}
                className={
                  "msc-award" +
                  (shame ? " msc-award-shame" : "")
                }
              >
                <div className="msc-label">
                  {entry.season}
                  {" • SEASON SUPERLATIVE"}
                </div>

                <div
                  className="msc-icon"
                  aria-hidden="true"
                >
                  {definition?.icon ?? "🏆"}
                </div>

                <h3>{entry.name}</h3>

                <p className="msc-description">
                  {entry.description}
                </p>

                <span className="msc-phase">
                  {entry.scope === "regular-season"
                    ? "REGULAR SEASON"
                    : "REGULAR SEASON + PLAYOFFS"}
                </span>

                {entry.shared && (
                  <div className="msc-shared">
                    SHARED WINNING RECORD
                  </div>
                )}

                {entry.status === "unavailable" ? (
                  <div className="msc-pending">
                    NO QUALIFYING RESULT
                  </div>
                ) : (
                  entry.winners.map(winner => (
                    <div
                      className="msc-winner"
                      key={JSON.stringify([
                        winner.managerId,
                        winner.week ?? null,
                      ])}
                    >
                      <div className="msc-winner-name">
                        {winner.managerName}
                      </div>

                      <div className="msc-winner-team">
                        {winner.teamName}
                      </div>

                      <div className="msc-value">
                        {formatManagerSuperlativeValue(
                          winner.value,
                          entry.unit
                        )}
                      </div>

                      {entry.unit !== "%" && (
                        <div className="msc-label">
                          {entry.unit.toUpperCase()}
                        </div>
                      )}

                      {winner.week !== undefined && (
                        <p className="msc-note">
                          Week {winner.week}

                          {" • "}

                          {winner.isPlayoffs
                            ? "Championship Playoffs"
                            : "Regular Season"}
                        </p>
                      )}

                      {winner.opponentTeamName && (
                        <p className="msc-note">
                          Opponent: {winner.opponentTeamName}
                        </p>
                      )}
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
          OFFICIAL STATISTICAL RULES
        </div>

        <h2>
          THE NUMBERS DO NOT LIE
        </h2>

        <p className="msc-note">
          Record percentage, scoring averages,
          streaks, schedule difficulty, point
          differential and trophy totals are
          calculated using regular-season games.
        </p>

        <p className="msc-note">
          Largest and closest victory records
          also include official championship
          playoff matchups. Consolation games
          are excluded.
        </p>

        <p className="msc-note">
          GOAT and BUM trophies are team awards,
          not individual NFL player awards.
          Annual trophy totals exclude playoffs.
        </p>

        <p className="msc-note">
          Filtering does not recalculate league
          winners. It only changes which verified
          historical achievements are displayed.
        </p>
      </section>
    </div>
  );
}
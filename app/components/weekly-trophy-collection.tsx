"use client";

import {
  useMemo,
  useState,
} from "react";

import {
  buildWeeklyTrophyCollection,
  type WeeklyTrophyEdition,
  type TrophyPhase,
  type TrophyType,
} from "../../lib/weekly-trophy-collection";

type Props = {
  seasons: readonly number[];
  editions?: readonly WeeklyTrophyEdition[];
};

export default function WeeklyTrophyCollection({
  seasons,
  editions = [],
}: Props) {
  const [season, setSeason] =
    useState<number | "all">("all");

  const [phase, setPhase] =
    useState<TrophyPhase>("regular");

  const [managerId, setManagerId] =
    useState("all");

  const [trophyType, setTrophyType] =
    useState<TrophyType | "all">("all");

  const collection = useMemo(
    () =>
      buildWeeklyTrophyCollection(
        editions,
        {
          season,
          phase,
          managerId,
          trophyType,
        }
      ),
    [
      editions,
      season,
      phase,
      managerId,
      trophyType,
    ]
  );

  const seasonOptions = [
    ...new Set([
      ...seasons,
      ...collection.availableSeasons,
    ]),
  ]
    .filter(
      year =>
        Number.isInteger(year) &&
        year >= 2020
    )
    .sort((a, b) => b - a);

  const available =
    collection.selectedSeasonCount > 0;

  const phaseLabel =
    phase === "regular"
      ? "Regular season"
      : phase === "playoffs"
        ? "Championship playoffs"
        : "Regular season and playoffs";

  const seasonLabel =
    season === "all"
      ? "All available seasons"
      : String(season);

  function resetFilters() {
    setSeason("all");
    setPhase("regular");
    setManagerId("all");
    setTrophyType("all");
  }

  return (
    <div className="wtc-root">
      <style>{`
        .wtc-root {
          margin-top: 28px;
        }

        .wtc-grid {
          display: grid;
          grid-template-columns:
            repeat(2, minmax(0, 1fr));
          gap: 16px;
        }

        .wtc-feature {
          border: 1px solid #476055;
          border-top: 4px solid #48d6a8;
          border-radius: 12px;
          background:
            linear-gradient(160deg,
              #263d32, #101e18);
          color: #ffffff;
          padding: 28px 20px;
          text-align: center;
        }

        .wtc-feature-bum {
          background:
            linear-gradient(160deg,
              #392323, #201717);
          border-color: #a43737;
        }

        .wtc-icon {
          font-size: 62px;
          line-height: 1.2;
          margin-bottom: 12px;
        }

        .wtc-feature h2 {
          font-family: Georgia, serif;
          font-size: clamp(24px, 4vw, 36px);
          margin: 10px 0;
        }

        .wtc-feature p {
          color: #e0e5e1;
          line-height: 1.7;
          font-size: 14px;
        }

        .wtc-total {
          font-size: 46px;
          font-weight: 900;
          color: #48d6a8;
          font-variant-numeric: tabular-nums;
          margin: 20px 0 6px;
        }

        .wtc-feature-bum .wtc-total {
          color: #ffb0a8;
        }

        .wtc-small {
          font-size: 11px;
          letter-spacing: 1px;
          font-weight: 800;
        }

        .wtc-filters {
          display: grid;
          grid-template-columns:
            repeat(auto-fit,
              minmax(min(100%, 180px), 1fr));
          gap: 14px;
          margin: 24px 0;
        }

        .wtc-filters label {
          display: flex;
          flex-direction: column;
          gap: 8px;
          font-size: 12px;
          font-weight: 800;
        }

        .wtc-filters select {
          width: 100%;
          padding: 12px;
          background: #f4f0e4;
          color: #14251f;
          border: 1px solid #c6beac;
          border-radius: 6px;
          font-size: 14px;
        }

        .wtc-filters select:focus-visible,
        .wtc-reset:focus-visible {
          outline: 3px solid #c9a64b;
          outline-offset: 3px;
        }

        .wtc-reset {
          border: 1px solid #476055;
          border-radius: 6px;
          background: #263d32;
          color: #ffffff;
          padding: 10px 16px;
          font-weight: 800;
          cursor: pointer;
        }

        .wtc-empty {
          border: 1px dashed #9b9b8a;
          border-radius: 10px;
          padding: 28px 18px;
          text-align: center;
          line-height: 1.8;
          margin: 20px 0;
        }

        .wtc-board {
          background: #f4f0e4;
          color: #14251f;
          border: 1px solid #c6beac;
          border-radius: 10px;
          padding: 20px;
          min-width: 0;
        }

        .wtc-board h3 {
          font-family: Georgia, serif;
          font-size: 25px;
          margin: 0 0 16px;
        }

        .wtc-board-row {
          display: grid;
          grid-template-columns:
            32px minmax(0, 1fr) 52px;
          gap: 10px;
          align-items: center;
          padding: 12px 0;
          border-bottom: 1px solid #d7d0bf;
        }

        .wtc-board-row:last-child {
          border-bottom: 0;
        }

        .wtc-board-rank {
          font-weight: 900;
          color: #66736b;
        }

        .wtc-board-name {
          font-weight: 800;
          overflow-wrap: anywhere;
        }

        .wtc-board-count {
          text-align: right;
          font-size: 22px;
          font-weight: 900;
          color: #197655;
        }

        .wtc-board-bum .wtc-board-count {
          color: #a43737;
        }

        .wtc-history {
          display: grid;
          grid-template-columns:
            repeat(auto-fit,
              minmax(min(100%, 250px), 1fr));
          gap: 14px;
          margin-top: 18px;
        }

        .wtc-trophy {
          background: #14251f;
          color: #ffffff;
          border: 1px solid #476055;
          border-left: 4px solid #48d6a8;
          border-radius: 9px;
          padding: 20px;
          overflow-wrap: anywhere;
        }

        .wtc-trophy-bum {
          background: #301d1d;
          border-color: #a43737;
        }

        .wtc-trophy h3 {
          margin: 12px 0;
          font-size: 20px;
        }

        .wtc-trophy-score {
          font-size: 32px;
          font-weight: 900;
          color: #48d6a8;
          margin-top: 14px;
        }

        .wtc-trophy-bum
        .wtc-trophy-score {
          color: #ffb0a8;
        }

        .wtc-section-title {
          font-family: Georgia, serif;
          font-size: clamp(28px, 4vw, 40px);
          margin: 36px 0 12px;
        }

        .wtc-note {
          font-size: 13px;
          line-height: 1.8;
          opacity: 0.85;
        }

        @media (max-width: 650px) {
          .wtc-grid {
            grid-template-columns: 1fr;
          }
        }
      `}</style>

      <section
        className="wtc-grid"
        aria-label="Weekly trophy totals"
      >
        <article className="wtc-feature">
          <div
            className="wtc-icon"
            aria-hidden="true"
          >
            🐐
          </div>

          <h2>GOAT OF THE WEEK</h2>

          <p>
            Awarded to the highest-scoring
            fantasy team each eligible week.
          </p>

          <div className="wtc-total">
            {available
              ? collection.goatCount
              : "—"}
          </div>

          <div className="wtc-small">
            {available
              ? "MATCHING TROPHIES"
              : "AWAITING VERIFIED RESULTS"}
          </div>
        </article>

        <article
          className="wtc-feature wtc-feature-bum"
        >
          <div
            className="wtc-icon"
            aria-hidden="true"
          >
            💀
          </div>

          <h2>BUM OF THE WEEK</h2>

          <p>
            Awarded to the lowest-scoring
            fantasy team each eligible week.
          </p>

          <div className="wtc-total">
            {available
              ? collection.bumCount
              : "—"}
          </div>

          <div className="wtc-small">
            {available
              ? "MATCHING TROPHIES"
              : "AWAITING VERIFIED RESULTS"}
          </div>
        </article>
      </section>

      <section
        className="card"
        style={{ marginTop: 24 }}
      >
        <div className="label">
          EXPLORE THE TROPHY COLLECTION
        </div>

        <div className="wtc-filters">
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
            SEASON PHASE

            <select
              value={phase}
              onChange={event =>
                setPhase(
                  event.target.value as TrophyPhase
                )
              }
            >
              <option value="regular">
                Regular Season
              </option>

              <option value="playoffs">
                Championship Playoffs
              </option>

              <option value="all">
                All Eligible Weeks
              </option>
            </select>
          </label>

          <label>
            MANAGER COLLECTION

            <select
              value={managerId}
              onChange={event =>
                setManagerId(event.target.value)
              }
            >
              <option value="all">
                All Managers
              </option>

              {collection.managers.map(
                manager => (
                  <option
                    key={manager.managerId}
                    value={manager.managerId}
                  >
                    {manager.managerName}
                  </option>
                )
              )}
            </select>
          </label>

          <label>
            TROPHY TYPE

            <select
              value={trophyType}
              onChange={event =>
                setTrophyType(
                  event.target.value as
                    TrophyType | "all"
                )
              }
            >
              <option value="all">
                All Trophies
              </option>

              <option value="goat">
                GOAT Trophies
              </option>

              <option value="bum">
                BUM Trophies
              </option>
            </select>
          </label>
        </div>

        <button
          type="button"
          className="wtc-reset"
          onClick={resetFilters}
        >
          Reset Filters
        </button>

        <p
          className="wtc-note"
          aria-live="polite"
        >
          {seasonLabel} • {phaseLabel}
          {" • "}
          {collection.availableSeasons.length}
          {" verified seasons available"}
        </p>
      </section>

      {!available && (
        <div className="wtc-empty">
          <h3>
            TROPHY COLLECTION PENDING
          </h3>

          <p>
            Verified and authorized historical
            results are not yet available for
            this selection.
          </p>

          <p>
            No fictional winners, placeholder
            scores or unverified trophy totals
            are displayed.
          </p>
        </div>
      )}

      <h2 className="wtc-section-title">
        TROPHY LEADERBOARDS
      </h2>

      <p className="wtc-note">
        Rankings use the selected season and
        phase. Manager and trophy-type filters
        apply to the individual collection below,
        not the league-wide rankings.
        Tied trophy totals share the same rank.
      </p>

      <div className="wtc-grid">
        {[
          {
            type: "goat",
            title: "🐐 Hall of Greatness",
            rows: collection.goatLeaderboard,
          },
          {
            type: "bum",
            title: "💀 Hall of Shame",
            rows: collection.bumLeaderboard,
          },
        ].map(board => (
          <section
            key={board.type}
            className={
              "wtc-board" +
              (
                board.type === "bum"
                  ? " wtc-board-bum"
                  : ""
              )
            }
          >
            <h3>{board.title}</h3>

            {!available ? (
              <p>
                Rankings pending verified
                historical results.
              </p>
            ) : (
              board.rows.map(manager => (
                <div
                  key={manager.managerId}
                  className="wtc-board-row"
                >
                  <div className="wtc-board-rank">
                    #{manager.rank}
                  </div>

                  <div className="wtc-board-name">
                    {manager.managerName}
                  </div>

                  <div className="wtc-board-count">
                    {manager.trophyCount}
                  </div>
                </div>
              ))
            )}
          </section>
        ))}
      </div>

      <h2 className="wtc-section-title">
        WEEKLY TROPHY HISTORY
      </h2>

      <p className="wtc-note">
        Each trophy preserves the original
        season, week, manager, historical team
        name and official fantasy team score.
      </p>

      {collection.history.length === 0 ? (
        <div className="wtc-empty">
          {available
            ? "No trophies match the selected filters."
            : "Historical trophy results pending."}
        </div>
      ) : (
        <section
          className="wtc-history"
          aria-label="Weekly trophy history"
        >
          {collection.history.map(trophy => (
            <article
              key={JSON.stringify([
                trophy.season,
                trophy.week,
                trophy.trophyType,
                trophy.managerId,
              ])}
              className={
                "wtc-trophy" +
                (
                  trophy.trophyType === "bum"
                    ? " wtc-trophy-bum"
                    : ""
                )
              }
            >
              <div className="wtc-small">
                {trophy.season}
                {" • WEEK "}
                {trophy.week}
              </div>

              <h3>
                {trophy.trophyType === "goat"
                  ? "🐐 GOAT OF THE WEEK"
                  : "💀 BUM OF THE WEEK"}
              </h3>

              <strong>
                {trophy.teamName}
              </strong>

              <p>{trophy.managerName}</p>

              <div className="wtc-trophy-score">
                {trophy.score.toFixed(2)}
              </div>

              <div className="wtc-small">
                FANTASY POINTS
              </div>

              <p className="wtc-note">
                {trophy.isPlayoffs
                  ? "Championship Playoffs"
                  : "Regular Season"}

                {trophy.shared
                  ? " • Shared Trophy"
                  : ""}
              </p>
            </article>
          ))}
        </section>
      )}

      <section
        className="card"
        style={{ marginTop: 32 }}
      >
        <div className="label">
          OFFICIAL TROPHY RULES
        </div>

        <h2>THE ANNUAL TROPHY RACE</h2>

        <p style={{ lineHeight: 1.8 }}>
          GOAT of the Year belongs to the
          manager whose team earns the most
          regular-season GOAT of the Week
          trophies.
        </p>

        <p style={{ lineHeight: 1.8 }}>
          BUM of the Year belongs to the
          manager whose team earns the most
          regular-season BUM of the Week
          trophies.
        </p>

        <p style={{ lineHeight: 1.8 }}>
          Playoff trophies are recorded
          separately. Consolation games are
          excluded. Tied weekly scores earn
          shared trophies, with one trophy
          credited to each eligible recipient.
        </p>

        <p className="wtc-note">
          All-time totals reflect available
          published seasons only. Missing
          seasons are not counted as zero.
        </p>
      </section>
    </div>
  );
}
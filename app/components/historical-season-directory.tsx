"use client";

import Link from "next/link";

import {
  useMemo,
  useState,
} from "react";

import type {
  SeasonRecap,
} from "../season-recaps";

type ArchiveFilter =
  | "all"
  | "available"
  | "pending";

type SortOrder =
  | "newest"
  | "oldest";

type Props = {
  recaps: readonly SeasonRecap[];
};

export default function HistoricalSeasonDirectory({
  recaps,
}: Props) {
  const [search, setSearch] =
    useState("");

  const [filter, setFilter] =
    useState<ArchiveFilter>("all");

  const [sort, setSort] =
    useState<SortOrder>("newest");

  const latestSeason = Math.max(
    2020,
    ...recaps.map(recap => recap.year)
  );

  const availableDocumentaries =
    recaps.filter(
      recap => Boolean(recap.videoUrl)
    ).length;

  const pendingDocumentaries =
    recaps.length - availableDocumentaries;

  const results = useMemo(() => {
    const query =
      search.trim().toLowerCase();

    return recaps
      .filter(recap => {
        const searchable = [
          recap.year,
          recap.title,
          recap.tagline,
          recap.theme,
          recap.champion ?? "",
        ].join(" ").toLowerCase();

        if (
          query &&
          !searchable.includes(query)
        ) {
          return false;
        }

        if (
          filter === "available" &&
          !recap.videoUrl
        ) {
          return false;
        }

        if (
          filter === "pending" &&
          recap.videoUrl
        ) {
          return false;
        }

        return true;
      })
      .sort(
        (a, b) =>
          sort === "newest"
            ? b.year - a.year
            : a.year - b.year
      );
  }, [
    recaps,
    search,
    filter,
    sort,
  ]);

  function resetFilters() {
    setSearch("");
    setFilter("all");
    setSort("newest");
  }

  return (
    <div className="hsd-root">
      <style>{`
        .hsd-root {
          margin-top: 28px;
        }

        .hsd-summary {
          display: grid;
          grid-template-columns:
            repeat(auto-fit,
              minmax(min(100%, 180px), 1fr));
          gap: 14px;
          margin: 24px 0;
        }

        .hsd-stat {
          background: #14251f;
          color: #ffffff;
          border: 1px solid #476055;
          border-top: 3px solid #c9a64b;
          border-radius: 10px;
          padding: 24px 16px;
          text-align: center;
        }

        .hsd-number {
          font-size: 42px;
          font-weight: 900;
          color: #48d6a8;
          font-variant-numeric: tabular-nums;
        }

        .hsd-label {
          font-size: 11px;
          font-weight: 900;
          letter-spacing: 1px;
          margin-top: 8px;
        }

        .hsd-filters {
          display: grid;
          grid-template-columns:
            repeat(auto-fit,
              minmax(min(100%, 210px), 1fr));
          gap: 14px;
          margin: 20px 0;
        }

        .hsd-filters label {
          display: flex;
          flex-direction: column;
          gap: 8px;
          font-size: 12px;
          font-weight: 900;
        }

        .hsd-filters input,
        .hsd-filters select {
          box-sizing: border-box;
          width: 100%;
          min-width: 0;
          background: #f4f0e4;
          color: #14251f;
          border: 1px solid #c6beac;
          border-radius: 6px;
          padding: 12px;
          font-size: 14px;
        }

        .hsd-reset {
          background: #263d32;
          color: #ffffff;
          border: 1px solid #476055;
          border-radius: 6px;
          padding: 12px 18px;
          font-weight: 900;
          cursor: pointer;
        }

        .hsd-filters input:focus-visible,
        .hsd-filters select:focus-visible,
        .hsd-reset:focus-visible {
          outline: 3px solid #c9a64b;
          outline-offset: 3px;
        }

        .hsd-grid {
          display: grid;
          grid-template-columns:
            repeat(auto-fit,
              minmax(min(100%, 285px), 1fr));
          gap: 20px;
          margin-top: 24px;
        }

        .hsd-season {
          display: flex;
          flex-direction: column;
          background: #f4f0e4;
          color: #14251f;
          border: 1px solid #c6beac;
          border-top: 4px solid #197655;
          border-radius: 10px;
          padding: 24px;
          min-width: 0;
          overflow-wrap: anywhere;
        }

        .hsd-season[data-latest="true"] {
          border-top-color: #c9a64b;
        }

        .hsd-season-year {
          font-family: Georgia, serif;
          font-size: clamp(54px, 9vw, 78px);
          line-height: 1;
          font-weight: 900;
          margin: 18px 0;
        }

        .hsd-status {
          display: inline-block;
          align-self: flex-start;
          font-size: 10px;
          font-weight: 900;
          letter-spacing: .5px;
          background: #e4e7dc;
          color: #14251f;
          padding: 7px 10px;
          border-radius: 4px;
        }

        .hsd-status[data-available="true"] {
          background: #d5eadc;
          color: #14553e;
        }

        .hsd-season h3 {
          font-family: Georgia, serif;
          font-size: 25px;
          margin: 12px 0;
        }

        .hsd-description {
          color: #52665a;
          font-size: 14px;
          line-height: 1.7;
        }

        .hsd-champion {
          background: #e5e9df;
          border-radius: 7px;
          padding: 16px;
          margin: 16px 0;
        }

        .hsd-champion-name {
          font-size: 16px;
          font-weight: 900;
          margin-top: 8px;
        }

        .hsd-features {
          display: grid;
          grid-template-columns:
            repeat(2, minmax(0, 1fr));
          gap: 12px;
          font-size: 12px;
          line-height: 1.5;
          margin: 12px 0 24px;
          flex: 1;
        }

        .hsd-link {
          display: block;
          background: #14251f;
          color: #ffffff !important;
          padding: 14px 16px;
          border-radius: 6px;
          text-decoration: none;
          text-align: center;
          font-size: 13px;
          font-weight: 900;
          margin-top: auto;
        }

        .hsd-empty {
          text-align: center;
          padding: 30px 20px;
          border: 1px dashed #9b9b8a;
          border-radius: 10px;
          margin-top: 24px;
        }

        .hsd-note {
          font-size: 13px;
          line-height: 1.8;
        }
      `}</style>

      <section
        className="hsd-summary"
        aria-label="Archive statistics"
      >
        {[
          {
            label: "SEASON ARCHIVES",
            value: recaps.length,
          },
          {
            label: "LATEST SEASON",
            value: latestSeason,
          },
          {
            label: "DOCUMENTARIES AVAILABLE",
            value: availableDocumentaries,
          },
          {
            label: "DOCUMENTARIES PENDING",
            value: pendingDocumentaries,
          },
        ].map(item => (
          <article
            key={item.label}
            className="hsd-stat"
          >
            <div className="hsd-number">
              {item.value}
            </div>

            <div className="hsd-label">
              {item.label}
            </div>
          </article>
        ))}
      </section>

      <section
        className="card"
        aria-label="Archive filters"
      >
        <div className="label">
          EXPLORE LEAGUE HISTORY
        </div>

        <div className="hsd-filters">
          <label>
            SEARCH SEASONS

            <input
              type="search"
              value={search}
              placeholder="Year, title or champion"
              onChange={event =>
                setSearch(event.target.value)
              }
            />
          </label>

          <label>
            DOCUMENTARY STATUS

            <select
              value={filter}
              onChange={event =>
                setFilter(
                  event.target.value as ArchiveFilter
                )
              }
            >
              <option value="all">
                All Seasons
              </option>

              <option value="available">
                Documentary Available
              </option>

              <option value="pending">
                Documentary Pending
              </option>
            </select>
          </label>

          <label>
            SORT SEASONS

            <select
              value={sort}
              onChange={event =>
                setSort(
                  event.target.value as SortOrder
                )
              }
            >
              <option value="newest">
                Newest First
              </option>

              <option value="oldest">
                Oldest First
              </option>
            </select>
          </label>
        </div>

        <button
          type="button"
          className="hsd-reset"
          onClick={resetFilters}
        >
          Reset Filters
        </button>

        <p
          className="hsd-note"
          aria-live="polite"
          data-testid="archive-result-count"
        >
          Showing {results.length} of{" "}
          {recaps.length} seasons
        </p>
      </section>

      <h2
        style={{
          fontFamily: "Georgia, serif",
          fontSize: "clamp(28px, 4vw, 44px)",
          margin: "36px 0 12px",
        }}
      >
        THE HISTORY BOOKS
      </h2>

      {results.length === 0 ? (
        <section
          className="hsd-empty"
          data-testid="archive-empty"
        >
          <h3>NO MATCHING SEASONS</h3>

          <p>
            Try another search or reset
            the archive filters.
          </p>
        </section>
      ) : (
        <section
          className="hsd-grid"
          aria-label="Historical season archives"
        >
          {results.map(recap => (
            <article
              key={recap.year}
              className="hsd-season"
              data-testid="season-archive-card"
              data-season={recap.year}
              data-latest={
                recap.year === latestSeason
              }
            >
              <div className="hsd-label">
                {recap.year === latestSeason
                  ? "LATEST SEASON"
                  : "LEAGUE HISTORY"}
              </div>

              <div className="hsd-season-year">
                {recap.year}
              </div>

              <span
                className="hsd-status"
                data-available={
                  Boolean(recap.videoUrl)
                }
              >
                {recap.videoUrl
                  ? "DOCUMENTARY AVAILABLE"
                  : "DOCUMENTARY PENDING"}
              </span>

              <h3>{recap.title}</h3>

              <p className="hsd-description">
                {recap.tagline}
              </p>

              <div className="hsd-champion">
                <div className="hsd-label">
                  🏆 LEAGUE CHAMPION
                </div>

                <div className="hsd-champion-name">
                  {recap.champion ??
                    "Awaiting verified results"}
                </div>
              </div>

              <div className="hsd-features">
                {[
                  "Season Finale",
                  "Season Overview",
                  "Final Standings",
                  "Playoff Bracket",
                  "Season Awards",
                  "Hall of Shame",
                ].map(label => (
                  <span key={label}>
                    • {label}
                  </span>
                ))}
              </div>

              <Link
                href={`/seasons/${recap.year}`}
                className="hsd-link"
              >
                VIEW {recap.year} ARCHIVE →
              </Link>
            </article>
          ))}
        </section>
      )}

      <section
        className="card"
        style={{ marginTop: 32 }}
      >
        <div className="label">
          HISTORICAL ARCHIVE POLICY
        </div>

        <h2>EVERY SEASON HAS A STORY</h2>

        <p className="hsd-note">
          Archive directories begin with
          the inaugural 2020 season.
          New season directories are
          automatically added each September
          using the America/Boise calendar.
        </p>

        <p className="hsd-note">
          A season directory does not
          indicate that its official results
          have been verified or published.
          Documentary availability is
          tracked separately from
          statistical verification.
        </p>

        <p className="hsd-note">
          Historical participants and
          original fantasy team names
          are preserved. Official statistics
          exclude consolation games.
        </p>

        <p className="hsd-note">
          Unverified champions, standings,
          player achievements and awards
          are never presented as
          confirmed historical results.
        </p>
      </section>
    </div>
  );
}
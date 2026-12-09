
"use client";

import { useState } from "react";

import {
  type SeasonRecordRow,
  type SeasonRankingMetric,
  rankSeasonRecords,
  rankAt,
  seasonRankingValue,
  formatRecordNumber,
  formatWinPercentage,
} from "../../lib/record-book-ranking";

type Props = {
  kind: "standings" | "scoring";
  primaryRows: readonly SeasonRecordRow[];
  secondaryRows: readonly SeasonRecordRow[];
  recordsAvailable: boolean;
};

export default function SeasonRecordTable({
  kind,
  primaryRows,
  secondaryRows,
  recordsAvailable,
}: Props) {
  const standings = kind === "standings";

  const primaryMetric: SeasonRankingMetric =
    standings ? "wins" : "pointsFor";

  const secondaryMetric: SeasonRankingMetric =
    standings
      ? "winPercentage"
      : "pointsPerGame";

  const [secondary, setSecondary] =
    useState(false);

  const metric = secondary
    ? secondaryMetric
    : primaryMetric;

  const rows = rankSeasonRecords(
    secondary ? secondaryRows : primaryRows,
    metric
  );

  const values = rows.map(
    row => seasonRankingValue(row, metric)
  );

  const primaryLabel = standings
    ? "Most Wins"
    : "Total Points";

  const secondaryLabel = standings
    ? "Win Percentage"
    : "Points Per Game";

  return (
    <div className="season-record-table">

      <div
        className="season-controls"
        aria-label="Season ranking metric"
      >

        <button
          type="button"
          aria-pressed={!secondary}
          onClick={() => setSecondary(false)}
        >
          {primaryLabel}
        </button>

        <button
          type="button"
          aria-pressed={secondary}
          onClick={() => setSecondary(true)}
        >
          {secondaryLabel}
        </button>

      </div>

      <p className="season-note">
        Ranked by{" "}
        {secondary
          ? secondaryLabel
          : primaryLabel}.
        Completed seasons only.
      </p>

      {rows.length === 0 ? (
        <p className="season-empty">
          {recordsAvailable
            ? "No qualifying completed seasons."
            : "Awaiting verified historical results."}
        </p>
      ) : (
        <div className="season-scroll">

          <table>

            <thead>
              <tr>
                <th>RANK</th>
                <th>MANAGER</th>
                <th>SEASON</th>
                <th>GAMES</th>
                <th>W-L-T</th>

                <th
                  aria-sort={
                    metric === "winPercentage"
                      ? "descending"
                      : undefined
                  }
                >
                  WIN %
                </th>

                <th
                  aria-sort={
                    metric === "pointsFor"
                      ? "descending"
                      : undefined
                  }
                >
                  POINTS
                </th>

                <th
                  aria-sort={
                    metric === "pointsPerGame"
                      ? "descending"
                      : undefined
                  }
                >
                  PPG
                </th>

              </tr>
            </thead>

            <tbody>

              {rows.map((row, index) => (
                <tr
                  key={`${row.managerName}-${row.season}-${index}`}
                >

                  <td>
                    #{rankAt(values, index)}
                  </td>

                  <td>
                    <strong>
                      {row.managerName}
                    </strong>
                  </td>

                  <td>{row.season}</td>

                  <td>
                    {row.wins +
                      row.losses +
                      row.ties}
                  </td>

                  <td
                    className={
                      metric === "wins"
                        ? "season-value"
                        : ""
                    }
                  >
                    {row.wins}-
                    {row.losses}-
                    {row.ties}
                  </td>

                  <td
                    className={
                      metric === "winPercentage"
                        ? "season-value"
                        : ""
                    }
                  >
                    {formatWinPercentage(
                      row.winPercentage
                    )}
                  </td>

                  <td
                    className={
                      metric === "pointsFor"
                        ? "season-value"
                        : ""
                    }
                  >
                    {formatRecordNumber(
                      row.pointsFor,
                      2
                    )}
                  </td>

                  <td
                    className={
                      metric === "pointsPerGame"
                        ? "season-value"
                        : ""
                    }
                  >
                    {formatRecordNumber(
                      row.pointsPerGame,
                      2
                    )}
                  </td>

                </tr>
              ))}

            </tbody>

          </table>

        </div>
      )}

      <style jsx>{`
        .season-record-table {
          color: #14251f;
        }

        .season-controls {
          display: flex;
          flex-wrap: wrap;
          gap: 8px;
          padding: 16px 16px 0;
        }

        button {
          background: #edf5f0;
          border: 1px solid #d5e2d9;
          color: #14251f;
          border-radius: 7px;
          padding: 10px 14px;
          font-size: 12px;
          font-weight: 800;
          cursor: pointer;
        }

        button[aria-pressed="true"] {
          background: #20382e;
          border-color: #20382e;
          color: #ffffff;
        }

        button:focus-visible {
          outline: 2px solid #197655;
          outline-offset: 3px;
        }

        .season-note {
          color: #68736d;
          font-size: 12px;
          line-height: 1.6;
          padding: 0 16px;
          margin: 12px 0 16px;
        }

        .season-scroll {
          overflow-x: auto;
        }

        table {
          width: 100%;
          min-width: 720px;
          border-collapse: collapse;
          text-align: left;
        }

        th {
          background: #edf5f0;
          color: #52665a;
          padding: 14px 12px;
          font-size: 11px;
          white-space: nowrap;
        }

        td {
          padding: 14px 12px;
          font-size: 13px;
          border-bottom: 1px solid #e2e9e4;
          white-space: nowrap;
          color: #14251f;
        }

        .season-value {
          color: #197655;
          font-weight: 900;
          font-variant-numeric: tabular-nums;
        }

        .season-empty {
          padding: 30px 18px;
          color: #68736d;
          text-align: center;
          font-size: 13px;
        }
      `}</style>

    </div>
  );
}

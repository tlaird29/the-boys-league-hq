"use client";

import { useState } from "react";

import Link from "next/link";

import SeasonRecapPlayer
  from "../season-recap-player";

import type {
  SeasonRecap,
} from "../season-recaps";

import {
  createPendingSeasonAwards,
  type SeasonAward,
} from "../../lib/season-award-types";

import SeasonAwardCard
  from "./season-award-card";

export type AnnualAwardsEdition = {
  season: number;
  seasonComplete: boolean;
  historicalCoverageVerified: boolean;
  publicationAuthorized: boolean;
  awards: readonly SeasonAward[];
};

type Props = {
  recaps: readonly SeasonRecap[];
  editions?: readonly AnnualAwardsEdition[];
};

type AwardFilter =
  | "all"
  | "honors"
  | "shame";

const FILTERS = [
  {
    id: "all",
    label: "All Awards",
  },
  {
    id: "honors",
    label: "Hall of Honors",
  },
  {
    id: "shame",
    label: "Hall of Shame",
  },
] as const;

function FeaturedTrophy({
  award,
}: {
  award: SeasonAward;
}) {
  const isChampion =
    award.id === "champion";

  const isBum =
    award.id === "bum-of-year";

  const accent = isBum
    ? "#ffb0a8"
    : isChampion
      ? "#e9c875"
      : "#48d6a8";

  const hasWinner =
    award.recipients.length > 0 &&
    (
      award.status === "calculated" ||
      award.status === "approved"
    );

  return (
    <article
      className="aac-featured-trophy"
      style={{
        background: isBum
          ? "linear-gradient(160deg, #392323, #201717)"
          : "linear-gradient(160deg, #263d32, #101e18)",
        borderColor: accent,
      }}
    >
      <div
        className="aac-trophy-year"
        style={{ color: accent }}
      >
        {award.season} OFFICIAL TROPHY
      </div>

      <div
        aria-hidden="true"
        className="aac-trophy-icon"
      >
        {award.icon}
      </div>

      <h3
        className="aac-trophy-title"
        style={{ color: accent }}
      >
        {award.name.toUpperCase()}
      </h3>

      <p className="aac-trophy-description">
        {award.description}
      </p>

      {hasWinner ? (
        <div>
          {award.recipients.length > 1 && (
            <div
              className="aac-trophy-status"
              style={{ color: accent }}
            >
              SHARED TROPHY
            </div>
          )}

          {award.recipients.map(
            (recipient, index) => (
              <div
                key={
                  recipient.managerId +
                  ":" +
                  index
                }
                className="aac-trophy-winner"
              >
                <div className="aac-winner-team">
                  {recipient.teamName}
                </div>

                <div className="aac-winner-manager">
                  {recipient.managerName}
                </div>

                {typeof recipient.value ===
                  "number" &&
                  Number.isFinite(
                    recipient.value
                  ) &&
                  !isChampion && (
                    <div
                      className="aac-trophy-total"
                      style={{ color: accent }}
                    >
                      {recipient.value}

                      <span>
                        {recipient.value === 1
                          ? " TROPHY"
                          : " TROPHIES"}
                      </span>
                    </div>
                  )}
              </div>
            )
          )}
        </div>
      ) : (
        <div className="aac-trophy-pending">
          <strong>
            {isChampion
              ? "CHAMPION PENDING"
              : "WINNER PENDING"}
          </strong>

          <p>
            Awaiting verified and
            authorized season results.
          </p>
        </div>
      )}

      {isChampion && (
        <Link
          href="/rafters"
          style={{
            color: accent,
            fontSize: 12,
            fontWeight: 800,
            display: "inline-block",
            marginTop: 16,
          }}
        >
          Visit Championship Rafters →
        </Link>
      )}
    </article>
  );
}

export default function AnnualAwardsCollection({
  recaps,
  editions = [],
}: Props) {
  const seasons = [
    ...new Set([
      2020,
      ...recaps.map(recap => recap.year),
      ...editions
        .filter(
          edition =>
            edition.seasonComplete &&
            edition.historicalCoverageVerified &&
            edition.publicationAuthorized
        )
        .map(edition => edition.season),
    ]),
  ]
    .filter(
      season =>
        Number.isInteger(season) &&
        season >= 2020
    )
    .sort((a, b) => b - a);

  const [selectedSeason, setSelectedSeason] =
    useState(seasons[0] ?? 2020);

  const [filter, setFilter] =
    useState<AwardFilter>("all");

  const selectedRecap = recaps.find(
    recap => recap.year === selectedSeason
  );

  const matchingEditions = editions.filter(
    edition =>
      edition.season === selectedSeason
  );

  const edition =
    matchingEditions.length === 1
      ? matchingEditions[0]
      : undefined;

  const mayDisplayResults =
    edition?.seasonComplete === true &&
    edition.historicalCoverageVerified === true &&
    edition.publicationAuthorized === true;

  const pendingAwards =
    createPendingSeasonAwards(
      selectedSeason,
      edition?.seasonComplete === true
    );

  const awards: SeasonAward[] =
    pendingAwards.map(pending => {
      if (!mayDisplayResults || !edition) {
        return {
          ...pending,
          explanation:
            "Awaiting verified season evidence and publication authorization.",
        };
      }

      const matching = edition.awards.filter(
        award =>
          award.season === selectedSeason &&
          award.id === pending.id &&
          award.method === pending.method
      );

      if (matching.length !== 1) {
        return pending;
      }

      const supplied = matching[0];

      const validStatus =
        (
          pending.method === "automatic" &&
          supplied.status === "calculated"
        ) ||
        (
          pending.method === "review" &&
          supplied.status === "approved"
        );

      const validRecipients =
        supplied.recipients.length > 0 &&
        supplied.recipients.every(
          recipient =>
            typeof recipient.managerId ===
              "string" &&
            recipient.managerId.trim().length > 0 &&
            typeof recipient.managerName ===
              "string" &&
            recipient.managerName.trim().length > 0 &&
            typeof recipient.teamName ===
              "string" &&
            recipient.teamName.trim().length > 0
        );

      const isAnnualTrophy =
        pending.id === "goat-of-year" ||
        pending.id === "bum-of-year";

      const validTrophyRecipients =
        !isAnnualTrophy ||
        supplied.recipients.every(
          recipient =>
            !recipient.playerName &&
            recipient.unit === "trophies" &&
            typeof recipient.value === "number" &&
            Number.isInteger(recipient.value) &&
            recipient.value > 0
        );

      if (
        validStatus &&
        validRecipients &&
        validTrophyRecipients
      ) {
        return {
          ...pending,
          status: supplied.status,

          recipients: supplied.recipients.map(
            recipient => ({
              managerId: recipient.managerId,
              managerName: recipient.managerName,
              teamName: recipient.teamName,
              playerName: recipient.playerName,
              value: recipient.value,
              unit: recipient.unit,
              week: recipient.week,
              evidence: "",
            })
          ),

          explanation:
            pending.method === "automatic"
              ? "Calculated from verified season results."
              : "Approved through the commissioner review process.",
        };
      }

      if (
        pending.method === "review" &&
        supplied.status === "awaiting-review"
      ) {
        return {
          ...pending,
          status: "awaiting-review",
          explanation:
            "Commissioner review is pending.",
        };
      }

      return pending;
    });

  const honors = awards.filter(
    award => award.group === "honors"
  );

  const shame = awards.filter(
    award => award.group === "shame"
  );

  const completedAwards = awards.filter(
    award =>
      award.recipients.length > 0 &&
      (
        award.status === "calculated" ||
        award.status === "approved"
      )
  ).length;

  const featured = [
    "champion",
    "goat-of-year",
    "bum-of-year",
  ].flatMap(id =>
    awards.filter(award => award.id === id)
  );

  const progress =
    awards.length > 0
      ? completedAwards / awards.length * 100
      : 0;

  return (
    <div className="aac-root">
      <style>{`
        .aac-root {
          margin-top: 28px;
        }

        .aac-season-nav {
          display: flex;
          flex-wrap: wrap;
          gap: 9px;
          margin: 16px 0 24px;
        }

        .aac-season-button {
          background: #263d32;
          color: #ffffff;
          border: 1px solid #476055;
          border-radius: 6px;
          padding: 12px 19px;
          font-size: 15px;
          font-weight: 900;
          cursor: pointer;
        }

        .aac-season-button[aria-pressed="true"] {
          background: #48d6a8;
          color: #14251f;
          border-color: #48d6a8;
        }

        .aac-season-button:focus-visible,
        .aac-filter:focus-visible {
          outline: 3px solid #c9a64b;
          outline-offset: 3px;
        }

        .aac-edition-heading {
          background: #f4f0e4;
          color: #14251f;
          border: 1px solid #c6beac;
          border-radius: 10px;
          padding: clamp(20px, 4vw, 36px);
          text-align: center;
        }

        .aac-edition-kicker {
          font-size: 11px;
          font-weight: 900;
          letter-spacing: 2px;
        }

        .aac-edition-title {
          font-family: Georgia, serif;
          font-size: clamp(36px, 6vw, 64px);
          line-height: 1.05;
          margin: 15px 0;
        }

        .aac-edition-description {
          line-height: 1.7;
          color: #555e57;
          max-width: 700px;
          margin: 0 auto;
        }

        .aac-featured-grid {
          display: grid;
          grid-template-columns:
            repeat(3, minmax(0, 1fr));
          gap: 16px;
          margin-top: 20px;
        }

        .aac-featured-trophy {
          color: #ffffff;
          border: 1px solid;
          border-top-width: 4px;
          border-radius: 12px;
          padding: 26px 18px;
          text-align: center;
          min-width: 0;
        }

        .aac-trophy-year {
          font-size: 10px;
          font-weight: 900;
          letter-spacing: 1.5px;
        }

        .aac-trophy-icon {
          font-size: 66px;
          line-height: 1.2;
          margin: 22px 0 16px;
        }

        .aac-trophy-title {
          font-family: Georgia, serif;
          font-size: clamp(21px, 3vw, 29px);
          line-height: 1.15;
          margin: 12px 0;
        }

        .aac-trophy-description {
          color: #e0e5e1;
          font-size: 13px;
          line-height: 1.7;
          min-height: 64px;
        }

        .aac-trophy-pending {
          background: rgba(0, 0, 0, 0.22);
          border: 1px dashed rgba(255, 255, 255, 0.25);
          border-radius: 8px;
          padding: 18px 12px;
          margin-top: 20px;
        }

        .aac-trophy-pending strong {
          font-size: 17px;
          letter-spacing: 0.5px;
        }

        .aac-trophy-pending p {
          color: #d0d9d2;
          font-size: 12px;
          line-height: 1.6;
          margin-bottom: 0;
        }

        .aac-trophy-status {
          font-size: 11px;
          font-weight: 900;
          letter-spacing: 1px;
          margin-top: 16px;
        }

        .aac-trophy-winner {
          border-top: 1px solid rgba(255, 255, 255, 0.2);
          padding-top: 18px;
          margin-top: 18px;
        }

        .aac-winner-team {
          font-size: 24px;
          font-weight: 900;
          overflow-wrap: anywhere;
        }

        .aac-winner-manager {
          font-size: 14px;
          color: #d0d9d2;
          margin-top: 7px;
        }

        .aac-trophy-total {
          font-size: 46px;
          font-weight: 900;
          font-variant-numeric: tabular-nums;
          margin-top: 14px;
        }

        .aac-trophy-total span {
          display: block;
          font-size: 11px;
          letter-spacing: 1.5px;
        }

        .aac-stats {
          display: grid;
          grid-template-columns:
            repeat(3, minmax(0, 1fr));
          gap: 12px;
          margin-top: 20px;
        }

        .aac-stat {
          background: #14251f;
          color: #ffffff;
          border: 1px solid #476055;
          border-radius: 8px;
          padding: 18px;
          text-align: center;
        }

        .aac-stat-label {
          color: #d0d9d2;
          font-size: 10px;
          font-weight: 900;
          letter-spacing: 0.7px;
        }

        .aac-stat-value {
          color: #48d6a8;
          font-size: 32px;
          font-weight: 900;
          margin-top: 8px;
        }

        .aac-progress {
          height: 7px;
          background: #476055;
          border-radius: 999px;
          overflow: hidden;
          margin-top: 18px;
        }

        .aac-progress-fill {
          height: 100%;
          background: #48d6a8;
        }

        .aac-filters {
          display: flex;
          flex-wrap: wrap;
          gap: 10px;
          margin: 28px 0;
        }

        .aac-filter {
          background: #edf5f0;
          color: #14251f;
          border: 1px solid #dce7df;
          border-radius: 999px;
          padding: 11px 18px;
          font-size: 12px;
          font-weight: 800;
          cursor: pointer;
        }

        .aac-filter[aria-pressed="true"] {
          background: #197655;
          color: #ffffff;
          border-color: #197655;
        }

        .aac-section {
          margin-top: 34px;
        }

        .aac-section-heading {
          border-bottom: 2px solid #197655;
          padding-bottom: 12px;
        }

        .aac-section-heading h2 {
          font-family: Georgia, serif;
          font-size: clamp(28px, 4vw, 42px);
          margin: 8px 0;
        }

        .aac-shame-heading {
          border-bottom-color: #a43737;
        }

        .aac-award-grid {
          display: grid;
          grid-template-columns:
            repeat(3, minmax(0, 1fr));
          gap: 16px;
          margin-top: 20px;
        }

        @media (max-width: 950px) {
          .aac-award-grid {
            grid-template-columns:
              repeat(2, minmax(0, 1fr));
          }

          .aac-featured-grid {
            grid-template-columns:
              repeat(2, minmax(0, 1fr));
          }

          .aac-featured-grid > :first-child {
            grid-column: 1 / -1;
          }
        }

        @media (max-width: 600px) {
          .aac-featured-grid,
          .aac-award-grid {
            grid-template-columns: 1fr;
          }

          .aac-stat {
            padding: 12px 6px;
          }

          .aac-stat-value {
            font-size: 25px;
          }

          .aac-stat-label {
            font-size: 9px;
          }

          .aac-season-button {
            padding: 10px 14px;
          }

          .aac-trophy-description {
            min-height: 0;
          }
        }
      `}</style>

      <div className="label">
        SELECT A SEASON
      </div>

      <nav
        className="aac-season-nav"
        aria-label="Select award season"
      >
        {seasons.map(season => (
          <button
            type="button"
            key={season}
            className="aac-season-button"
            aria-pressed={
              selectedSeason === season
            }
            onClick={() => {
              setSelectedSeason(season);
              setFilter("all");
            }}
          >
            {season}
          </button>
        ))}
      </nav>

      <section className="aac-edition-heading">
        <div className="aac-edition-kicker">
          THE BOYS • ANNUAL EDITION
        </div>

        <h2 className="aac-edition-title">
          THE {selectedSeason} AWARDS
        </h2>

        <p className="aac-edition-description">
          The champions, legends,
          disasters and unforgettable
          moments that defined the season.
        </p>
      </section>

      <section
        className="aac-featured-grid"
        aria-label="Featured annual trophies"
      >
        {featured.map(award => (
          <FeaturedTrophy
            key={award.id}
            award={award}
          />
        ))}
      </section>

      <div className="aac-stats">
        <div className="aac-stat">
          <div className="aac-stat-label">
            HALL OF HONORS
          </div>

          <div className="aac-stat-value">
            {honors.length}
          </div>
        </div>

        <div className="aac-stat">
          <div className="aac-stat-label">
            HALL OF SHAME
          </div>

          <div className="aac-stat-value">
            {shame.length}
          </div>
        </div>

        <div className="aac-stat">
          <div className="aac-stat-label">
            AWARDS FINALIZED
          </div>

          <div className="aac-stat-value">
            {completedAwards}/{awards.length}
          </div>
        </div>
      </div>

      <div
        className="aac-progress"
        role="progressbar"
        aria-label="Annual awards finalized"
        aria-valuemin={0}
        aria-valuemax={awards.length}
        aria-valuenow={completedAwards}
      >
        <div
          className="aac-progress-fill"
          style={{ width: `${progress}%` }}
        />
      </div>

      <p
        className="muted"
        aria-live="polite"
        style={{
          fontSize: 13,
          lineHeight: 1.7,
          marginTop: 12,
        }}
      >
        {mayDisplayResults
          ? "Authorized season results are available. Reviewed awards require commissioner approval."
          : "Award winners remain unpublished until verified season evidence and publication authorization are available."}
      </p>

      {selectedRecap && (
        <SeasonRecapPlayer
          recap={selectedRecap}
        />
      )}

      <div
        className="aac-filters"
        aria-label="Filter award categories"
      >
        {FILTERS.map(item => (
          <button
            key={item.id}
            type="button"
            className="aac-filter"
            aria-pressed={filter === item.id}
            onClick={() => setFilter(item.id)}
          >
            {item.label}
          </button>
        ))}
      </div>

      {filter !== "shame" && (
        <section className="aac-section">
          <div className="aac-section-heading">
            <div className="label">
              THE BEST OF {selectedSeason}
            </div>

            <h2>🏆 HALL OF HONORS</h2>

            <p
              className="muted"
              style={{ lineHeight: 1.7 }}
            >
              The performances and decisions
              that earned a permanent place
              in league history.
            </p>
          </div>

          <div className="aac-award-grid">
            {honors.map(award => (
              <SeasonAwardCard
                key={award.id}
                award={award}
              />
            ))}
          </div>
        </section>
      )}

      {filter !== "honors" && (
        <section className="aac-section">
          <div
            className={
              "aac-section-heading " +
              "aac-shame-heading"
            }
          >
            <div
              style={{
                color: "#a43737",
                fontSize: 11,
                fontWeight: 900,
                letterSpacing: 1.5,
              }}
            >
              THE PERMANENT RECEIPTS
            </div>

            <h2>💀 HALL OF SHAME</h2>

            <p
              className="muted"
              style={{ lineHeight: 1.7 }}
            >
              Some seasons end with
              championship banners.
              Others end with an exhibit
              in the Hall of Shame.
            </p>
          </div>

          <div className="aac-award-grid">
            {shame.map(award => (
              <SeasonAwardCard
                key={award.id}
                award={award}
              />
            ))}
          </div>
        </section>
      )}

      <div
        style={{
          display: "flex",
          flexWrap: "wrap",
          gap: 12,
          marginTop: 30,
        }}
      >
        {selectedRecap && (
          <Link
            className="button"
            href={`/seasons/${selectedSeason}`}
          >
            View {selectedSeason} Season Archive
          </Link>
        )}

        <Link
          className="button"
          href="/seasons"
        >
          All Season Archives
        </Link>

        <Link
          className="button"
          href="/records"
        >
          All-Time Record Book
        </Link>
      </div>
    </div>
  );
}
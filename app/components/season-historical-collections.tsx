"use client";

import Link from "next/link";

import {
  useState,
  type ReactNode,
} from "react";

import WeeklyTrophyCollection
  from "./weekly-trophy-collection";

import ManagerSuperlativeCollection
  from "./manager-superlative-collection";

import PlayerSuperlativeCollection
  from "./player-superlative-collection";

import type {
  WeeklyTrophyEdition,
} from "../../lib/weekly-trophy-collection";

import {
  MANAGER_SUPERLATIVE_CATEGORIES,
  type ManagerSuperlativeEdition,
} from "../../lib/manager-superlative-collection";

import {
  PLAYER_SUPERLATIVE_CATEGORIES,
  type PlayerSuperlativeEdition,
} from "../../lib/player-superlative-collection";

type Props = {
  year: number;

  weeklyEditions?: readonly WeeklyTrophyEdition[];

  managerEditions?: readonly ManagerSuperlativeEdition[];

  playerEditions?: readonly PlayerSuperlativeEdition[];
};

type CollectionSectionProps = {
  id: string;
  year: number;
  icon: string;
  title: string;
  description: string;
  detail: string;
  archiveHref: string;
  children: ReactNode;
};

function CollectionSection({
  id,
  year,
  icon,
  title,
  description,
  detail,
  archiveHref,
  children,
}: CollectionSectionProps) {
  const [expanded, setExpanded] =
    useState(false);

  const panelId = `${id}-content`;

  return (
    <section
      id={id}
      className="shc-section"
      data-testid={id}
      data-season={year}
    >
      <div className="shc-header">
        <div className="shc-heading">
          <div
            className="shc-icon"
            aria-hidden="true"
          >
            {icon}
          </div>

          <div className="shc-heading-text">
            <div className="shc-kicker">
              THE BOYS • {year} SEASON
            </div>

            <h2>{title}</h2>

            <p>{description}</p>
          </div>
        </div>

        <div className="shc-detail">
          {detail}
        </div>

        <div className="shc-actions">
          <button
            type="button"
            className="shc-toggle"
            aria-expanded={expanded}
            aria-controls={panelId}
            data-testid={`${id}-toggle`}
            onClick={() =>
              setExpanded(current => !current)
            }
          >
            {expanded
              ? "Collapse Collection"
              : "Explore Collection"}

            <span aria-hidden="true">
              {expanded ? " −" : " +"}
            </span>
          </button>

          <Link
            href={archiveHref}
            className="shc-archive-link"
          >
            View All Seasons →
          </Link>
        </div>
      </div>

      <div
        id={panelId}
        hidden={!expanded}
        className="shc-content"
      >
        {expanded && children}
      </div>
    </section>
  );
}

const EMPTY_WEEKLY_EDITIONS:
  readonly WeeklyTrophyEdition[] = [];

const EMPTY_MANAGER_EDITIONS:
  readonly ManagerSuperlativeEdition[] = [];

const EMPTY_PLAYER_EDITIONS:
  readonly PlayerSuperlativeEdition[] = [];

export default function SeasonHistoricalCollections({
  year,
  weeklyEditions = EMPTY_WEEKLY_EDITIONS,
  managerEditions = EMPTY_MANAGER_EDITIONS,
  playerEditions = EMPTY_PLAYER_EDITIONS,
}: Props) {
  // Restrict every embedded collection
  // to the requested historical season.
  //
  // Even if a future archive reader supplies
  // multiple seasons, other seasons must not
  // appear in this individual archive.

  const seasonWeeklyEditions =
    weeklyEditions.filter(
      edition => edition.season === year
    );

  const seasonManagerEditions =
    managerEditions.filter(
      edition => edition.season === year
    );

  const seasonPlayerEditions =
    playerEditions.filter(
      edition => edition.season === year
    );

  return (
    <div
      className="shc-root"
      data-testid="season-historical-collections"
    >
      <style>{`
        .shc-root {
          display: grid;
          gap: 24px;
          margin-top: 28px;
          min-width: 0;
        }

        .shc-section {
          min-width: 0;
          scroll-margin-top: 140px;
          border: 1px solid #476055;
          border-radius: 12px;
        }

        .shc-header {
          background: #14251f;
          color: #ffffff;
          border-top: 3px solid #c9a64b;
          border-radius: 11px;
          padding: clamp(20px, 4vw, 32px);
        }

        .shc-heading {
          display: flex;
          align-items: flex-start;
          gap: 18px;
          min-width: 0;
        }

        .shc-icon {
          display: grid;
          place-items: center;
          background: #263d32;
          border: 1px solid #476055;
          border-radius: 12px;
          width: 64px;
          height: 64px;
          flex-shrink: 0;
          font-size: 34px;
        }

        .shc-heading-text {
          min-width: 0;
          flex: 1;
        }

        .shc-kicker {
          color: #e9c875;
          font-size: 10px;
          font-weight: 900;
          letter-spacing: 1.5px;
          line-height: 1.6;
        }

        .shc-heading h2 {
          font-family: Georgia, serif;
          font-size: clamp(25px, 4vw, 40px);
          line-height: 1.15;
          margin: 12px 0;
          overflow-wrap: anywhere;
        }

        .shc-heading p {
          color: #dce7df;
          font-size: 14px;
          line-height: 1.7;
          margin: 10px 0;
        }

        .shc-detail {
          margin-top: 18px;
          padding: 14px 16px;
          border: 1px solid #476055;
          border-radius: 7px;
          background: #20382e;
          color: #dce7df;
          font-size: 13px;
          line-height: 1.7;
        }

        .shc-actions {
          display: flex;
          flex-wrap: wrap;
          align-items: center;
          gap: 12px;
          margin-top: 20px;
        }

        .shc-toggle,
        .shc-archive-link {
          box-sizing: border-box;
          display: inline-block;
          padding: 13px 18px;
          border-radius: 6px;
          font-size: 13px;
          font-weight: 900;
          text-decoration: none;
          text-align: center;
        }

        .shc-toggle {
          background: #48d6a8;
          color: #14251f;
          border: 1px solid #48d6a8;
          cursor: pointer;
        }

        .shc-archive-link {
          background: #263d32;
          color: #ffffff !important;
          border: 1px solid #476055;
        }

        .shc-toggle:focus-visible,
        .shc-archive-link:focus-visible {
          outline: 3px solid #e9c875;
          outline-offset: 4px;
        }

        .shc-content {
          padding: clamp(12px, 3vw, 24px);
          min-width: 0;
        }

        .shc-content[hidden] {
          display: none;
        }

        @media (max-width: 600px) {
          .shc-heading {
            flex-direction: column;
          }

          .shc-icon {
            width: 52px;
            height: 52px;
            font-size: 28px;
          }

          .shc-actions {
            align-items: stretch;
            flex-direction: column;
          }

          .shc-toggle,
          .shc-archive-link {
            width: 100%;
          }
        }
      `}</style>

      <CollectionSection
        id="weekly-trophies"
        year={year}
        icon="🐐"
        title="THE WEEKLY TROPHY ROOM"
        description={
          `Every weekly GOAT and BUM team trophy ` +
          `from the ${year} season.`
        }
        detail={
          "Regular-season and championship-playoff " +
          "trophies are tracked separately. " +
          "Annual GOAT and BUM awards use " +
          "regular-season trophies only."
        }
        archiveHref="/awards/weekly"
      >
        <WeeklyTrophyCollection
          seasons={[year]}
          editions={seasonWeeklyEditions}
        />
      </CollectionSection>

      <CollectionSection
        id="manager-superlatives"
        year={year}
        icon="👑"
        title="MANAGER SUPERLATIVES"
        description={
          `The greatest managerial achievements ` +
          `and toughest moments of ${year}.`
        }
        detail={
          `${MANAGER_SUPERLATIVE_CATEGORIES.length} ` +
          "official categories covering records, " +
          "scoring averages, streaks, schedules, " +
          "trophies and matchup margins."
        }
        archiveHref="/awards/managers"
      >
        <ManagerSuperlativeCollection
          seasons={[year]}
          editions={seasonManagerEditions}
        />
      </CollectionSection>

      <CollectionSection
        id="player-superlatives"
        year={year}
        icon="🏈"
        title="PLAYER SUPERLATIVES"
        description={
          `The individual fantasy performances ` +
          `that defined the ${year} season.`
        }
        detail={
          `${PLAYER_SUPERLATIVE_CATEGORIES.length} ` +
          "official categories based on verified " +
          "starting-lineup performances. Bench " +
          "production and consolation games are excluded."
        }
        archiveHref="/awards/players"
      >
        <PlayerSuperlativeCollection
          seasons={[year]}
          editions={seasonPlayerEditions}
        />
      </CollectionSection>
    </div>
  );
}
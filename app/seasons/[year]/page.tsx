import Link from "next/link";

import { notFound } from "next/navigation";

import SeasonRecapPlayer
  from "../../season-recap-player";

import {
  getSeasonRecaps,
} from "../../season-recaps";

import SeasonOverview
  from "../../components/season-overview";

import SeasonStandings
  from "../../components/season-standings";

import SeasonPlayoffBracket
  from "../../components/season-playoff-bracket";

import SeasonHistoricalCollections
  from "../../components/season-historical-collections";

import {
  SEASON_AWARD_DEFINITIONS,
  type AwardDefinition,
  type SeasonAward,
} from "../../../lib/season-award-types";

import {
  loadAuthorizedSeasonArchive,
  getPublishedDocumentaryLinks,
} from "../../../lib/published-documentary-service";

import {
  adaptPublishedSeasonArchive,
} from "../../../lib/published-season-presentation";

export const dynamic = "force-dynamic";

export const dynamicParams = true;

type PageProps = {
  params: Promise<{ year: string }>;
};

const SECTIONS = [
  {
    label: "Season Finale",
    href: "#season-finale",
  },
  {
    label: "Season Overview",
    href: "#season-overview",
  },
  {
    label: "Standings",
    href: "#standings",
  },
  {
    label: "Playoffs",
    href: "#playoffs",
  },
  {
    label: "Awards",
    href: "#season-awards",
  },
  {
    label: "Hall of Shame",
    href: "#hall-of-shame",
  },
  {
    label: "Weekly Trophies",
    href: "#weekly-trophies",
  },
  {
    label: "Manager Superlatives",
    href: "#manager-superlatives",
  },
  {
    label: "Player Superlatives",
    href: "#player-superlatives",
  },
  {
    label: "Archive Information",
    href: "#archive-information",
  },
] as const;

const HONOR_CATEGORIES =
  SEASON_AWARD_DEFINITIONS.filter(
    definition => definition.group === "honors"
  );

const SHAME_CATEGORIES =
  SEASON_AWARD_DEFINITIONS.filter(
    definition => definition.group === "shame"
  );

export async function generateMetadata({
  params,
}: PageProps) {
  const { year } = await params;

  const recap = getSeasonRecaps().find(
    item => String(item.year) === year
  );

  if (!recap) {
    return {
      title:
        "Season Not Found | The Boys League HQ",
    };
  }

  return {
    title:
      `${recap.year} Season Archive | ` +
      "The Boys League HQ",

    description:
      `Explore the ${recap.year} season of ` +
      "The Boys Fantasy Football League, " +
      "including standings, playoffs, awards, " +
      "weekly trophies, superlatives and documentaries.",
  };
}

function AwardSection({
  year,
  title,
  kicker,
  categories,
  awards = [],
  shame = false,
}: {
  year: number;
  title: string;
  kicker: string;
  categories: readonly AwardDefinition[];
  awards?: readonly SeasonAward[];
  shame?: boolean;
}) {
  return (
    <section
      style={{
        background: "#ffffff",
        color: "#14251f",
        border: "1px solid #dce7df",
        borderRadius: 16,
        overflow: "hidden",
        minWidth: 0,
      }}
    >
      <div
        style={{
          background: shame
            ? "#302522"
            : "#14251f",
          color: "#ffffff",
          padding: 22,
        }}
      >
        <div
          style={{
            color: shame
              ? "#e9c875"
              : "#48d6a8",
            fontSize: 11,
            fontWeight: 800,
            letterSpacing: 2,
          }}
        >
          {kicker}
        </div>

        <h2 style={{ margin: "12px 0" }}>
          {title}
        </h2>

        <div
          style={{
            fontSize: 12,
            color: "#dce7df",
          }}
        >
          {categories.length} official categories
        </div>
      </div>

      <div style={{ padding: 18 }}>
        {categories.map(category => {
          const result = awards.find(
            award =>
              award.season === year &&
              award.id === category.id &&
              (
                award.status === "calculated" ||
                award.status === "approved"
              ) &&
              award.recipients.length > 0
          );

          return (
            <article
              key={category.id}
              data-testid="season-award-category"
              data-award-id={category.id}
              data-award-group={category.group}
              data-season={year}
              style={{
                display: "flex",
                alignItems: "flex-start",
                gap: 14,
                padding: "18px 0",
                borderBottom:
                  "1px solid #e2e9e4",
                minWidth: 0,
              }}
            >
              <div
                aria-hidden="true"
                style={{
                  display: "grid",
                  placeItems: "center",
                  width: 46,
                  height: 46,
                  flexShrink: 0,
                  borderRadius: 10,
                  background: "#edf5f0",
                  fontSize: 25,
                }}
              >
                {category.icon}
              </div>

              <div
                style={{
                  flex: 1,
                  minWidth: 0,
                }}
              >
                <strong
                  style={{
                    fontSize: 16,
                    overflowWrap: "anywhere",
                  }}
                >
                  {category.name}
                </strong>

                <p
                  style={{
                    color: "#68736d",
                    fontSize: 12,
                    lineHeight: 1.6,
                    margin: "6px 0",
                  }}
                >
                  {category.description}
                </p>

                <div
                  style={{
                    fontSize: 10,
                    color: "#68736d",
                    fontWeight: 800,
                    marginTop: 10,
                  }}
                >
                  {category.method === "automatic"
                    ? "STATISTICAL AWARD"
                    : "COMMISSIONER-REVIEWED AWARD"}
                </div>

                <div
                  data-testid="season-award-status"
                  style={{
                    color: "#197655",
                    fontSize: 11,
                    fontWeight: 800,
                    marginTop: 8,
                  }}
                >
                  {result
                    ? (
                        result.recipients.length > 1
                          ? "SHARED AWARD"
                          : "OFFICIAL RECIPIENT"
                      )
                    : shame
                      ? "RECIPIENT PENDING"
                      : "WINNER PENDING"}
                </div>

                {result?.recipients.map(
                  (recipient, index) => (
                    <div
                      key={`${recipient.managerId}-${recipient.playerName ?? ""}-${index}`}
                      style={{
                        marginTop: 10,
                        lineHeight: 1.6,
                        overflowWrap: "anywhere",
                      }}
                    >
                      <strong>
                        {recipient.playerName ??
                          recipient.managerName}
                      </strong>

                      <div
                        style={{
                          color: "#68736d",
                          fontSize: 12,
                        }}
                      >
                        {recipient.playerName
                          ? `${recipient.managerName} • `
                          : ""}

                        {recipient.teamName}
                      </div>

                      {recipient.value !== undefined && (
                        <div
                          style={{
                            color: "#197655",
                            fontWeight: 800,
                            fontSize: 13,
                          }}
                        >
                          {recipient.value.toLocaleString(
                            "en-US",
                            {
                              maximumFractionDigits: 2,
                            }
                          )}

                          {recipient.unit
                            ? ` ${recipient.unit}`
                            : ""}
                        </div>
                      )}

                      {recipient.week !== undefined && (
                        <div
                          style={{
                            color: "#68736d",
                            fontSize: 11,
                          }}
                        >
                          Week {recipient.week}
                        </div>
                      )}
                    </div>
                  )
                )}
              </div>
            </article>
          );
        })}
      </div>
    </section>
  );
}

function ArchiveStatus({
  year,
  documentaryAvailable,
  archiveAvailable,
}: {
  year: number;
  documentaryAvailable: boolean;
  archiveAvailable: boolean;
}) {
  const statusItems = [
    {
      label: "STATISTICAL ARCHIVE",
      value: archiveAvailable
        ? "VERIFIED"
        : "AWAITING VERIFICATION",
    },
    {
      label: "ANNUAL AWARDS",
      value: archiveAvailable
        ? "OFFICIAL RESULTS"
        : `${SEASON_AWARD_DEFINITIONS.length} CATEGORIES`,
    },
    {
      label: "DOCUMENTARY",
      value: documentaryAvailable
        ? "AVAILABLE"
        : "PENDING",
    },
    {
      label: "PUBLICATION",
      value: archiveAvailable
        ? "AUTHORIZED ARCHIVE"
        : "RESULTS NOT CONNECTED",
    },
  ];

  return (
    <section
      data-testid="season-archive-status"
      aria-label="Season archive status"
      data-season={year}
      data-statistical-status={
        archiveAvailable
          ? "verified"
          : "pending"
      }
      style={{
        background: "#14251f",
        color: "#ffffff",
        border: "1px solid #476055",
        borderTop: "3px solid #c9a64b",
        borderRadius: 12,
        padding: "clamp(20px, 4vw, 30px)",
        margin: "24px 0",
      }}
    >
      <div
        style={{
          color: "#e9c875",
          fontSize: 11,
          fontWeight: 900,
          letterSpacing: 2,
        }}
      >
        HISTORICAL PUBLICATION STATUS
      </div>

      <h2
        style={{
          fontFamily: "Georgia, serif",
          fontSize: "clamp(26px, 4vw, 38px)",
          margin: "14px 0",
        }}
      >
        THE {year} HISTORICAL RECORD
      </h2>

      <p
        style={{
          color: "#dce7df",
          fontSize: 14,
          lineHeight: 1.8,
        }}
      >
        {archiveAvailable
          ? "Official verified season results and approved historical awards."
          : "This season directory is available. Official statistical results will appear only after historical verification and publication authorization."}
      </p>

      <div
        style={{
          display: "grid",
          gridTemplateColumns:
            "repeat(auto-fit, minmax(min(100%, 190px), 1fr))",
          gap: 12,
          marginTop: 20,
        }}
      >
        {statusItems.map(item => (
          <article
            key={item.label}
            style={{
              background: "#20382e",
              border: "1px solid #476055",
              borderRadius: 8,
              padding: 16,
              minWidth: 0,
            }}
          >
            <div
              style={{
                color: "#c5d4cd",
                fontSize: 10,
                fontWeight: 900,
                letterSpacing: 1,
              }}
            >
              {item.label}
            </div>

            <div
              style={{
                color: "#48d6a8",
                fontSize: 15,
                fontWeight: 900,
                lineHeight: 1.5,
                marginTop: 10,
                overflowWrap: "anywhere",
              }}
            >
              {item.value}
            </div>
          </article>
        ))}
      </div>
    </section>
  );
}

export default async function SeasonYearPage({
  params,
}: PageProps) {
  const { year } = await params;

  const recaps = getSeasonRecaps();

  const recap = recaps.find(
    item => String(item.year) === year
  );

  if (!recap) {
    notFound();
  }

  const previous = recaps.find(
    item => item.year === recap.year - 1
  );

  const next = recaps.find(
    item => item.year === recap.year + 1
  );

  const [
    archivePayload,
    documentary,
  ] = await Promise.all([
    loadAuthorizedSeasonArchive(recap.year),

    getPublishedDocumentaryLinks(recap.year),
  ]);

  const archive =
    adaptPublishedSeasonArchive(
      archivePayload,
      recap.year
    );

  return (
    <main
      className="shell"
      data-testid="individual-season-archive"
      data-season={recap.year}
      data-production-retrieval={
        Boolean(archive)
      }
      data-automatic-publication={false}
    >
      <div className="kicker">
        THE BOYS • SEASON ARCHIVES • EST. 2020
      </div>

      <h1>{recap.year} SEASON ARCHIVE</h1>

      <p
        className="muted"
        style={{ fontSize: 18 }}
      >
        {recap.tagline}
      </p>

      <nav
        aria-label="Season navigation"
        style={{
          display: "flex",
          flexWrap: "wrap",
          alignItems: "center",
          justifyContent: "space-between",
          gap: 12,
          margin: "24px 0",
        }}
      >
        {previous ? (
          <Link
            href={`/seasons/${previous.year}`}
            className="button"
          >
            ← {previous.year}
          </Link>
        ) : (
          <span />
        )}

        <Link
          href="/seasons"
          className="button"
        >
          All Seasons
        </Link>

        {next ? (
          <Link
            href={`/seasons/${next.year}`}
            className="button"
          >
            {next.year} →
          </Link>
        ) : (
          <span />
        )}
      </nav>

      <ArchiveStatus
        year={recap.year}
        archiveAvailable={Boolean(archive)}
        documentaryAvailable={
          Boolean(documentary.videoUrl)
        }
      />

      <nav
        aria-label="Season archive sections"
        style={{
          display: "flex",
          flexWrap: "wrap",
          gap: 8,
          marginBottom: 24,
        }}
      >
        {SECTIONS.map(section => (
          <a
            key={section.href}
            href={section.href}
            style={{
              background: "#263d32",
              color: "#ffffff",
              borderRadius: 8,
              padding: "11px 15px",
              fontSize: 12,
              fontWeight: 800,
              textDecoration: "none",
            }}
          >
            {section.label}
          </a>
        ))}
      </nav>

      <div
        id="season-finale"
        style={{ scrollMarginTop: 140 }}
      >
        <SeasonRecapPlayer recap={recap} />
      </div>

      <section
        className="card"
        style={{ marginTop: 24 }}
      >
        <div className="label">
          THE SEASON&apos;S STORY
        </div>

        <h2>🎙️ THE YEAR THAT WAS</h2>

        <p
          className="muted"
          style={{ lineHeight: 1.8 }}
        >
          {recap.story ??
            "The original season storyline, defining rivalries, biggest turning points and commissioner-approved inside jokes will appear here following historical review."}
        </p>

        {!recap.story && (
          <p
            className="muted"
            style={{ fontSize: 12 }}
          >
            Editorial direction: {recap.theme}.
            Not a verified account of the season.
          </p>
        )}
      </section>

      <div
        id="season-overview"
        style={{ scrollMarginTop: 140 }}
      >
        <SeasonOverview
          year={recap.year}
          summary={archive?.summary ?? null}
        />
      </div>

      <div
        id="standings"
        style={{ scrollMarginTop: 140 }}
      >
        <SeasonStandings
          year={recap.year}
          standings={archive?.standings ?? []}
          seasonComplete={Boolean(archive)}
        />
      </div>

      <div
        id="playoffs"
        style={{ scrollMarginTop: 140 }}
      >
        <SeasonPlayoffBracket
          year={recap.year}
        />
      </div>

      <div
        style={{
          display: "grid",
          gridTemplateColumns:
            "repeat(auto-fit, minmax(min(100%, 320px), 1fr))",
          gap: 20,
          marginTop: 24,
        }}
      >
        <div
          id="season-awards"
          style={{
            scrollMarginTop: 140,
            minWidth: 0,
          }}
        >
          <AwardSection
            year={recap.year}
            title="🏆 THE SEASON AWARDS"
            kicker={`${recap.year} • SEASON HONORS`}
            categories={HONOR_CATEGORIES}
            awards={archive?.awards ?? []}
          />
        </div>

        <div
          id="hall-of-shame"
          style={{
            scrollMarginTop: 140,
            minWidth: 0,
          }}
        >
          <AwardSection
            year={recap.year}
            title="💀 THE HALL OF SHAME"
            kicker={`${recap.year} • THE RECEIPTS`}
            categories={SHAME_CATEGORIES}
            awards={archive?.awards ?? []}
            shame
          />
        </div>
      </div>

      <SeasonHistoricalCollections
        key={recap.year}
        year={recap.year}
        weeklyEditions={
          archive
            ? [archive.weeklyEdition]
            : []
        }
        managerEditions={
          archive
            ? [archive.managerEdition]
            : []
        }
        playerEditions={
          archive
            ? [archive.playerEdition]
            : []
        }
      />

      <section
        id="archive-information"
        className="card"
        style={{
          marginTop: 24,
          lineHeight: 1.8,
          scrollMarginTop: 140,
        }}
      >
        <div className="label">
          HISTORICAL ACCURACY
        </div>

        <h2>THE OFFICIAL SEASON RECORD</h2>

        <p className="muted">
          Season standings preserve all
          participating managers, including
          former managers, while all-time
          manager rankings remain limited
          to active league members.
        </p>

        <p className="muted">
          Official scoring includes regular-season
          and championship-bracket matchups.
          Consolation games are excluded.
        </p>

        <p className="muted">
          Weekly team GOAT and BUM trophies
          are determined by official weekly
          team scores. Annual trophy awards
          count regular-season trophies only.
          Shared weekly honors are preserved.
        </p>

        <p className="muted">
          Player superlatives include verified
          starting-lineup performances.
          Bench production is excluded.
          Individual categories use their
          designated statistical scope.
        </p>

        <p className="muted">
          Historical results, awards and
          newspaper editions require
          verification and appropriate
          publication authorization.
          Missing information is never
          replaced with fabricated results.
        </p>

        <p
          data-testid="archive-publication-notice"
          className="muted"
          style={{ fontSize: 12 }}
        >
          {archive
            ? "This archive contains verified and authorized published results. Original playoff bracket data will appear when independently verified."
            : "Production statistical retrieval and automatic publication remain disabled."}
        </p>

        {archive && (
          <p
            className="muted"
            style={{ fontSize: 12 }}
          >
            <a
              href="https://fantasy.yahoo.com/"
              target="_blank"
              rel="noopener noreferrer"
            >
              Fantasy data provided by Yahoo Fantasy
            </a>
          </p>
        )}
      </section>

      <nav
        aria-label="Historical collection navigation"
        style={{
          display: "flex",
          flexWrap: "wrap",
          gap: 12,
          marginTop: 26,
        }}
      >
        {[
          {
            href: "/seasons",
            label: "All Season Archives",
          },
          {
            href: "/awards",
            label: "Annual Awards",
          },
          {
            href: "/awards/weekly",
            label: "Weekly Trophy Room",
          },
          {
            href: "/awards/managers",
            label: "Manager Superlatives",
          },
          {
            href: "/awards/players",
            label: "Player Superlatives",
          },
          {
            href: "/newsletters",
            label: "Newspaper Archive",
          },
          {
            href: "/rafters",
            label: "Championship Rafters",
          },
          {
            href: "/records",
            label: "All-Time Record Book",
          },
          {
            href: "/",
            label: "🏠 League HQ",
          },
        ].map(item => (
          <Link
            key={item.href}
            href={item.href}
            className="button"
          >
            {item.label}
          </Link>
        ))}
      </nav>
    </main>
  );
}
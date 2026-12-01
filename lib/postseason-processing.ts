import {
  getCurrentArchiveSeason,
  FIRST_SEASON,
} from "../app/season-recaps";

import {
  prepareSeasonArchive,
  type SeasonArchivePreparationInput,
} from "./season-archive-preparation";

export const POSTSEASON_POLICY = {
  version: "1.0.0",

  timeZone: "America/Boise",

  rolloverMonth: 9,

  finalizationDelayHours: 72,

  minimumSeason: FIRST_SEASON,

  maximumSeason: 2100,

  productionRetrievalEnabled: false,

  automaticStorageEnabled: false,

  automaticPublicationEnabled: false,

  automaticEmailEnabled: false,

  automaticDocumentaryEnabled: false,
} as const;

export type PostseasonEvidence = {
  season: number;

  championshipWeek: number;

  championshipEndDate: string;

  leagueFinished: boolean;

  allMatchupsFinalized: boolean;

  standingsVerified: boolean;

  historicalCoverageVerified: boolean;

  playerCoverageVerified: boolean;

  sourceAccessAuthorized: boolean;

  retentionAuthorized: boolean;
};

export type ExistingPostseasonArchive = {
  season: number;

  fingerprint: string;

  status:
    | "draft"
    | "verified"
    | "published"
    | "superseded";
};

export type PostseasonInput = {
  season: number;

  now: Date;

  evidence: PostseasonEvidence | null;

  archiveInput:
    SeasonArchivePreparationInput | null;

  existingArchives?:
    readonly ExistingPostseasonArchive[];
};

export function getPostseasonCalendar(
  now = new Date()
) {
  const activeSeason =
    getCurrentArchiveSeason(now);

  return {
    activeSeason,

    previousSeason:
      activeSeason > FIRST_SEASON
        ? activeSeason - 1
        : null,

    nextSeason: activeSeason + 1,

    timeZone:
      POSTSEASON_POLICY.timeZone,

    rolloverMonth:
      POSTSEASON_POLICY.rolloverMonth,

    archiveYears: Array.from(
      {
        length:
          activeSeason - FIRST_SEASON + 1,
      },
      (_, index) =>
        activeSeason - index
    ),
  };
}

function parseChampionshipDate(
  value: string
): number | null {
  if (
    typeof value !== "string" ||
    !/^\d{4}-\d{2}-\d{2}$/.test(value)
  ) {
    return null;
  }

  const timestamp = Date.parse(
    `${value}T00:00:00Z`
  );

  if (!Number.isFinite(timestamp)) {
    return null;
  }

  const normalized =
    new Date(timestamp)
      .toISOString()
      .slice(0, 10);

  if (normalized !== value) {
    return null;
  }

  return timestamp;
}

export function planPostseasonProcessing(
  input: PostseasonInput
) {
  const restrictions = {
    productionRetrievalEnabled: false,

    automaticStorageEnabled: false,

    automaticPublicationEnabled: false,

    automaticEmailEnabled: false,

    automaticDocumentaryEnabled: false,

    yahooRequests: 0,

    aiRequests: 0,

    databaseWrites: 0,

    emailsSent: 0,

    documentariesGenerated: 0,
  } as const;

  const base = {
    season: input.season,

    policyVersion:
      POSTSEASON_POLICY.version,

    ...restrictions,
  };

  function stop(
    status:
      | "blocked"
      | "waiting"
      | "already-prepared"
      | "revision-review-required",
    issues: string[],
    fingerprint: string | null = null
  ) {
    return {
      ...base,

      status,

      issues,

      fingerprint,

      archive: null,

      reviewRequired: false,

      documentaryHandoffReady: false,

      readyForPublication: false,

      reviewPlan: null,
    } as const;
  }

  if (
    !(input.now instanceof Date) ||
    !Number.isFinite(input.now.getTime())
  ) {
    return stop(
      "blocked",
      ["Invalid processing date."]
    );
  }

  const calendar =
    getPostseasonCalendar(input.now);

  if (
    !Number.isInteger(input.season) ||
    input.season <
      POSTSEASON_POLICY.minimumSeason ||
    input.season >
      POSTSEASON_POLICY.maximumSeason ||
    input.season > calendar.activeSeason
  ) {
    return stop(
      "blocked",
      ["Invalid postseason year."]
    );
  }

  const evidence = input.evidence;

  if (!evidence) {
    return stop(
      "waiting",
      [
        "Verified championship evidence is unavailable.",
      ]
    );
  }

  if (evidence.season !== input.season) {
    return stop(
      "blocked",
      ["Championship season mismatch."]
    );
  }

  const maximumWeek =
    input.season === 2020 ? 17 : 18;

  if (
    !Number.isInteger(
      evidence.championshipWeek
    ) ||
    evidence.championshipWeek < 4 ||
    evidence.championshipWeek > maximumWeek
  ) {
    return stop(
      "blocked",
      ["Invalid championship week."]
    );
  }

  const endDate =
    parseChampionshipDate(
      evidence.championshipEndDate
    );

  if (endDate === null) {
    return stop(
      "blocked",
      ["Invalid championship end date."]
    );
  }

  const endYear =
    Number(
      evidence.championshipEndDate
        .slice(0, 4)
    );

  const endMonth =
    Number(
      evidence.championshipEndDate
        .slice(5, 7)
    );

  const validChampionshipDate =
    (
      endYear === input.season &&
      endMonth === 12
    ) ||
    (
      endYear === input.season + 1 &&
      endMonth === 1
    );

  if (!validChampionshipDate) {
    return stop(
      "blocked",
      [
        "Championship date does not belong to the requested fantasy season.",
      ]
    );
  }

  if (
    evidence.sourceAccessAuthorized !== true ||
    evidence.retentionAuthorized !== true
  ) {
    return stop(
      "blocked",
      [
        "Source access and historical retention authorization are required.",
      ]
    );
  }

  // Yahoo provides a date-only championship end
  // date. Wait until 72 hours after its UTC
  // midnight boundary, then independently
  // require explicit finalization evidence.

  const eligibleAfter =
    endDate +
    POSTSEASON_POLICY.finalizationDelayHours *
      60 * 60 * 1000;

  if (
    input.now.getTime() < eligibleAfter
  ) {
    return stop(
      "waiting",
      [
        "Championship finalization delay has not elapsed.",
      ]
    );
  }

  const incomplete: string[] = [];

  if (evidence.leagueFinished !== true) {
    incomplete.push(
      "League completion is not confirmed."
    );
  }

  if (
    evidence.allMatchupsFinalized !== true
  ) {
    incomplete.push(
      "One or more matchups are not finalized."
    );
  }

  if (
    evidence.standingsVerified !== true
  ) {
    incomplete.push(
      "Final standings are not verified."
    );
  }

  if (
    evidence.historicalCoverageVerified
      !== true
  ) {
    incomplete.push(
      "Historical matchup coverage is incomplete."
    );
  }

  if (
    evidence.playerCoverageVerified !== true
  ) {
    incomplete.push(
      "Player lineup coverage is incomplete."
    );
  }

  if (incomplete.length > 0) {
    return stop(
      "waiting",
      incomplete
    );
  }

  const archiveInput =
    input.archiveInput;

  if (!archiveInput) {
    return stop(
      "waiting",
      [
        "Verified archive preparation input is unavailable.",
      ]
    );
  }

  if (
    archiveInput.seasonInput.season
      !== input.season ||
    archiveInput.seasonInput
      .regularSeasonEndWeek + 3
      !== evidence.championshipWeek
  ) {
    return stop(
      "blocked",
      [
        "Archive season or championship calendar mismatch.",
      ]
    );
  }

  const existing =
    (input.existingArchives ?? [])
      .filter(
        archive =>
          archive.season === input.season
      );

  for (const archive of existing) {
    if (
      !/^[a-f0-9]{64}$/.test(
        archive.fingerprint
      ) ||
      ![
        "draft",
        "verified",
        "published",
        "superseded",
      ].includes(archive.status)
    ) {
      return stop(
        "blocked",
        [
          "Existing archive identity or status is invalid.",
        ]
      );
    }
  }

  const activeArchives =
    existing.filter(
      archive =>
        archive.status !== "superseded"
    );

  if (activeArchives.length > 1) {
    return stop(
      "blocked",
      [
        "Multiple active archive revisions require reconciliation.",
      ]
    );
  }

  const prepared =
    prepareSeasonArchive(archiveInput);

  if (
    !prepared.verified ||
    !prepared.payload ||
    !prepared.fingerprint
  ) {
    return stop(
      "blocked",
      prepared.issues.length
        ? prepared.issues
        : ["Archive preparation failed."]
    );
  }

  const activeArchive =
    activeArchives[0];

  if (activeArchive) {
    if (
      activeArchive.fingerprint ===
      prepared.fingerprint
    ) {
      return stop(
        "already-prepared",
        [],
        prepared.fingerprint
      );
    }

    return stop(
      "revision-review-required",
      [
        "The verified results differ from the existing archive.",
        "Do not overwrite an existing revision automatically.",
      ],
      prepared.fingerprint
    );
  }

  if (
    existing.some(
      archive =>
        archive.status === "superseded" &&
        archive.fingerprint ===
          prepared.fingerprint
    )
  ) {
    return stop(
      "revision-review-required",
      [
        "These results match a superseded archive revision.",
      ],
      prepared.fingerprint
    );
  }

  const pendingAwards =
    prepared.payload.awards
      .filter(
        award =>
          award.status === "awaiting-review"
      )
      .map(award => ({
        id: award.award_key,
        name: award.award_name,
      }));

  return {
    ...base,

    status: "prepared-for-review" as const,

    issues: [] as string[],

    fingerprint:
      prepared.fingerprint,

    archive:
      prepared.payload,

    reviewRequired: true,

    documentaryHandoffReady: false,

    readyForPublication: false,

    reviewPlan: {
      season: input.season,

      reviewKey:
        `postseason:${input.season}:${prepared.fingerprint}`,

      championshipWeek:
        evidence.championshipWeek,

      annualAwardCount:
        prepared.payload.awards.length,

      pendingAwards,

      managerSuperlativeCount:
        prepared.payload.superlatives
          .filter(
            row => row.category === "manager"
          ).length,

      playerSuperlativeCount:
        prepared.payload.superlatives
          .filter(
            row => row.category === "player"
          ).length,

      weeklyTrophyCount:
        prepared.payload.weeklyTrophies.length,

      commissionerApprovalRequired: true,

      documentaryRequiresApprovedArchive: true,

      emailDispatchAuthorized: false,

      publicationAuthorized: false,
    },
  };
}

export function getScheduledPostseasonStatus(
  now = new Date()
) {
  const calendar =
    getPostseasonCalendar(now);

  return {
    policyVersion:
      POSTSEASON_POLICY.version,

    status:
      "blocked-pending-production-activation",

    calendar,

    seasonCandidates: [
      calendar.activeSeason,

      ...(calendar.previousSeason === null
        ? []
        : [calendar.previousSeason]),
    ],

    blockers: [
      "Production source retrieval is disabled.",
      "Historical authorization must be verified.",
      "Authorized archive persistence is not connected.",
      "Distributed processing coordination is not activated.",
      "Commissioner review delivery is not activated.",
    ],

    productionRetrievalEnabled: false,

    automaticStorageEnabled: false,

    automaticPublicationEnabled: false,

    automaticEmailEnabled: false,

    automaticDocumentaryEnabled: false,

    yahooRequests: 0,

    aiRequests: 0,

    databaseWrites: 0,

    emailsSent: 0,

    documentariesGenerated: 0,
  };
}
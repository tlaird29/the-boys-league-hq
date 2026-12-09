
import {
  randomUUID,
} from "node:crypto";

import type {
  buildBltiUnifiedPipeline,
} from "./blti-unified-pipeline";

import {
  validateBltiUnifiedSnapshot,
  type BltiUnifiedSnapshot,
  type BltiUnifiedTeam,
} from "./blti-unified-snapshot";

import type {
  BltiLineupSettings,
} from "./blti-full-lineup";

export type BltiUnifiedCalculation =
  ReturnType<typeof buildBltiUnifiedPipeline>;

export type BltiLeagueSnapshotEvidence = {
  season: number;
  leagueKey: string;
  throughWeek: number;
  capturedAt: string;
  sourceAuthorized: boolean;
  publicationAuthorized: boolean;
  rosterOwnershipVerified: boolean;
  lineupSettingsVerified: boolean;
  waiverPoolVerified: boolean;
  teams: BltiUnifiedTeam[];
  waiverPlayerIds: string[];
  lineupSettings: BltiLineupSettings;
};

export function buildBltiUnifiedSnapshot(
  calculation: BltiUnifiedCalculation,
  evidence: BltiLeagueSnapshotEvidence,
  now = Date.now()
) {
  const unavailable = (
    reason: string
  ) => ({
    status: "blocked" as const,
    snapshot: null,
    reason,
    officialRulingsEnabled: false,
  });

  const evidenceAge =
    (now - Date.parse(evidence.capturedAt))
    / 3600000;

  if (
    calculation.status !== "calculated" ||
    calculation.issues.length > 0 ||
    calculation.season !== evidence.season ||
    calculation.leagueKey !== evidence.leagueKey ||
    calculation.throughWeek !== evidence.throughWeek ||
    !Number.isFinite(evidenceAge) ||
    evidenceAge < 0 ||
    evidenceAge > 48
  ) {
    return unavailable(
      "Calculation and league evidence are incompatible."
    );
  }

  if (
    calculation.players.length !==
      calculation.eligiblePlayers ||
    calculation.valuedPlayers < 1
  ) {
    return unavailable(
      "Current-season player catalog is incomplete."
    );
  }

  const catalogIds = new Set(
    calculation.players.map(
      player => player.id
    )
  );

  const accountedIds = new Set([
    ...evidence.teams.flatMap(
      team => team.playerIds
    ),
    ...evidence.waiverPlayerIds,
  ]);

  if (
    catalogIds.size !==
      calculation.players.length ||
    catalogIds.size !== accountedIds.size ||
    [...catalogIds].some(
      id => !accountedIds.has(id)
    )
  ) {
    return unavailable(
      "Player ownership and waiver coverage are incomplete."
    );
  }

  const snapshot: BltiUnifiedSnapshot = {
    snapshotId: randomUUID(),
    season: calculation.season,
    leagueKey: calculation.leagueKey,
    throughWeek: calculation.throughWeek,
    calculatedAt: calculation.calculatedAt,

    sourceAuthorized:
      evidence.sourceAuthorized,

    publicationAuthorized:
      evidence.publicationAuthorized,

    historicalCalibrationVerified:
      calculation.historicalCalibrationVerified,

    rosterOwnershipVerified:
      evidence.rosterOwnershipVerified,

    lineupSettingsVerified:
      evidence.lineupSettingsVerified,

    waiverPoolVerified:
      evidence.waiverPoolVerified,

    players: calculation.players,

    teams: evidence.teams,

    waiverPlayerIds:
      evidence.waiverPlayerIds,

    lineupSettings:
      evidence.lineupSettings,
  };

  const validation =
    validateBltiUnifiedSnapshot(
      snapshot,
      evidence.season,
      now
    );

  if (!validation.valid) {
    return unavailable(
      validation.issues.join(" ")
    );
  }

  return {
    status: "ready" as const,
    snapshot,
    reason: null,
    officialRulingsEnabled: false,
  };
}

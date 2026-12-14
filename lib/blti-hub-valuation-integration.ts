
import { createHash } from "node:crypto";

import {
  validateBltiUnifiedSnapshot,
  type BltiUnifiedSnapshot,
} from "./blti-unified-snapshot";

import {
  BLTI_SPECIAL_TEAMS_POLICY,
  isBltiSpecialPosition,
} from "./blti-special-teams-policy";

export type HubValuationEvidence = {
  season: number;
  throughWeek: number;
  calculatedAt: string;
  players: readonly {
    id: string;
    position: string;
    grade: number | null;
  }[];
};

export type VerifiedBltiIdentity = {
  leaguePlayerId: string;
  valuationPlayerId: string;
  verified: boolean;
};

export function integrateBltiHubValuations(
  input: {
    leagueSnapshot: BltiUnifiedSnapshot;
    valuations: HubValuationEvidence;
    identities: readonly VerifiedBltiIdentity[];
    expectedSeason: number;
    providerPublicationAuthorized: boolean;
    now?: number;
  }
) {
  const unavailable = (reason: string) => ({
    status: "unavailable" as const,
    reason,
    snapshot: null,
    officialRulingsEnabled: false,
  });

  const now = input.now ?? Date.now();

  if (
    input.providerPublicationAuthorized !== true
  ) {
    return unavailable(
      "Valuation provider publication is not authorized."
    );
  }

  const league = input.leagueSnapshot;
  const valuations = input.valuations;

  const validation =
    validateBltiUnifiedSnapshot(
      league,
      input.expectedSeason,
      now
    );

  if (!validation.valid) {
    return unavailable(
      validation.issues.join(" ")
    );
  }

  const age =
    now - Date.parse(valuations.calculatedAt);

  if (
    valuations.season !==
      input.expectedSeason ||
    valuations.throughWeek !==
      league.throughWeek ||
    !Number.isFinite(age) ||
    age < 0 ||
    age > 48 * 3600000
  ) {
    return unavailable(
      "Current-season valuation evidence is stale or incompatible."
    );
  }

  const index = new Map(
    valuations.players.map(
      player => [player.id, player]
    )
  );

  if (
    index.size !== valuations.players.length ||
    valuations.players.some(player =>
      !player.id.trim() ||
      (
        player.grade !== null &&
        (
          !Number.isFinite(player.grade) ||
          player.grade < 0 ||
          player.grade > 100
        )
      )
    )
  ) {
    return unavailable(
      "Invalid valuation player catalog."
    );
  }

  const identities = new Map<string, string>();
  const usedValuations = new Set<string>();

  for (const row of input.identities) {
    if (
      row.verified !== true ||
      !row.leaguePlayerId.trim() ||
      !row.valuationPlayerId.trim() ||
      identities.has(row.leaguePlayerId) ||
      usedValuations.has(row.valuationPlayerId)
    ) {
      return unavailable(
        "Player identity reconciliation failed."
      );
    }

    identities.set(
      row.leaguePlayerId,
      row.valuationPlayerId
    );

    usedValuations.add(
      row.valuationPlayerId
    );
  }

  const players = league.players.map(player => {
    const valuationId =
      identities.get(player.id);

    const evidence = valuationId
      ? index.get(valuationId)
      : undefined;

    let grade =
      evidence &&
      evidence.position === player.position
        ? evidence.grade
        : null;

    if (
      grade !== null &&
      isBltiSpecialPosition(player.position)
    ) {
      grade = Math.min(
        grade,
        BLTI_SPECIAL_TEAMS_POLICY
          .maximumGrade[player.position]
      );
    }

    if (grade !== null) {
      grade = Math.round(grade * 10) / 10;
    }

    return {
      ...player,
      grade,
      classification: null,
      confidence:
        grade === null
          ? "unavailable" as const
          : "provisional" as const,
    };
  });

  const rosteredIds = new Set(
    league.teams.flatMap(
      team => team.playerIds
    )
  );

  const unresolvedRosteredPlayers =
    players.filter(player =>
      rosteredIds.has(player.id) &&
      player.grade === null
    );

  if (
    unresolvedRosteredPlayers.length > 0
  ) {
    return unavailable(
      "One or more rostered players lack verified current valuations."
    );
  }

  const calculatedAt = new Date(
    Math.min(
      Date.parse(league.calculatedAt),
      Date.parse(valuations.calculatedAt)
    )
  ).toISOString();

  const snapshotId = createHash("sha256")
    .update(JSON.stringify({
      leagueSnapshotId: league.snapshotId,
      calculatedAt,
      players,
      teams: league.teams,
      lineupSettings: league.lineupSettings,
    }))
    .digest("hex");

  const snapshot: BltiUnifiedSnapshot = {
    ...league,
    snapshotId,
    calculatedAt,
    players,
    historicalCalibrationVerified: false,
  };

  const finalValidation =
    validateBltiUnifiedSnapshot(
      snapshot,
      input.expectedSeason,
      now
    );

  if (!finalValidation.valid) {
    return unavailable(
      finalValidation.issues.join(" ")
    );
  }

  return {
    status: "ready" as const,
    reason: null,
    snapshot,
    officialRulingsEnabled: false,
  };
}

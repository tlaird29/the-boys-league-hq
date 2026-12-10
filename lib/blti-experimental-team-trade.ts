import {
  evaluateWebsiteTrade,
  type WebsiteTradePlayer,
} from "./blti-website-trade";

import {
  analyzeExperimentalRoster,
} from "./blti-experimental-roster-analysis";

export type ExperimentalTeam = {
  id: string;
  name: string;
  playerIds: readonly string[];
};

export function evaluateExperimentalTeamTrade(
  players: readonly WebsiteTradePlayer[],
  teamA: ExperimentalTeam,
  teamB: ExperimentalTeam,
  sideA: readonly string[],
  sideB: readonly string[],
  calculatedAt: string,
  now = Date.now()
) {
  const unavailable = (reason: string) => ({
    status: "unavailable" as const,
    reason,
    assessment: null,
    rosterAnalysis: null,
    officialRulingsEnabled: false,
  });

  const index = new Map(
    players.map(player => [
      player.id,
      player,
    ])
  );

  if (
    !teamA.id ||
    !teamB.id ||
    teamA.id === teamB.id ||
    index.size !== players.length
  ) {
    return unavailable(
      "Invalid team or player identities."
    );
  }

  const ownership = [
    ...teamA.playerIds,
    ...teamB.playerIds,
  ];

  if (
    new Set(ownership).size !==
      ownership.length ||
    ownership.some(id => !index.has(id))
  ) {
    return unavailable(
      "Roster identities are incomplete or overlapping."
    );
  }

  if (
    sideA.some(id =>
      !teamA.playerIds.includes(id)
    ) ||
    sideB.some(id =>
      !teamB.playerIds.includes(id)
    )
  ) {
    return unavailable(
      "Selected players must belong to the supplied sending roster."
    );
  }

  const result = evaluateWebsiteTrade(
    players,
    sideA,
    sideB,
    calculatedAt,
    now
  );

  if (
    result.status !== "calculated" ||
    !result.assessment
  ) {
    return unavailable(
      result.reason ??
      "Trade calculation unavailable."
    );
  }

  function resolve(
    ids: readonly string[]
  ) {
    return ids.map(id =>
      index.get(id)!
    );
  }

  function afterTrade(
    roster: readonly string[],
    outgoing: readonly string[],
    incoming: readonly string[]
  ) {
    return [
      ...roster.filter(id =>
        !outgoing.includes(id)
      ),
      ...incoming,
    ];
  }

  const beforeA =
    analyzeExperimentalRoster(
      resolve(teamA.playerIds)
    );

  const beforeB =
    analyzeExperimentalRoster(
      resolve(teamB.playerIds)
    );

  const afterA =
    analyzeExperimentalRoster(
      resolve(
        afterTrade(
          teamA.playerIds,
          sideA,
          sideB
        )
      )
    );

  const afterB =
    analyzeExperimentalRoster(
      resolve(
        afterTrade(
          teamB.playerIds,
          sideB,
          sideA
        )
      )
    );

  function changes(
    before: typeof beforeA,
    after: typeof afterA
  ) {
    return before.positions.map(
      position => {
        const updated =
          after.positions.find(
            item =>
              item.position ===
              position.position
          )!;

        return {
          position: position.position,

          before:
            position.starterGrade,

          after:
            updated.starterGrade,

          difference:
            position.starterGrade !== null &&
            updated.starterGrade !== null
              ? Math.round(
                  (
                    updated.starterGrade -
                    position.starterGrade
                  ) * 10
                ) / 10
              : null,

          rosterCountChange:
            updated.rosterCount -
            position.rosterCount,
        };
      }
    );
  }

  const changesA =
    changes(beforeA, afterA);

  const changesB =
    changes(beforeB, afterB);

  return {
    ...result,

    rosterAnalysis: {
      teamA: {
        name: teamA.name,
        before: beforeA,
        after: afterA,
        changes: changesA,
      },

      teamB: {
        name: teamB.name,
        before: beforeB,
        after: afterB,
        changes: changesB,
      },
    },

    goodFaithReview: {
      numericalBalance:
        result.assessment.withinThreshold,

      teamAImprovesPosition:
        changesA.some(change =>
          change.difference !== null &&
          change.difference > 0
        ),

      teamBImprovesPosition:
        changesB.some(change =>
          change.difference !== null &&
          change.difference > 0
        ),

      commissionerReviewRequired: true,
    },

    rosterOwnershipVerified: false,

    lineupSettingsVerified: false,

    includeWaiverAdditionValues: false,

    officialRulingsEnabled: false,
  };
}
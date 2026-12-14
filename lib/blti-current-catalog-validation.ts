
import type {
  ProprietaryCatalog,
} from "./blti-proprietary-catalog";

export function validateCurrentBltiCatalog(
  catalog: ProprietaryCatalog,
  expectedSeason: number,
  now = Date.now()
) {
  const errors: string[] = [];

  if (
    !Number.isInteger(expectedSeason) ||
    expectedSeason < 2020 ||
    expectedSeason > 2100 ||
    catalog.season !== expectedSeason
  ) {
    errors.push("Incorrect fantasy season.");
  }

  const age =
    now - Date.parse(catalog.calculatedAt);

  if (
    !Number.isFinite(age) ||
    age < 0 ||
    age > 48 * 3600000
  ) {
    errors.push(
      "Player valuation catalog is stale."
    );
  }

  const ids = new Set<string>();

  const positions = new Set<string>();

  let valuedPlayers = 0;

  for (const player of catalog.players) {
    if (
      typeof player.id !== "string" ||
      !player.id.trim() ||
      ids.has(player.id)
    ) {
      errors.push(
        "Invalid or duplicate player identity."
      );
    }

    ids.add(player.id);

    if (player.season !== expectedSeason) {
      errors.push(
        "Previous-season valuation detected."
      );
    }

    if (
      !["QB", "RB", "WR", "TE", "DEF", "K"]
        .includes(player.position)
    ) {
      errors.push(
        "Unsupported player position."
      );
    }

    if (player.grade !== null) {
      if (
        !Number.isFinite(player.grade) ||
        player.grade < 0 ||
        player.grade > 100 ||
        Math.abs(
          player.grade * 10 -
          Math.round(player.grade * 10)
        ) > 0.000001
      ) {
        errors.push(
          "Invalid player valuation."
        );
      } else {
        valuedPlayers++;
        positions.add(player.position);
      }
    }
  }

  if (
    catalog.players.length !==
      catalog.eligiblePlayerCount ||
    valuedPlayers !==
      catalog.valuedPlayerCount ||
    catalog.unresolvedPlayerCount !==
      catalog.players.length - valuedPlayers
  ) {
    errors.push(
      "Player coverage counts do not reconcile."
    );
  }

  if (valuedPlayers === 0) {
    errors.push(
      "No current player valuations available."
    );
  }

  const missingPositions = [
    "QB", "RB", "WR", "TE", "DEF", "K",
  ].filter(
    position => !positions.has(position)
  );

  if (missingPositions.length > 0) {
    errors.push(
      `Missing valued positions: ${missingPositions.join(", ")}`
    );
  }

  return {
    valid: errors.length === 0,
    errors: [...new Set(errors)],
    valuedPlayers,
    missingPositions,
    previousSeasonGradesAllowed: false,
    officialRulingsEnabled: false,
  };
}

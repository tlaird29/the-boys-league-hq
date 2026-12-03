import { nodes } from "./season-analysis";

export const YAHOO_SCORING_DEFINITION_POLICY =
  Object.freeze({
    version: "1.0.0",
    expectedReceptionPoints: 1,
    expectedPassingTouchdownPoints: 6,
    requireSourceDefinitions: true,
    historicalRetention: false,
    publicationEnabled: false,
    automaticRetrieval: false,
  });

export type YahooScoringModifier = {
  statId: string;
  value: number;
};

export type YahooStatDefinition = {
  statId: string;
  name: string;
};

function scalar(value: unknown): string {
  if (
    typeof value === "string" ||
    typeof value === "number"
  ) {
    return String(value).trim();
  }

  return "";
}

function normalize(value: string) {
  return value
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, " ")
    .trim();
}

export function extractYahooStatDefinitions(
  settings: unknown
) {
  const containers = nodes(settings)
    .filter(node =>
      Object.prototype.hasOwnProperty.call(
        node,
        "stat_categories"
      )
    )
    .map(node => node.stat_categories);

  const definitions: YahooStatDefinition[] = [];

  const visited = new Set<object>();

  let invalidEntries = 0;

  for (const container of containers) {
    for (const node of nodes(container)) {
      if (visited.has(node)) {
        continue;
      }

      visited.add(node);

      if (
        !Object.prototype.hasOwnProperty.call(
          node,
          "stat_id"
        )
      ) {
        continue;
      }

      const statId = scalar(node.stat_id);

      const name =
        scalar(node.name) ||
        scalar(node.display_name);

      if (!statId || !name) {
        invalidEntries++;
        continue;
      }

      definitions.push({
        statId,
        name,
      });
    }
  }

  return {
    definitions,
    containerCount: containers.length,
    invalidEntries,
  };
}

export function reconcileYahooScoringDefinitions(
  modifiers: readonly YahooScoringModifier[],
  definitions: readonly YahooStatDefinition[]
) {
  const issues: string[] = [];

  const definitionMap =
    new Map<string, string>();

  const ambiguousIds = new Set<string>();

  for (const definition of definitions) {
    const id = definition.statId.trim();
    const name = definition.name.trim();

    if (!id || !name) {
      issues.push(
        "Incomplete scoring definition."
      );

      continue;
    }

    const previous = definitionMap.get(id);

    if (
      previous !== undefined &&
      normalize(previous) !== normalize(name)
    ) {
      ambiguousIds.add(id);
    }

    definitionMap.set(id, name);
  }

  const modifierIds = new Set<string>();
  const duplicateModifierIds = new Set<string>();

  for (const modifier of modifiers) {
    if (modifierIds.has(modifier.statId)) {
      duplicateModifierIds.add(
        modifier.statId
      );
    }

    modifierIds.add(modifier.statId);
  }

  const rows = modifiers.map(modifier => {
    const name =
      definitionMap.get(modifier.statId) ??
      null;

    const verified =
      name !== null &&
      !ambiguousIds.has(modifier.statId) &&
      !duplicateModifierIds.has(
        modifier.statId
      ) &&
      Number.isFinite(modifier.value);

    return {
      statId: modifier.statId,
      name: verified ? name : null,
      value: modifier.value,
      verified,
    };
  });

  if (ambiguousIds.size > 0) {
    issues.push(
      "Conflicting stat definitions detected."
    );
  }

  if (duplicateModifierIds.size > 0) {
    issues.push(
      "Duplicate scoring modifiers detected."
    );
  }

  const mappedCount = rows.filter(
    row => row.verified
  ).length;

  const unmappedCount =
    rows.length - mappedCount;

  if (unmappedCount > 0) {
    issues.push(
      `${unmappedCount} scoring modifiers remain unverified.`
    );
  }

  if (rows.length === 0) {
    issues.push(
      "No scoring modifiers were supplied."
    );
  }

  function findRule(
    acceptedNames: readonly string[],
    expectedValue: number
  ) {
    const matches = rows.filter(
      row =>
        row.verified &&
        row.name !== null &&
        acceptedNames.includes(
          normalize(row.name)
        )
    );

    const unique =
      matches.length === 1;

    const actualValue =
      unique
        ? matches[0].value
        : null;

    return {
      actualValue,
      expectedValue,
      definitionVerified: unique,
      matchesExpected:
        unique &&
        actualValue === expectedValue,
    };
  }

  const receptions = findRule(
    [
      "receptions",
      "reception",
    ],
    YAHOO_SCORING_DEFINITION_POLICY
      .expectedReceptionPoints
  );

  const passingTouchdowns = findRule(
    [
      "passing touchdowns",
      "passing touchdown",
      "passing tds",
      "passing td",
      "pass touchdowns",
      "pass tds",
    ],
    YAHOO_SCORING_DEFINITION_POLICY
      .expectedPassingTouchdownPoints
  );

  return {
    status:
      rows.length > 0 &&
      unmappedCount === 0 &&
      issues.length === 0
        ? "definitions-reconciled"
        : "partial",

    rows,

    modifierCount: rows.length,
    mappedCount,
    unmappedCount,

    issues,

    receptions,
    passingTouchdowns,

    fullPprVerified:
      receptions.matchesExpected,

    sixPointPassingTouchdownsVerified:
      passingTouchdowns.matchesExpected,

    expectedCoreScoringVerified:
      receptions.matchesExpected &&
      passingTouchdowns.matchesExpected,

    allModifierDefinitionsReconciled:
      rows.length > 0 &&
      unmappedCount === 0 &&
      issues.length === 0,

    liveYahooEvidenceVerified: false,
    historicalRetention: false,
    publicationEnabled: false,

    yahooRequests: 0,
    databaseWrites: 0,
  };
}

export const VALUATION_POLICY = {
  version: "1.0-provisional",

  leagueSize: 10,

  format: "redraft",

  receptionPoints: 1,

  passingTouchdownPoints: 6,

  minimumValue: 0,

  maximumValue: 100,

  weights: {
    market: 0.50,
    projections: 0.25,
    performance: 0.15,
    opportunity: 0.10,
  },

  privateLeagueOnly: true,

  commercialUseEnabled: false,

  officialRulingsEnabled: false,

  automaticUpdatesEnabled: false,

  historicalCalibrationVerified: false,
} as const;

export type ValuationPhase =
  | "postseason"
  | "early-offseason"
  | "free-agency"
  | "summer-offseason"
  | "preseason"
  | "regular-season"
  | "fantasy-playoffs";

export const VALUATION_UPDATE_HOURS:
  Record<ValuationPhase, number> = {
    postseason: 168,
    "early-offseason": 168,
    "free-agency": 24,
    "summer-offseason": 168,
    preseason: 24,
    "regular-season": 6,
    "fantasy-playoffs": 6,
  };

export type ValuationComponentName =
  keyof typeof VALUATION_POLICY.weights;

export type ValuationComponent = {
  score: number;

  source: string;

  observedAt: string;

  normalizationVersion: string;

  scoringFormatVerified: boolean;

  sourceAccessAuthorized: boolean;

  retentionAuthorized: boolean;

  fictional: boolean;
};

export type ValuationInput = {
  playerId: string;

  playerName: string;

  position: "QB" | "RB" | "WR" | "TE";

  season: number;

  phase: ValuationPhase;

  components: Record<
    ValuationComponentName,
    ValuationComponent
  >;
};

const COMPONENT_NAMES:
  ValuationComponentName[] = [
    "market",
    "projections",
    "performance",
    "opportunity",
  ];

function round(value: number) {
  return Math.round(
    value * 100
  ) / 100;
}

export function calculatePlayerValuation(
  input: ValuationInput,
  now = new Date()
) {
  if (
    !input.playerId.trim() ||
    !input.playerName.trim() ||
    !["QB", "RB", "WR", "TE"]
      .includes(input.position) ||
    !Number.isInteger(input.season) ||
    input.season < 2020 ||
    input.season > 2100 ||
    !Number.isFinite(now.getTime()) ||
    !Object.prototype.hasOwnProperty.call(
      VALUATION_UPDATE_HOURS,
      input.phase
    )
  ) {
    throw new Error(
      "Invalid player valuation input."
    );
  }

  const issues: string[] = [];

  const maximumAgeHours =
    VALUATION_UPDATE_HOURS[input.phase];

  const components =
    COMPONENT_NAMES.map(name => {
      const component =
        input.components[name];

      if (
        !component ||
        !Number.isFinite(component.score) ||
        component.score < 0 ||
        component.score > 100 ||
        !component.source.trim() ||
        !component.normalizationVersion.trim()
      ) {
        throw new Error(
          `Invalid valuation component: ${name}`
        );
      }

      const observed =
        Date.parse(
          component.observedAt
        );

      if (
        !Number.isFinite(observed) ||
        observed > now.getTime()
      ) {
        throw new Error(
          `Invalid observation date: ${name}`
        );
      }

      const ageHours =
        (
          now.getTime() - observed
        ) / 3600000;

      const stale =
        ageHours > maximumAgeHours;

      if (stale) {
        issues.push(
          `${name}: data is outdated.`
        );
      }

      if (
        !component.scoringFormatVerified
      ) {
        issues.push(
          `${name}: scoring format unverified.`
        );
      }

      if (
        !component.sourceAccessAuthorized
      ) {
        issues.push(
          `${name}: source access unverified.`
        );
      }

      if (
        !component.retentionAuthorized
      ) {
        issues.push(
          `${name}: historical retention unverified.`
        );
      }

      if (component.fictional) {
        issues.push(
          `${name}: fictional data.`
        );
      }

      const weight =
        VALUATION_POLICY.weights[name];

      return {
        name,

        score:
          component.score,

        source:
          component.source,

        observedAt:
          component.observedAt,

        normalizationVersion:
          component.normalizationVersion,

        scoringFormatVerified:
          component.scoringFormatVerified,

        sourceAccessAuthorized:
          component.sourceAccessAuthorized,

        retentionAuthorized:
          component.retentionAuthorized,

        fictional:
          component.fictional,

        ageHours:
          round(ageHours),

        stale,

        weight,

        contribution:
          component.score * weight,
      };
    });

  const fictional =
    components.some(
      component => component.fictional
    );

  const dataFresh =
    components.every(
      component => !component.stale
    );

  const scoringVerified =
    components.every(
      component =>
        component.scoringFormatVerified
    );

  const accessAuthorized =
    components.every(
      component =>
        component.sourceAccessAuthorized
    );

  const retentionAuthorized =
    components.every(
      component =>
        component.retentionAuthorized
    );

  const value =
    round(
      components.reduce(
        (total, component) =>
          total + component.contribution,
        0
      )
    );

  const dataChecksPassed =
    !fictional &&
    dataFresh &&
    scoringVerified &&
    accessAuthorized &&
    retentionAuthorized;

  const status =
    fictional
      ? "fictional"
      : !accessAuthorized
        ? "authorization-required"
        : !retentionAuthorized
          ? "retention-review-required"
          : !dataFresh
            ? "stale"
            : !scoringVerified
              ? "scoring-unverified"
              : "awaiting-calibration";

  return {
    playerId:
      input.playerId,

    playerName:
      input.playerName,

    position:
      input.position,

    season:
      input.season,

    phase:
      input.phase,

    formulaVersion:
      VALUATION_POLICY.version,

    calculatedAt:
      now.toISOString(),

    value:
      accessAuthorized || fictional
        ? value
        : null,

    components,

    maximumAgeHours,

    status,

    fictional,

    dataFresh,

    scoringVerified,

    accessAuthorized,

    retentionAuthorized,

    dataChecksPassed,

    historicalCalibrationVerified:
      false,

    readyForOfficialTradeEvaluation:
      false,

    automaticUpdatesEnabled:
      false,

    officialRulingsEnabled:
      false,

    issues,

    externalRequests: 0,

    databaseWrites: 0,
  };
}

export type PlayerValuationSnapshot =
  ReturnType<
    typeof calculatePlayerValuation
  >;

export function calculateSixPointPassingProjection(
  fourPointPassingProjection: number,
  projectedPassingTouchdowns: number
) {
  if (
    !Number.isFinite(
      fourPointPassingProjection
    ) ||
    !Number.isFinite(
      projectedPassingTouchdowns
    ) ||
    projectedPassingTouchdowns < 0
  ) {
    throw new Error(
      "Invalid quarterback projection."
    );
  }

  return round(
    fourPointPassingProjection +
    projectedPassingTouchdowns * 2
  );
}

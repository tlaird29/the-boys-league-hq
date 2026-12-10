
export type BltiStandaloneSource = {
  id: string;
  name: string;
  documentation: string;
  category: "market" | "performance" | "availability";
  independenceGroup: string;
  keyless: boolean;
  documentationVerified: boolean;
  productionEnabled: boolean;
  attribution: string;
};

export const BLTI_STANDALONE_SOURCES:
  readonly BltiStandaloneSource[] = [
    {
      id: "sleeper",
      name: "Sleeper",
      documentation: "https://docs.sleeper.com/",
      category: "availability",
      independenceGroup: "sleeper",
      keyless: true,
      documentationVerified: true,
      productionEnabled: false,
      attribution: "Player information from Sleeper",
    },
    {
      id: "stats-guy-fantasy",
      name: "Stats Guy Fantasy",
      documentation:
        "https://statsguyfantasy.com/developers/docs",
      category: "market",
      independenceGroup: "stats-guy-fantasy",
      keyless: true,
      documentationVerified: true,
      productionEnabled: false,
      attribution: "Data from Stats Guy Fantasy",
    },
    {
      id: "fantasycalc",
      name: "FantasyCalc",
      documentation:
        "https://fantasycalc.com/frequently-asked-questions",
      category: "market",
      independenceGroup: "fantasycalc",
      keyless: false,
      documentationVerified: true,
      productionEnabled: false,
      attribution: "Market data from FantasyCalc",
    },
    {
      id: "nflverse",
      name: "nflverse",
      documentation: "https://nflverse.nflverse.com/",
      category: "performance",
      independenceGroup: "nflverse",
      keyless: false,
      documentationVerified: false,
      productionEnabled: false,
      attribution: "Statistics from nflverse",
    },
  ];

export const BLTI_STANDALONE_REQUIREMENTS = {
  leagueSize: 10,
  format: "redraft",
  receptionPoints: 1,
  passingTouchdownPoints: 6,
  minimumIndependentMarketSources: 3,
  minimumPerformanceSources: 1,
  minimumAvailabilitySources: 1,
  requiresYahooConnection: false,
  requiresPaidSubscription: false,
  requiresAdditionalApiApplication: false,
  maximumTradeGap: 25,
  includeWaiverAdditionValues: false,
  fixedPositionalCaps: false,
} as const;

export function getStandaloneSourceReadiness(
  sources = BLTI_STANDALONE_SOURCES
) {
  function count(
    category: BltiStandaloneSource["category"]
  ) {
    return new Set(
      sources
        .filter(source =>
          source.category === category &&
          source.documentationVerified &&
          source.keyless &&
          source.productionEnabled
        )
        .map(source => source.independenceGroup)
    ).size;
  }

  const market = count("market");
  const performance = count("performance");
  const availability = count("availability");

  const blockers: string[] = [];

  if (market < 3) {
    blockers.push(
      "Three independent verified market feeds required."
    );
  }

  if (performance < 1) {
    blockers.push(
      "Verified statistical performance feed required."
    );
  }

  if (availability < 1) {
    blockers.push(
      "Verified player availability feed required."
    );
  }

  return {
    market,
    performance,
    availability,
    blockers,
    ready: blockers.length === 0,
    officialRulingsEnabled: false,
  };
}

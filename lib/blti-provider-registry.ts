
export const BLTI_REQUIRED_AUTHORIZED_MARKET_SOURCES = 3;

export type BltiProviderCategory =
  | "market"
  | "projection"
  | "performance"
  | "availability"
  | "league";

export type BltiProvider = {
  id: string;
  name: string;
  independenceGroup: string;
  categories: readonly BltiProviderCategory[];
  accessAuthorized: boolean;
  retentionAuthorized: boolean;
  publicationAuthorized: boolean;
  authorizationReference: string | null;
};

export const BLTI_PROVIDER_REGISTRY:
  readonly BltiProvider[] = Object.freeze([
    {
      id: "yahoo",
      name: "Yahoo Fantasy",
      independenceGroup: "yahoo",
      categories: ["league"],
      accessAuthorized: false,
      retentionAuthorized: false,
      publicationAuthorized: false,
      authorizationReference: null,
    },
    {
      id: "fantasycalc",
      name: "FantasyCalc",
      independenceGroup: "fantasycalc",
      categories: ["market"],
      accessAuthorized: false,
      retentionAuthorized: false,
      publicationAuthorized: false,
      authorizationReference: null,
    },
    {
      id: "nflverse",
      name: "nflverse",
      independenceGroup: "nflverse",
      categories: ["performance"],
      accessAuthorized: false,
      retentionAuthorized: false,
      publicationAuthorized: false,
      authorizationReference: null,
    },
    {
      id: "sleeper",
      name: "Sleeper",
      independenceGroup: "sleeper",
      categories: ["availability"],
      accessAuthorized: false,
      retentionAuthorized: false,
      publicationAuthorized: false,
      authorizationReference: null,
    },
  ]);

export function authorizedBltiProvider(
  id: string,
  category: BltiProviderCategory,
  registry = BLTI_PROVIDER_REGISTRY
): BltiProvider | null {
  const matches = registry.filter(
    provider => provider.id === id
  );

  if (matches.length !== 1) {
    return null;
  }

  const provider = matches[0];

  if (
    !provider.categories.includes(category) ||
    !provider.independenceGroup.trim() ||
    !provider.accessAuthorized ||
    !provider.retentionAuthorized ||
    !provider.publicationAuthorized ||
    !provider.authorizationReference?.trim()
  ) {
    return null;
  }

  return provider;
}

export function countIndependentBltiProviders(
  ids: readonly string[],
  category: BltiProviderCategory,
  registry = BLTI_PROVIDER_REGISTRY
): number {
  const groups = new Set<string>();

  for (const id of ids) {
    const provider =
      authorizedBltiProvider(
        id,
        category,
        registry
      );

    if (provider) {
      groups.add(
        provider.independenceGroup
      );
    }
  }

  return groups.size;
}

export function getBltiProviderReadiness(
  registry = BLTI_PROVIDER_REGISTRY
) {
  const ids =
    registry.map(provider => provider.id);

  const marketSources =
    countIndependentBltiProviders(
      ids,
      "market",
      registry
    );

  const projectionSources =
    countIndependentBltiProviders(
      ids,
      "projection",
      registry
    );

  const performanceSources =
    countIndependentBltiProviders(
      ids,
      "performance",
      registry
    );

  const availabilitySources =
    countIndependentBltiProviders(
      ids,
      "availability",
      registry
    );

  const leagueSources =
    countIndependentBltiProviders(
      ids,
      "league",
      registry
    );

  const issues: string[] = [];

  if (marketSources < BLTI_REQUIRED_AUTHORIZED_MARKET_SOURCES) {
    issues.push(
      "Three independent authorized market sources required."
    );
  }

  if (projectionSources < 2) {
    issues.push(
      "Two independent authorized projection sources required."
    );
  }

  if (performanceSources < 1) {
    issues.push(
      "Authorized performance source required."
    );
  }

  if (availabilitySources < 1) {
    issues.push(
      "Authorized availability source required."
    );
  }

  if (leagueSources < 1) {
    issues.push(
      "Authorized league source required."
    );
  }

  return {
    ready: issues.length === 0,
    marketSources,
    requiredMarketSources: BLTI_REQUIRED_AUTHORIZED_MARKET_SOURCES,
    projectionSources,
    performanceSources,
    availabilitySources,
    leagueSources,
    issues,
    officialRulingsEnabled: false,
  };
}

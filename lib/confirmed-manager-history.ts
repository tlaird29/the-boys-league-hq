
export const CONFIRMED_HISTORY_START = 2020;
export const CONFIRMED_HISTORY_END = 2026;

export type ConfirmedManager = {
  name: string;
  firstSeason: number;
  latestConfirmedSeason: number;
  active: boolean;
  aliases: readonly string[];
};

export const CONFIRMED_MANAGERS:
  readonly ConfirmedManager[] = [

  {
    name: "Tyler Laird",
    firstSeason: 2020,
    latestConfirmedSeason: 2026,
    active: true,
    aliases: ["Tyler"],
  },
  {
    name: "Caleb Burnham",
    firstSeason: 2020,
    latestConfirmedSeason: 2026,
    active: true,
    aliases: ["Caleb"],
  },
  {
    name: "Lane Lehman",
    firstSeason: 2020,
    latestConfirmedSeason: 2026,
    active: true,
    aliases: ["lanewaymen13"],
  },
  {
    name: "Braden Riley",
    firstSeason: 2020,
    latestConfirmedSeason: 2026,
    active: true,
    aliases: ["braden"],
  },
  {
    name: "Tyler Gay",
    firstSeason: 2020,
    latestConfirmedSeason: 2026,
    active: true,
    aliases: ["TGay"],
  },
  {
    name: "Kyler Landa",
    firstSeason: 2020,
    latestConfirmedSeason: 2026,
    active: true,
    aliases: ["Kyler"],
  },
  {
    name: "Cody Carpenter",
    firstSeason: 2020,
    latestConfirmedSeason: 2026,
    active: true,
    aliases: ["Cody"],
  },
  {
    name: "Cade Burnham",
    firstSeason: 2021,
    latestConfirmedSeason: 2026,
    active: true,
    aliases: ["cade"],
  },
  {
    name: "Hunter Kovick",
    firstSeason: 2021,
    latestConfirmedSeason: 2026,
    active: true,
    aliases: ["Hunter"],
  },
  {
    name: "Hunter Crownover",
    firstSeason: 2022,
    latestConfirmedSeason: 2026,
    active: true,
    aliases: ["Ballinh"],
  },
  {
    name: "Brad McCain",
    firstSeason: 2020,
    latestConfirmedSeason: 2021,
    active: false,
    aliases: ["Brad"],
  },
  {
    name: "Dillon Lowder",
    firstSeason: 2020,
    latestConfirmedSeason: 2020,
    active: false,
    aliases: ["Dillon"],
  },
  {
    name: "John Villareal",
    firstSeason: 2020,
    latestConfirmedSeason: 2020,
    active: false,
    aliases: [],
  },
];

export function confirmedSeasonManagers(
  season: number
): ConfirmedManager[] {

  if (
    !Number.isInteger(season) ||
    season < CONFIRMED_HISTORY_START ||
    season > CONFIRMED_HISTORY_END
  ) {
    return [];
  }

  return CONFIRMED_MANAGERS
    .filter(manager =>
      season >= manager.firstSeason &&
      season <= manager.latestConfirmedSeason
    )
    .map(manager => ({
      ...manager,
      aliases: [...manager.aliases],
    }));
}

export function confirmedManagerHistory() {

  const seasons = Array.from(
    {
      length:
        CONFIRMED_HISTORY_END -
        CONFIRMED_HISTORY_START + 1,
    },
    (_, index) =>
      CONFIRMED_HISTORY_START + index
  );

  const memberships = seasons.map(
    season => ({
      season,
      managers:
        confirmedSeasonManagers(season),
    })
  );

  return {
    source:
      "commissioner-confirmed-membership",

    seasons: memberships,

    uniqueManagers:
      CONFIRMED_MANAGERS.length,

    activeManagers:
      CONFIRMED_MANAGERS.filter(
        manager => manager.active
      ).length,

    formerManagers:
      CONFIRMED_MANAGERS.filter(
        manager => !manager.active
      ).length,

    foundingActiveManagers:
      CONFIRMED_MANAGERS.filter(
        manager =>
          manager.active &&
          manager.firstSeason ===
            CONFIRMED_HISTORY_START
      ).length,

    totalMemberships:
      memberships.reduce(
        (total, season) =>
          total + season.managers.length,
        0
      ),

    actualYahooTeamOwnershipVerified:
      false,
  };
}

export function eligibleForCareerRankings(
  name: string
): boolean {

  return CONFIRMED_MANAGERS.some(
    manager =>
      manager.name === name &&
      manager.active
  );
}

export const BLTI_NFL_SCHEDULE_POLICY =
  Object.freeze({
    source: "nflverse",
    sourceUrl:
      "https://github.com/nflverse/nfldata/raw/master/data/games.csv",
    maximumBytes: 20000000,
    timeoutMs: 30000,
    minimumSeason: 2021,
    regularSeasonGames: 272,
    regularSeasonWeeks: 18,
    officialRulingsEnabled: false,
  });

export type NflScheduleGame = {
  gameId: string;
  season: number;
  week: number;
  gameType: string;
  homeTeam: string;
  awayTeam: string;
  homeScore: number | null;
  awayScore: number | null;
};

function parseCsv(text: string): string[][] {
  const rows: string[][] = [];

  let row: string[] = [];
  let field = "";
  let quoted = false;

  for (let i = 0; i < text.length; i++) {
    const char = text[i];

    if (char === '"') {
      if (
        quoted &&
        text[i + 1] === '"'
      ) {
        field += '"';
        i++;
      } else {
        quoted = !quoted;
      }

      continue;
    }

    if (!quoted && char === ",") {
      row.push(field);
      field = "";
      continue;
    }

    if (!quoted && char === "\n") {
      row.push(field);
      rows.push(row);

      row = [];
      field = "";
      continue;
    }

    if (!quoted && char === "\r") {
      continue;
    }

    field += char;
  }

  if (quoted) {
    throw new Error(
      "Malformed schedule CSV."
    );
  }

  if (field.length || row.length) {
    row.push(field);
    rows.push(row);
  }

  return rows;
}

function parseScore(
  value: string
): number | null {
  if (
    !value.trim() ||
    value === "NA"
  ) {
    return null;
  }

  const score = Number(value);

  if (
    !Number.isInteger(score) ||
    score < 0
  ) {
    throw new Error(
      "Invalid NFL game score."
    );
  }

  return score;
}

export function parseNflSchedule(
  text: string
): NflScheduleGame[] {
  const rows = parseCsv(
    text.replace(/^\uFEFF/, "")
  );

  const header = rows.shift();

  if (!header) {
    throw new Error(
      "NFL schedule is empty."
    );
  }

  const required = [
    "game_id",
    "season",
    "week",
    "game_type",
    "home_team",
    "away_team",
    "home_score",
    "away_score",
  ];

  const columns = new Map(
    header.map(
      (name, index) => [
        name,
        index,
      ]
    )
  );

  for (const name of required) {
    if (!columns.has(name)) {
      throw new Error(
        `Missing schedule column: ${name}`
      );
    }
  }

  return rows
    .filter(row =>
      row.some(value => value !== "")
    )
    .map(row => {
      const get = (name: string) =>
        row[columns.get(name)!] ?? "";

      return {
        gameId: get("game_id"),
        season: Number(get("season")),
        week: Number(get("week")),
        gameType: get("game_type"),
        homeTeam: get("home_team"),
        awayTeam: get("away_team"),
        homeScore: parseScore(
          get("home_score")
        ),
        awayScore: parseScore(
          get("away_score")
        ),
      };
    });
}

export function determineCompletedNflWeek(
  games: NflScheduleGame[],
  season: number
) {
  const unavailable = (
    reason: string
  ) => ({
    status: "unavailable" as const,
    reason,
    season,
    officialRulingsEnabled: false,
  });

  if (
    !Number.isInteger(season) ||
    season <
      BLTI_NFL_SCHEDULE_POLICY
        .minimumSeason
  ) {
    return unavailable(
      "Invalid NFL season."
    );
  }

  const regular = games.filter(
    game =>
      game.season === season &&
      game.gameType === "REG"
  );

  if (
    regular.length !==
      BLTI_NFL_SCHEDULE_POLICY
        .regularSeasonGames
  ) {
    return unavailable(
      "Complete regular-season schedule required."
    );
  }

  const ids = new Set<string>();
  const teams = new Map<string, number>();
  const weeklyTeams =
    new Set<string>();

  for (const game of regular) {
    if (
      !game.gameId ||
      ids.has(game.gameId) ||
      !Number.isInteger(game.week) ||
      game.week < 1 ||
      game.week > 18 ||
      !game.homeTeam ||
      !game.awayTeam ||
      game.homeTeam === game.awayTeam
    ) {
      return unavailable(
        "Invalid or duplicate schedule game."
      );
    }

    ids.add(game.gameId);

    for (const team of [
      game.homeTeam,
      game.awayTeam,
    ]) {
      const weeklyKey =
        `${game.week}:${team}`;

      if (weeklyTeams.has(weeklyKey)) {
        return unavailable(
          "Duplicate weekly team appearance."
        );
      }

      weeklyTeams.add(weeklyKey);

      teams.set(
        team,
        (teams.get(team) ?? 0) + 1
      );
    }
  }

  if (
    teams.size !== 32 ||
    [...teams.values()].some(
      count => count !== 17
    )
  ) {
    return unavailable(
      "NFL team schedule coverage incomplete."
    );
  }

  let throughWeek = 0;
  let completedGames = 0;

  for (let week = 1; week <= 18; week++) {
    const weekly = regular.filter(
      game => game.week === week
    );

    if (
      !weekly.length ||
      weekly.some(
        game =>
          game.homeScore === null ||
          game.awayScore === null
      )
    ) {
      break;
    }

    throughWeek = week;
    completedGames += weekly.length;
  }

  if (throughWeek === 0) {
    return unavailable(
      "No completed regular-season week."
    );
  }

  return {
    status: "ready" as const,
    season,
    throughWeek,
    completedGames,
    scheduledGames: regular.length,
    regularSeasonComplete:
      throughWeek === 18,
    scheduleCoverageVerified: true,
    statisticsCoverageVerified: false,
    officialRulingsEnabled: false,
  };
}

export function determineNflSeason(
  now = new Date()
): number {
  const year = now.getUTCFullYear();

  return now.getUTCMonth() < 8
    ? year - 1
    : year;
}

export async function loadCompletedNflWeek(
  now = new Date()
) {
  const season = determineNflSeason(now);

  try {
    const response = await fetch(
      BLTI_NFL_SCHEDULE_POLICY.sourceUrl,
      {
        cache: "no-store",
        signal: AbortSignal.timeout(
          BLTI_NFL_SCHEDULE_POLICY.timeoutMs
        ),
      }
    );

    if (!response.ok) {
      throw new Error(
        `Schedule HTTP ${response.status}`
      );
    }

    const finalUrl = new URL(
      response.url
    );

    if (
      finalUrl.protocol !== "https:" ||
      ![
        "github.com",
        "raw.githubusercontent.com",
      ].includes(finalUrl.hostname)
    ) {
      throw new Error(
        "Unapproved schedule source."
      );
    }

    const reader =
      response.body?.getReader();

    if (!reader) {
      throw new Error(
        "Schedule response unavailable."
      );
    }

    const decoder = new TextDecoder();

    let bytes = 0;
    let text = "";

    try {
      while (true) {
        const chunk = await reader.read();

        if (chunk.done) break;

        bytes += chunk.value.byteLength;

        if (
          bytes >
          BLTI_NFL_SCHEDULE_POLICY
            .maximumBytes
        ) {
          await reader.cancel();

          throw new Error(
            "Schedule response too large."
          );
        }

        text += decoder.decode(
          chunk.value,
          { stream: true }
        );
      }

      text += decoder.decode();
    } finally {
      reader.releaseLock();
    }

    const games = parseNflSchedule(text);

    return {
      ...determineCompletedNflWeek(
        games,
        season
      ),
      source: "nflverse",
      retrievedAt:
        new Date().toISOString(),
      yahooConnectionRequired: false,
    };
  } catch {
    return {
      status: "unavailable" as const,
      season,
      reason:
        "Independent NFL schedule retrieval failed.",
      officialRulingsEnabled: false,
      yahooConnectionRequired: false,
    };
  }
}
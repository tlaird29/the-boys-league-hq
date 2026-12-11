import { gunzipSync } from "node:zlib";
import { parseNflverseCsv } from "./nflverse-player-source";

export const BLTI_DEFENSE_PBP_SOURCE = {
  name: "nflverse-play-by-play",
  maximumBytes: 80 * 1024 * 1024,
  maximumExpandedBytes: 300 * 1024 * 1024,
  officialRulingsEnabled: false,
} as const;

export type DefensePlay = {
  gameId: string;
  playId: string;
  week: number;
  possessionTeam: string;
  defenseTeam: string;
  touchdownTeam: string;
  touchdown: boolean | null;
  returnTouchdown: boolean | null;
  interception: boolean | null;
  fumbleLost: boolean | null;
  defensiveTwoPointConversion: boolean | null;
  defensiveExtraPoint: boolean | null;
  playType: string;
  homeTeam?: string;
  awayTeam?: string;
  homeScore?: number | null;
  awayScore?: number | null;
  description?: string;
  safety?: boolean | null;
  twoPointAttempt?: boolean | null;
  extraPointAttempt?: boolean | null;
  fieldGoalResult?: string;
  extraPointResult?: string;
  twoPointResult?: string;
  puntBlocked?: boolean | null;
};

function flag(value: string): boolean | null {
  if (value === "1") return true;
  if (value === "0") return false;
  return null;
}

function score(value: string): number | null {
  if (!value.trim()) return null;

  const parsed = Number(value);

  return Number.isInteger(parsed) && parsed >= 0
    ? parsed
    : null;
}

export function parseDefensePlayByPlay(
  csv: string,
  season: number,
  throughWeek: number
) {
  const [headers, ...rows] = parseNflverseCsv(csv);

  if (!headers || new Set(headers).size !== headers.length) {
    throw new Error("Invalid play-by-play headers.");
  }

  const index = new Map(
    headers.map((name, i) => [name.trim(), i])
  );

  const required = [
    "game_id",
    "play_id",
    "season",
    "season_type",
    "week",
    "posteam",
    "defteam",
    "td_team",
    "touchdown",
    "return_touchdown",
    "interception",
    "fumble_lost",
    "defensive_two_point_conv",
    "defensive_extra_point_conv",
    "play_type",
  ];

  const missingColumns = required.filter(
    name => !index.has(name)
  );

  if (missingColumns.length) {
    throw new Error(
      `Missing play-by-play columns: ${missingColumns.join(", ")}`
    );
  }

  const seen = new Set<string>();
  const plays: DefensePlay[] = [];

  for (const row of rows) {
    const get = (name: string) => {
      const column = index.get(name);

      return column === undefined
        ? ""
        : row[column]?.trim() ?? "";
    };

    const week = Number(get("week"));

    if (
      Number(get("season")) !== season ||
      get("season_type") !== "REG" ||
      !Number.isInteger(week) ||
      week < 1 ||
      week > throughWeek
    ) continue;

    const gameId = get("game_id");
    const playId = get("play_id");

    if (!gameId || !playId) continue;

    const key = `${gameId}:${playId}`;

    if (seen.has(key)) {
      throw new Error(`Duplicate play: ${key}`);
    }

    seen.add(key);

    plays.push({
      gameId,
      playId,
      week,
      possessionTeam: get("posteam"),
      defenseTeam: get("defteam"),
      touchdownTeam: get("td_team"),
      touchdown: flag(get("touchdown")),
      returnTouchdown: flag(get("return_touchdown")),
      interception: flag(get("interception")),
      fumbleLost: flag(get("fumble_lost")),
      defensiveTwoPointConversion:
        flag(get("defensive_two_point_conv")),
      defensiveExtraPoint:
        flag(get("defensive_extra_point_conv")),
      playType: get("play_type"),

      homeTeam: get("home_team"),
      awayTeam: get("away_team"),
      homeScore: score(get("total_home_score")),
      awayScore: score(get("total_away_score")),
      description: get("desc"),
      safety: flag(get("safety")),
      twoPointAttempt:
        flag(get("two_point_attempt")),
      extraPointAttempt:
        flag(get("extra_point_attempt")),
      fieldGoalResult: get("field_goal_result"),
      extraPointResult: get("extra_point_result"),
      twoPointResult: get("two_point_conv_result"),
      puntBlocked: flag(get("punt_blocked")),
    });
  }

  if (
    !plays.length ||
    !plays.some(play => play.week === throughWeek)
  ) {
    throw new Error("Current play-by-play evidence unavailable.");
  }

  return plays;
}

export async function loadDefensePlayByPlay(
  season: number,
  throughWeek: number
) {
  if (
    !Number.isInteger(season) ||
    season < 1999 ||
    season > 2100 ||
    !Number.isInteger(throughWeek) ||
    throughWeek < 1 ||
    throughWeek > 18
  ) {
    throw new Error("Invalid NFL evidence period.");
  }

  const url =
    "https://github.com/nflverse/nflverse-data/" +
    `releases/download/pbp/play_by_play_${season}.csv.gz`;

  const response = await fetch(url, {
    cache: "no-store",
    signal: AbortSignal.timeout(90000),
  });

  if (!response.ok) {
    throw new Error(`Play-by-play HTTP ${response.status}`);
  }

  const reader = response.body?.getReader();

  if (!reader) {
    throw new Error("Empty play-by-play response.");
  }

  const chunks: Buffer[] = [];
  let bytes = 0;

  try {
    while (true) {
      const { done, value } = await reader.read();

      if (done) break;

      bytes += value.byteLength;

      if (bytes > BLTI_DEFENSE_PBP_SOURCE.maximumBytes) {
        await reader.cancel();
        throw new Error("Play-by-play file exceeds size limit.");
      }

      chunks.push(Buffer.from(value));
    }
  } finally {
    reader.releaseLock();
  }

  const compressed = Buffer.concat(chunks);

  const csv = gunzipSync(compressed, {
    maxOutputLength:
      BLTI_DEFENSE_PBP_SOURCE.maximumExpandedBytes,
  }).toString("utf8");

  const plays = parseDefensePlayByPlay(
    csv,
    season,
    throughWeek
  );

  return {
    source: BLTI_DEFENSE_PBP_SOURCE.name,
    season,
    throughWeek,
    retrievedAt: new Date().toISOString(),
    playCount: plays.length,
    gameCount: new Set(
      plays.map(play => play.gameId)
    ).size,
    scoreEvidenceCount: plays.filter(
      play =>
        typeof play.homeScore === "number" &&
        typeof play.awayScore === "number"
    ).length,
    plays,
    officialRulingsEnabled: false,
  };
}

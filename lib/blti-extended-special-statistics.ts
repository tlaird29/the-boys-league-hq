
import {
  parseNflverseCsv,
  nflversePlayerStatsUrl,
} from "./nflverse-player-source";

export async function loadExtendedSpecialStatistics(
  season: number,
  throughWeek: number,
  position: "K" | "DEF"
) {
  const url =
    position === "K"
      ? nflversePlayerStatsUrl(season)
      : "https://github.com/nflverse/" +
        "nflverse-data/releases/download/" +
        `stats_team/stats_team_week_${season}.csv`;

  const response = await fetch(url, {
    cache: "no-store",
    signal: AbortSignal.timeout(30000),
  });

  if (!response.ok) {
    throw new Error(
      `NFL statistics HTTP ${response.status}`
    );
  }

  const csv = await response.text();

  if (csv.length > 30 * 1024 * 1024) {
    throw new Error("Statistics file too large.");
  }

  const [headers, ...rows] =
    parseNflverseCsv(csv);

  if (
    !headers ||
    new Set(headers).size !== headers.length
  ) {
    throw new Error("Invalid statistics headers.");
  }

  const index = new Map(
    headers.map((name, i) => [name, i])
  );

  const required = [
    "season",
    "week",
    "season_type",
    "team",
    ...(position === "K"
      ? [
          "player_id",
          "position",
          "fg_made",
          "fg_made_distance",
          "pat_att",
          "pat_made",
          "pat_missed",
          "pat_blocked",
        ]
      : [
          "def_sacks",
          "def_interceptions",
          "def_tackles_for_loss",
          "def_tds",
          "def_safeties",
        ]),
  ];

  for (const key of required) {
    if (!index.has(key)) {
      throw new Error(
        `Missing source statistic: ${key}`
      );
    }
  }

  const seen = new Set<string>();

  const records = rows.flatMap(row => {
    const get = (key: string) =>
      row[index.get(key)!]?.trim() ?? "";

    const week = Number(get("week"));

    if (
      get("season_type") !== "REG" ||
      Number(get("season")) !== season ||
      !Number.isInteger(week) ||
      week < 1 ||
      week > throughWeek ||
      (
        position === "K" &&
        get("position") !== "K"
      )
    ) {
      return [];
    }

    const team = get("team");

    const sourceId =
      position === "K"
        ? get("player_id")
        : team;

    if (
      !sourceId ||
      sourceId === "NA" ||
      !team ||
      team === "NA"
    ) {
      throw new Error(
        "Missing special teams identity."
      );
    }

    const key = `${sourceId}:${week}`;

    if (seen.has(key)) {
      throw new Error(
        `Duplicate statistics: ${key}`
      );
    }

    seen.add(key);

    const statistics:
      Record<string, number> = {};

    headers.forEach((name, i) => {
      const raw = row[i]?.trim();

      if (!raw || raw === "NA") return;

      const value = Number(raw);

      if (
        Number.isFinite(value) &&
        value >= 0
      ) {
        statistics[name] = value;
      }
    });

    return [{
      sourceId,
      team,
      position,
      season,
      week,
      statistics,
    }];
  });

  if (
    records.length === 0 ||
    !records.some(
      row => row.week === throughWeek
    )
  ) {
    throw new Error(
      "Current weekly statistics unavailable."
    );
  }

  return {
    records,
    season,
    throughWeek,
    retrievedAt: new Date().toISOString(),
    sourceUrl: url,
    officialRulingsEnabled: false,
  };
}

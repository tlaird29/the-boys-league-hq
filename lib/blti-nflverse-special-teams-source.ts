import {
  parseNflverseCsv,
  nflversePlayerStatsUrl,
} from "./nflverse-player-source";

export const BLTI_SPECIAL_SOURCE_POLICY = {
  maximumBytes: 30 * 1024 * 1024,
  timeoutMs: 30000,
  officialRulingsEnabled: false,
} as const;

const KICKER_COLUMNS = [
  "fg_made",
  "fg_att",
  "fg_missed",
  "fg_blocked",
  "fg_made_0_19",
  "fg_made_20_29",
  "fg_made_30_39",
  "fg_made_40_49",
  "fg_made_50_59",
  "fg_made_60_",
  "fg_missed_0_19",
  "fg_missed_20_29",
  "fg_missed_30_39",
  "fg_missed_40_49",
  "fg_missed_50_59",
  "fg_missed_60_",
  "pat_made",
  "pat_att",
  "pat_missed",
  "pat_blocked",
] as const;

const DEFENSE_COLUMNS = [
  "def_sacks",
  "def_interceptions",
  "fumble_recovery_opp",
  "def_tds",
  "special_teams_tds",
  "def_safeties",
  "def_punt_blocks",
  "def_pat_blocks",
  "def_fg_blocks",
] as const;

export function extractBltiSpecialTeamsRows(
  csv: string,
  season: number,
  throughWeek: number,
  position: "K" | "DEF"
) {
  if (
    !Number.isInteger(season) ||
    season < 2020 ||
    !Number.isInteger(throughWeek) ||
    throughWeek < 1 ||
    throughWeek > 18
  ) {
    throw new Error(
      "Invalid special teams period."
    );
  }

  const [headers, ...rows] =
    parseNflverseCsv(csv);

  if (
    !headers ||
    new Set(headers).size !==
      headers.length
  ) {
    throw new Error(
      "Invalid special teams CSV."
    );
  }

  const index = new Map(
    headers.map(
      (name, i) => [name.trim(), i]
    )
  );

  const columns =
    position === "K"
      ? KICKER_COLUMNS
      : DEFENSE_COLUMNS;

  const required = [
    "season",
    "week",
    "season_type",
    "team",
    ...columns,
    ...(position === "K"
      ? ["player_id", "position"]
      : []),
  ];

  for (const column of required) {
    if (!index.has(column)) {
      throw new Error(
        `Missing special teams column: ${column}`
      );
    }
  }

  const seen = new Set<string>();

  const records: {
    sourceId: string;
    team: string;
    position: "K" | "DEF";
    season: number;
    week: number;
    statistics: Record<string, number>;
  }[] = [];

  for (const row of rows) {
    if (row.length !== headers.length) {
      throw new Error(
        "Malformed special teams row."
      );
    }

    const get = (name: string) =>
      row[index.get(name)!].trim();

    if (
      get("season_type") !== "REG" ||
      Number(get("season")) !== season
    ) {
      continue;
    }

    const week = Number(get("week"));

    if (
      !Number.isInteger(week) ||
      week < 1 ||
      week > throughWeek
    ) {
      continue;
    }

    if (
      position === "K" &&
      get("position") !== "K"
    ) {
      continue;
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
        `Duplicate special teams record: ${key}`
      );
    }

    seen.add(key);

    const statistics:
      Record<string, number> = {};

    for (const column of columns) {
      const raw = get(column);
      const value = Number(raw);

      if (
        raw === "" ||
        !Number.isFinite(value) ||
        value < 0
      ) {
        throw new Error(
          `Invalid ${column}: ${key}`
        );
      }

      statistics[column] = value;
    }

    records.push({
      sourceId,
      team,
      position,
      season,
      week,
      statistics,
    });
  }

  if (records.length === 0) {
    throw new Error(
      "No special teams records."
    );
  }

  return records;
}

async function downloadCsv(url: string) {
  const response = await fetch(url, {
    cache: "no-store",
    redirect: "follow",
    signal: AbortSignal.timeout(
      BLTI_SPECIAL_SOURCE_POLICY.timeoutMs
    ),
    headers: {
      Accept: "text/csv,application/octet-stream",
    },
  });

  if (!response.ok) {
    throw new Error(
      `nflverse HTTP ${response.status}`
    );
  }

  const finalUrl = new URL(response.url);

  if (
    finalUrl.protocol !== "https:" ||
    ![
      "github.com",
      "release-assets.githubusercontent.com",
      "objects.githubusercontent.com",
    ].includes(finalUrl.hostname)
  ) {
    throw new Error(
      "Unexpected NFL data host."
    );
  }

  const reader =
    response.body?.getReader();

  if (!reader) {
    throw new Error(
      "Missing NFL data response."
    );
  }

  const decoder = new TextDecoder(
    "utf-8",
    { fatal: true }
  );

  let csv = "";
  let bytes = 0;

  try {
    while (true) {
      const { done, value } =
        await reader.read();

      if (done) break;

      bytes += value.byteLength;

      if (
        bytes >
        BLTI_SPECIAL_SOURCE_POLICY
          .maximumBytes
      ) {
        await reader.cancel();

        throw new Error(
          "Special teams download too large."
        );
      }

      csv += decoder.decode(value, {
        stream: true,
      });
    }

    csv += decoder.decode();
  } finally {
    reader.releaseLock();
  }

  return csv;
}

export async function fetchBltiSpecialTeamsRows(
  season: number,
  throughWeek: number
) {
  const playerUrl =
    nflversePlayerStatsUrl(season);

  const teamUrl =
    "https://github.com/nflverse/" +
    "nflverse-data/releases/download/" +
    `stats_team/stats_team_week_${season}.csv`;

  const load = async (
    url: string,
    position: "K" | "DEF"
  ) => {
    try {
      const csv = await downloadCsv(url);

      const records =
        extractBltiSpecialTeamsRows(
          csv,
          season,
          throughWeek,
          position
        );

      return {
        status: "retrieved" as const,
        records,
        sourceUrl: url,
        reason: null,
      };
    } catch (error) {
      return {
        status: "unavailable" as const,
        records: [],
        sourceUrl: url,
        reason:
          error instanceof Error
            ? error.message
            : "Unknown source error.",
      };
    }
  };

  const [kickers, defenses] =
    await Promise.all([
      load(playerUrl, "K"),
      load(teamUrl, "DEF"),
    ]);

  return {
    season,
    throughWeek,
    retrievedAt: new Date().toISOString(),
    kickers,
    defenses,
    scoringVerified: false,
    sourceCoverageVerified: false,
    officialRulingsEnabled: false,
  };
}
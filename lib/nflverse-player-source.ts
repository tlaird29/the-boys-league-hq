
export const NFLVERSE_SOURCE = {
  name: "nflverse",

  website: "https://www.nflverse.com",

  repository:
    "https://github.com/nflverse/nflverse-data",

  releaseUrl:
    "https://github.com/nflverse/nflverse-data/releases/tag/stats_player",

  attribution:
    "NFL statistics provided by nflverse. Fantasy scoring and analysis calculated by The Boys League HQ.",

  maximumDownloadBytes:
    30 * 1024 * 1024,

  requestTimeoutMs: 30000,

  minimumSeason: 2020,

  officialRulingsEnabled: false,
} as const;

export type NflPosition =
  | "QB"
  | "RB"
  | "WR"
  | "TE";

export type NflPlayerWeek = {
  playerId: string;
  playerName: string;
  position: NflPosition;
  team: string;
  season: number;
  week: number;
  seasonType: "REG" | "POST";

  passingYards: number;
  passingTouchdowns: number;
  interceptions: number;
  passingAttempts: number;
  passingTwoPointConversions: number;

  rushingYards: number;
  rushingTouchdowns: number;
  carries: number;
  rushingTwoPointConversions: number;

  receptions: number;
  targets: number;
  receivingYards: number;
  receivingTouchdowns: number;
  receivingTwoPointConversions: number;

  fumblesLost: number;
};

export function nflversePlayerStatsUrl(
  season: number
) {
  if (
    !Number.isInteger(season) ||
    season < NFLVERSE_SOURCE.minimumSeason ||
    season > new Date().getUTCFullYear()
  ) {
    throw new Error(
      "Invalid NFL season."
    );
  }

  return (
    "https://github.com/nflverse/" +
    "nflverse-data/releases/download/" +
    "stats_player/" +
    `stats_player_week_${season}.csv`
  );
}

export function parseNflverseCsv(
  input: string
): string[][] {
  const text =
    input.replace(/^\uFEFF/, "");

  const rows: string[][] = [];

  let row: string[] = [];
  let field = "";
  let quoted = false;

  function finishField() {
    row.push(field);
    field = "";
  }

  function finishRow() {
    finishField();

    if (
      row.some(value => value !== "")
    ) {
      rows.push(row);
    }

    row = [];
  }

  for (
    let i = 0;
    i < text.length;
    i++
  ) {
    const character = text[i];

    if (character === '"') {
      if (
        quoted &&
        text[i + 1] === '"'
      ) {
        field += '"';
        i++;
      } else {
        quoted = !quoted;
      }
    } else if (
      character === "," &&
      !quoted
    ) {
      finishField();
    } else if (
      character === "\n" &&
      !quoted
    ) {
      finishRow();
    } else if (
      character === "\r" &&
      !quoted
    ) {
      continue;
    } else {
      field += character;
    }
  }

  if (quoted) {
    throw new Error(
      "Malformed CSV: unclosed quoted field."
    );
  }

  if (field || row.length) {
    finishRow();
  }

  return rows;
}

const REQUIRED_STAT_COLUMNS = [
  "passing_yards",
  "passing_tds",
  "passing_interceptions",
  "attempts",
  "passing_2pt_conversions",

  "rushing_yards",
  "rushing_tds",
  "carries",
  "rushing_2pt_conversions",

  "receptions",
  "targets",
  "receiving_yards",
  "receiving_tds",
  "receiving_2pt_conversions",

  "sack_fumbles_lost",
  "rushing_fumbles_lost",
  "receiving_fumbles_lost",
] as const;

export function extractNflversePlayerWeeks(
  csv: string,
  expectedSeason: number
) {
  const rows =
    parseNflverseCsv(csv);

  if (rows.length < 2) {
    throw new Error(
      "NFL dataset contains no records."
    );
  }

  const headers = rows[0].map(
    value => value.trim()
  );

  if (
    new Set(headers).size !==
    headers.length
  ) {
    throw new Error(
      "Duplicate NFL dataset columns."
    );
  }

  const index = new Map(
    headers.map(
      (header, i) => [header, i]
    )
  );

  const required = [
    "player_id",
    "player_display_name",
    "position",
    "team",
    "season",
    "week",
    "season_type",
    ...REQUIRED_STAT_COLUMNS,
  ];

  for (const name of required) {
    if (!index.has(name)) {
      throw new Error(
        `Missing NFL dataset column: ${name}`
      );
    }
  }

  const players: NflPlayerWeek[] = [];
  const seen = new Set<string>();

  let excludedRows = 0;

  for (const row of rows.slice(1)) {
    if (
      row.length !== headers.length
    ) {
      throw new Error(
        "NFL dataset row has incorrect length."
      );
    }

    function get(name: string) {
      const location =
        index.get(name);

      if (location === undefined) {
        throw new Error(
          `Unknown column: ${name}`
        );
      }

      return row[location].trim();
    }

    const playerId =
      get("player_id");

    const position =
      get("position");

    if (
      !playerId ||
      playerId === "NA" ||
      !["QB", "RB", "WR", "TE"]
        .includes(position)
    ) {
      excludedRows++;
      continue;
    }

    function number(
      name: string,
      allowNegative = false
    ) {
      const raw = get(name);

      if (
        raw === "" ||
        raw === "NA" ||
        raw === "NaN" ||
        raw === "null"
      ) {
        throw new Error(
          `Missing ${name} for ${playerId}.`
        );
      }

      const value = Number(raw);

      if (
        !Number.isFinite(value) ||
        !Number.isInteger(value) ||
        (!allowNegative && value < 0)
      ) {
        throw new Error(
          `Invalid ${name} for ${playerId}.`
        );
      }

      return value;
    }

    const season = number("season");
    const week = number("week");

    const seasonType =
      get("season_type");

    const name =
      get("player_display_name");

    const team = get("team");

    if (
      season !== expectedSeason ||
      week < 1 ||
      week > 24 ||
      !["REG", "POST"]
        .includes(seasonType) ||
      !name ||
      name === "NA" ||
      !team ||
      team === "NA"
    ) {
      throw new Error(
        `Invalid NFL player identity: ${playerId}`
      );
    }

    const key =
      `${playerId}:${season}:${seasonType}:${week}`;

    if (seen.has(key)) {
      throw new Error(
        `Duplicate NFL player week: ${key}`
      );
    }

    seen.add(key);

    players.push({
      playerId,

      playerName: name,

      position:
        position as NflPosition,

      team,
      season,
      week,

      seasonType:
        seasonType as "REG" | "POST",

      passingYards:
        number("passing_yards", true),

      passingTouchdowns:
        number("passing_tds"),

      interceptions:
        number("passing_interceptions"),

      passingAttempts:
        number("attempts"),

      passingTwoPointConversions:
        number("passing_2pt_conversions"),

      rushingYards:
        number("rushing_yards", true),

      rushingTouchdowns:
        number("rushing_tds"),

      carries:
        number("carries"),

      rushingTwoPointConversions:
        number("rushing_2pt_conversions"),

      receptions:
        number("receptions"),

      targets:
        number("targets"),

      receivingYards:
        number("receiving_yards", true),

      receivingTouchdowns:
        number("receiving_tds"),

      receivingTwoPointConversions:
        number("receiving_2pt_conversions"),

      fumblesLost:
        number("sack_fumbles_lost") +
        number("rushing_fumbles_lost") +
        number("receiving_fumbles_lost"),
    });
  }

  if (players.length === 0) {
    throw new Error(
      "No eligible NFL player records."
    );
  }

  return {
    players,
    excludedRows,

    sourceRows:
      rows.length - 1,

    playerWeeks:
      players.length,
  };
}

export async function fetchNflversePlayerWeeks(
  season: number
) {
  const sourceUrl =
    nflversePlayerStatsUrl(season);

  const response = await fetch(
    sourceUrl,
    {
      method: "GET",

      cache: "no-store",

      redirect: "follow",

      signal: AbortSignal.timeout(
        NFLVERSE_SOURCE.requestTimeoutMs
      ),

      headers: {
        Accept: "text/csv,application/octet-stream",
      },
    }
  );

  if (!response.ok) {
    throw new Error(
      `nflverse returned HTTP ${response.status}.`
    );
  }

  const finalUrl =
    new URL(response.url);

  if (
    finalUrl.protocol !== "https:" ||
    ![
      "github.com",
      "release-assets.githubusercontent.com",
      "objects.githubusercontent.com",
    ].includes(finalUrl.hostname)
  ) {
    throw new Error(
      "Unexpected NFL dataset host."
    );
  }

  const length = Number(
    response.headers.get(
      "content-length"
    ) ?? 0
  );

  if (
    length >
    NFLVERSE_SOURCE.maximumDownloadBytes
  ) {
    throw new Error(
      "NFL dataset exceeds download limit."
    );
  }

  const reader =
    response.body?.getReader();

  if (!reader) {
    throw new Error(
      "NFL dataset response is empty."
    );
  }

  const decoder =
    new TextDecoder("utf-8", {
      fatal: true,
    });

  const chunks: string[] = [];
  let totalBytes = 0;

  try {
    while (true) {
      const { done, value } =
        await reader.read();

      if (done) break;

      totalBytes += value.byteLength;

      if (
        totalBytes >
        NFLVERSE_SOURCE.maximumDownloadBytes
      ) {
        await reader.cancel();

        throw new Error(
          "NFL dataset exceeds download limit."
        );
      }

      chunks.push(
        decoder.decode(value, {
          stream: true,
        })
      );
    }

    chunks.push(decoder.decode());

  } finally {
    reader.releaseLock();
  }

  const csv = chunks.join("");

  const result =
    extractNflversePlayerWeeks(
      csv,
      season
    );

  return {
    ...result,

    source: NFLVERSE_SOURCE.name,

    attribution:
      NFLVERSE_SOURCE.attribution,

    sourceUrl,
    season,

    retrievedAt:
      new Date().toISOString(),

    sourceLastModified:
      response.headers.get(
        "last-modified"
      ),

    sourceETag:
      response.headers.get("etag"),

    totalBytes,

    officialRulingsEnabled: false,
  };
}

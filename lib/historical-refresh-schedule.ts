
export const HISTORICAL_REFRESH_SCHEDULE =
  Object.freeze({

    timezone: "America/Boise",

    dailyRefreshHour: 4,

    dailyRefreshMinute: 0,

    maximumAttempts: 3,

    executionLeaseMinutes: 15,

    refreshAfterAwardApproval: true,

    productionEnabled: false,

    commissionerApprovalRequiredForRefresh: false,

    commissionerApprovalRequiredForAnnualAwards: true,
  });

export function getHistoricalLocalDate(
  now: Date
) {

  if (!Number.isFinite(now.getTime())) {

    throw new Error(
      "Invalid historical refresh date."
    );
  }

  const parts =
    new Intl.DateTimeFormat("en-US", {

      timeZone:
        HISTORICAL_REFRESH_SCHEDULE.timezone,

      year: "numeric",

      month: "2-digit",

      day: "2-digit",

      hour: "2-digit",

      minute: "2-digit",

      hourCycle: "h23",

    }).formatToParts(now);

  const value = (type: string) =>
    parts.find(
      part => part.type === type
    )?.value ?? "";

  return {

    date:
      `${value("year")}-${value("month")}-${value("day")}`,

    hour: Number(value("hour")),

    minute: Number(value("minute")),
  };
}

export function isHistoricalRefreshDue(
  now: Date
): boolean {

  const local =
    getHistoricalLocalDate(now);

  return (

    local.hour ===
      HISTORICAL_REFRESH_SCHEDULE.dailyRefreshHour &&

    local.minute >=
      HISTORICAL_REFRESH_SCHEDULE.dailyRefreshMinute
  );
}

export function getDailyHistoricalRefreshKey(
  now: Date
): string {

  const local =
    getHistoricalLocalDate(now);

  return `historical-refresh:${local.date}`;
}

export function getAwardApprovalRefreshKey(
  season: number,
  revision: number,
  fingerprint: string
): string {

  if (
    !Number.isInteger(season) ||
    season < 2020 ||
    season > 2100 ||
    !Number.isSafeInteger(revision) ||
    revision <= 0 ||
    !/^[a-f0-9]{64}$/.test(fingerprint)
  ) {

    throw new Error(
      "Invalid award approval refresh key."
    );
  }

  return [
    "historical-award-approval",
    season,
    revision,
    fingerprint,
  ].join(":");
}

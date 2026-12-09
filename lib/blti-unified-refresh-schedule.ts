
export const BLTI_UNIFIED_REFRESH_SCHEDULE =
  Object.freeze({
    timezone: "America/Boise",
    dailyCron: "0 16 * * *",
    offseasonRefreshDay: "Wed",
    maximumSnapshotAgeHours: 48,
    minimumIndependentMarketSources: 2,
    minimumIndependentProjectionSources: 2,
    commissionerApprovalRequired: false,
    automaticExecutionEnabled: false,
    officialRulingsEnabled: false,
  });

export type BltiRefreshPhase =
  | "offseason"
  | "preseason"
  | "regular-season"
  | "playoffs"
  | "completed";

export type BltiRefreshCalendar = {
  season: number;
  phase: BltiRefreshPhase;
  verified: boolean;
  throughWeek: number;
  finalWeek: number;
};

export function getBltiLocalDate(
  now = new Date()
) {
  const parts =
    new Intl.DateTimeFormat(
      "en-US",
      {
        timeZone:
          BLTI_UNIFIED_REFRESH_SCHEDULE.timezone,
        year: "numeric",
        month: "2-digit",
        day: "2-digit",
        weekday: "short",
      }
    ).formatToParts(now);

  const get = (type: string) =>
    parts.find(
      part => part.type === type
    )?.value ?? "";

  return {
    date:
      `${get("year")}-${get("month")}-${get("day")}`,
    weekday: get("weekday"),
  };
}

export function evaluateBltiRefreshSchedule(
  calendar: BltiRefreshCalendar,
  lastSuccessfulRefresh: string | null,
  now = new Date()
) {
  const local =
    getBltiLocalDate(now);

  const result = (
    due: boolean,
    reason: string
  ) => ({
    due,
    reason,
    localDate: local.date,
    season: calendar.season,
    commissionerApprovalRequired: false,
    officialRulingsEnabled: false,
  });

  if (
    !calendar.verified ||
    !Number.isInteger(calendar.season) ||
    calendar.season < 2020 ||
    calendar.season > 2100 ||
    !Number.isInteger(calendar.throughWeek) ||
    !Number.isInteger(calendar.finalWeek) ||
    calendar.finalWeek < 1 ||
    calendar.finalWeek > 18 ||
    calendar.throughWeek < 0 ||
    calendar.throughWeek > calendar.finalWeek
  ) {
    return result(
      false,
      "League calendar is unverified."
    );
  }

  if (calendar.phase === "completed") {
    return result(
      false,
      "Season completed; archive existing valuations."
    );
  }

  if (
    calendar.phase === "offseason" &&
    local.weekday !==
      BLTI_UNIFIED_REFRESH_SCHEDULE
        .offseasonRefreshDay
  ) {
    return result(
      false,
      "Offseason refresh is scheduled for Wednesday."
    );
  }

  if (lastSuccessfulRefresh) {
    const previous =
      new Date(lastSuccessfulRefresh);

    if (
      !Number.isFinite(previous.getTime()) ||
      previous.getTime() > now.getTime()
    ) {
      return result(
        false,
        "Previous refresh timestamp is invalid."
      );
    }

    if (
      getBltiLocalDate(previous).date ===
        local.date
    ) {
      return result(
        false,
        "Valuations already refreshed today."
      );
    }
  }

  return result(
    true,
    "Current valuation refresh is due."
  );
}

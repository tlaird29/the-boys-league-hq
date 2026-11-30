import {
  BLTI_REFRESH_POLICY,

  detectBltiSeason,

  detectLatestBltiWeek,

  isBltiRefreshEnabled,

  isBltiSeasonActive,

  refreshBltiValuations,
} from "../lib/blti-valuation-refresh";

let passedTests = 0;

function assert(
  condition: boolean,

  message: string
) {
  if (!condition) {
    throw new Error(
      `FAIL: ${message}`
    );
  }

  passedTests++;

  console.log(
    `PASS: ${message}`
  );
}

function assertThrows(
  callback: () => unknown,

  message: string
) {
  let threw = false;

  try {
    callback();
  } catch {
    threw = true;
  }

  assert(
    threw,

    message
  );
}

function runSeasonTests() {
  console.log(
    "\n--- NFL Season Detection Tests ---"
  );

  assert(
    detectBltiSeason(
      new Date(
        "2026-09-15T12:00:00Z"
      )
    ) === 2026,

    "September uses current NFL season"
  );

  assert(
    detectBltiSeason(
      new Date(
        "2026-11-30T12:00:00Z"
      )
    ) === 2026,

    "November uses current NFL season"
  );

  assert(
    detectBltiSeason(
      new Date(
        "2026-12-31T12:00:00Z"
      )
    ) === 2026,

    "December uses current NFL season"
  );

  assert(
    detectBltiSeason(
      new Date(
        "2027-01-05T12:00:00Z"
      )
    ) === 2026,

    "January preserves previous NFL season"
  );

  assert(
    detectBltiSeason(
      new Date(
        "2027-07-01T12:00:00Z"
      )
    ) === 2026,

    "Offseason preserves previous NFL season"
  );

  assert(
    detectBltiSeason(
      new Date(
        "2027-09-01T12:00:00Z"
      )
    ) === 2027,

    "September rolls into new NFL season"
  );

  assertThrows(
    () =>
      detectBltiSeason(
        new Date("invalid")
      ),

    "Invalid refresh date rejected"
  );
}

function runWeekTests() {
  console.log(
    "\n--- NFL Week Detection Tests ---"
  );

  const records = [
    {
      season: 2026,

      week: 1,

      seasonType: "REG",
    },

    {
      season: 2026,

      week: 10,

      seasonType: "REG",
    },

    {
      season: 2026,

      week: 12,

      seasonType: "REG",
    },

    {
      season: 2026,

      week: 19,

      seasonType: "POST",
    },

    {
      season: 2025,

      week: 18,

      seasonType: "REG",
    },
  ];

  assert(
    detectLatestBltiWeek(
      records,

      2026
    ) === 12,

    "Latest available regular-season week detected"
  );

  assert(
    detectLatestBltiWeek(
      records,

      2025
    ) === 18,

    "Requested season correctly isolated"
  );

  assert(
    detectLatestBltiWeek(
      records,

      2024
    ) === null,

    "Missing season data returns no week"
  );

  assert(
    detectLatestBltiWeek(
      [],

      2026
    ) === null,

    "Empty dataset returns no week"
  );

  assert(
    detectLatestBltiWeek(
      [
        {
          season: 2026,

          week: 19,

          seasonType: "POST",
        },
      ],

      2026
    ) === null,

    "Postseason data excluded"
  );

  assert(
    detectLatestBltiWeek(
      [
        {
          season: 2026,

          week: 19,

          seasonType: "REG",
        },
      ],

      2026
    ) === null,

    "Invalid regular-season week excluded"
  );

  assert(
    detectLatestBltiWeek(
      [
        {
          season: 2020,

          week: 17,

          seasonType: "REG",
        },

        {
          season: 2020,

          week: 18,

          seasonType: "REG",
        },
      ],

      2020
    ) === 17,

    "Historical 17-week season respected"
  );

  assert(
    detectLatestBltiWeek(
      [
        {
          season: 2026,

          week: 2.5,

          seasonType: "REG",
        },
      ],

      2026
    ) === null,

    "Fractional week rejected"
  );
}

function runConfigurationTests() {
  console.log(
    "\n--- Refresh Configuration Tests ---"
  );

  assert(
    isBltiRefreshEnabled(
      undefined
    ) === false,

    "Refresh disabled by default"
  );

  assert(
    isBltiRefreshEnabled(
      "false"
    ) === false,

    "Explicit disabled configuration respected"
  );

  assert(
    isBltiRefreshEnabled(
      "true"
    ) === true,

    "Explicit enable configuration recognized"
  );

  assert(
    isBltiRefreshEnabled(
      "1"
    ) === false,

    "Unexpected enable configuration rejected"
  );

  assert(
    isBltiSeasonActive(
      new Date(
        "2026-11-30T12:00:00Z"
      )
    ),

    "November refresh window enabled"
  );

  assert(
    isBltiSeasonActive(
      new Date(
        "2027-01-05T12:00:00Z"
      )
    ),

    "January refresh window enabled"
  );

  assert(
    !isBltiSeasonActive(
      new Date(
        "2027-07-01T12:00:00Z"
      )
    ),

    "July offseason refresh blocked"
  );

  assert(
    !isBltiSeasonActive(
      new Date(
        "2027-02-01T12:00:00Z"
      )
    ),

    "February offseason refresh blocked"
  );

  assert(
    !isBltiSeasonActive(
      new Date("invalid")
    ),

    "Invalid calendar date blocked"
  );

  assert(
    BLTI_REFRESH_POLICY
      .minimumWeek === 3,

    "Minimum statistical week enforced by policy"
  );

  assert(
    BLTI_REFRESH_POLICY
      .minimumValuedPlayers === 50,

    "Minimum valuation coverage configured"
  );

  assert(
    BLTI_REFRESH_POLICY
      .automaticStorageEnabled === false,

    "Automatic storage remains disabled"
  );

  assert(
    BLTI_REFRESH_POLICY
      .officialRulingsEnabled === false,

    "Official trade rulings remain disabled"
  );
}

async function runDisabledRefreshTests() {
  console.log(
    "\n--- Disabled Refresh Safety Tests ---"
  );

  const result =
    await refreshBltiValuations(
      false
    );

  assert(
    result.status === "disabled",

    "Disabled refresh exits immediately"
  );

  assert(
    result.season === null,

    "Disabled refresh does not retrieve season data"
  );

  assert(
    result.totalMarketPlayers === 0,

    "Disabled refresh produces no market records"
  );

  assert(
    result.valuedPlayers === 0,

    "Disabled refresh produces no player valuations"
  );

  assert(
    result.storageEligible === false,

    "Disabled refresh cannot authorize storage"
  );

  assert(
    result.databaseWrites === 0,

    "Disabled refresh performs no database writes"
  );

  assert(
    result.officialRulingsEnabled === false,

    "Disabled refresh cannot enable official rulings"
  );

  assert(
    Number.isFinite(
      Date.parse(
        result.startedAt
      )
    ),

    "Refresh start timestamp recorded"
  );

  assert(
    Number.isFinite(
      Date.parse(
        result.completedAt
      )
    ),

    "Refresh completion timestamp recorded"
  );
}

async function main() {
  runSeasonTests();

  runWeekTests();

  runConfigurationTests();

  await runDisabledRefreshTests();

  console.log(
    "\n--- BLTI Refresh Summary ---"
  );

  console.log(
    JSON.stringify(
      {
        passedTests,

        refreshSchedule:
          BLTI_REFRESH_POLICY.schedule,

        automaticStorageEnabled: false,

        officialRulingsEnabled: false,

        productionDataStored: false,

        databaseWrites: 0,
      },

      null,

      2
    )
  );

  console.log(
    `\nSUCCESS: ${passedTests} BLTI refresh tests passed.`
  );
}

main().catch(error => {
  console.error(
    "\nBLTI refresh validation failed."
  );

  console.error(error);

  process.exitCode = 1;
});
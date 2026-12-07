
import assert from "node:assert/strict";

import {
  ACTIVE_MANAGERS,
  LEAGUE_START_YEAR,
} from "../lib/league-managers";

import {
  evaluateHistoricalRecordAuthorization,
  type HistoricalRecordPermissions,
} from "../lib/historical-record-authorization";

import {
  calculateAllTimeRecords,
} from "../lib/all-time-records";

import type {
  HistoricalGame,
} from "../lib/lifetime-records";

import {
  fingerprintCareerRecords,
  type CareerRecordPayload,
} from "../lib/career-record-snapshot";

import {
  verifyCareerRecordSnapshot,
} from "../lib/career-record-verification";

import {
  adaptCareerRecordPublication,
  reviewCareerRecordPublication,
  type CareerRecordPublicationEvidence,
} from "../lib/career-record-publication-adapter";

// All data and authorization evidence below are fictional.
// No external requests or production writes are performed.

const permissions: HistoricalRecordPermissions = {
  personalRetrieval: true,
  historicalRetention: true,
  calculatedStatisticsRetention: true,
  automaticImport: true,
  leaguePublication: true,
};

const permissionKeys = Object.keys(
  permissions
) as (keyof HistoricalRecordPermissions)[];

for (let mask = 0; mask < 32; mask++) {
  const candidate = {
    ...permissions,
  };

  permissionKeys.forEach((key, index) => {
    candidate[key] = Boolean(mask & (1 << index));
  });

  const result =
    evaluateHistoricalRecordAuthorization(candidate);

  const expectedStorage =
    candidate.personalRetrieval &&
    candidate.historicalRetention &&
    candidate.calculatedStatisticsRetention &&
    candidate.automaticImport;

  assert.equal(
    result.storageAllowed,
    expectedStorage
  );

  assert.equal(
    result.publicationAllowed,
    expectedStorage &&
    candidate.leaguePublication
  );
}

console.log("PASS: All 32 authorization combinations");

const games: HistoricalGame[] = [];

for (let i = 0; i < ACTIVE_MANAGERS.length; i += 2) {
  const a = ACTIVE_MANAGERS[i];
  const b = ACTIVE_MANAGERS[i + 1];

  games.push({
    season: LEAGUE_START_YEAR,
    week: 1,
    isPlayoffs: false,

    a: {
      managerId: a.id,
      teamName: `Fictional Team ${i + 1}`,
      points: 125,
    },

    b: {
      managerId: b.id,
      teamName: `Fictional Team ${i + 2}`,
      points: 100,
    },

    winnerManagerId: a.id,
  });
}

const records = calculateAllTimeRecords(games);

const payload: CareerRecordPayload = {
  schemaVersion: 1,
  startSeason: LEAGUE_START_YEAR,
  throughSeason: LEAGUE_START_YEAR,
  seasonsVerified: 1,
  matchupsVerified: games.length,
  completedChampionships: 0,
  excludedConsolationMatchups: 0,
  coveragePercentage: 100,
  records,
};

const fingerprint = fingerprintCareerRecords(payload);

assert.equal(
  verifyCareerRecordSnapshot(
    payload,
    fingerprint
  ).verified,
  true
);

assert.equal(
  verifyCareerRecordSnapshot(
    payload,
    "0".repeat(64)
  ).verified,
  false
);

const invalidPayloads: CareerRecordPayload[] = [
  {
    ...payload,
    coveragePercentage: 99,
  },
  {
    ...payload,
    seasonsVerified: 2,
  },
  {
    ...payload,
    throughSeason: 2019,
  },
  {
    ...payload,
    matchupsVerified: 0,
  },
  {
    ...payload,
    matchupsVerified: games.length + 1,
  },
  {
    ...payload,
    completedChampionships: 2,
  },
  {
    ...payload,
    excludedConsolationMatchups: -1,
  },
  {
    ...payload,
    records: {
      ...records,
      managerProfiles: [],
    },
  },
  {
    ...payload,
    records: {
      ...records,
      managerProfiles: [
        ...records.managerProfiles,
        records.managerProfiles[0],
      ],
    },
  },
];

for (const invalid of invalidPayloads) {
  const result = verifyCareerRecordSnapshot(
    invalid,
    fingerprintCareerRecords(invalid)
  );

  assert.equal(result.verified, false);
  assert.ok(result.issues.length > 0);
}

console.log("PASS: Snapshot integrity verification");
console.log("PASS: Invalid coverage and counts rejected");
console.log("PASS: Missing and duplicate managers rejected");

const valid: CareerRecordPublicationEvidence = {
  permissions,
  payload,
  fingerprint,

  // Synthetic positive control for the adapter.
  source: "yahoo",
  status: "published",
  commissionerApproved: true,
  authorizationReference: "FICTIONAL-TEST-ONLY",
};

assert.equal(
  reviewCareerRecordPublication(valid).allowed,
  true
);

const snapshot = adaptCareerRecordPublication(valid);

assert.ok(snapshot);
assert.equal(snapshot.verified, true);
assert.equal(snapshot.publicationAuthorized, true);
assert.equal(snapshot.matchupsVerified, games.length);
assert.deepEqual(snapshot.records, records);

assert.notEqual(snapshot.records, records);

const rejected: CareerRecordPublicationEvidence[] = [
  {
    ...valid,
    source: "synthetic",
  },
  {
    ...valid,
    source: "unverified",
  },
  {
    ...valid,
    status: "draft",
  },
  {
    ...valid,
    status: "verified",
  },
  {
    ...valid,
    status: "superseded",
  },
  {
    ...valid,
    commissionerApproved: false,
  },
  {
    ...valid,
    authorizationReference: "",
  },
  {
    ...valid,
    fingerprint: "0".repeat(64),
  },
];

for (const key of permissionKeys) {
  rejected.push({
    ...valid,
    permissions: {
      ...permissions,
      [key]: false,
    },
  });
}

for (const evidence of rejected) {
  assert.equal(
    reviewCareerRecordPublication(evidence).allowed,
    false
  );

  assert.equal(
    adaptCareerRecordPublication(evidence),
    null
  );
}

console.log("PASS: Approved snapshot adaptation");
console.log("PASS: Unauthorized publication rejected");
console.log("PASS: Draft and superseded snapshots rejected");
console.log("PASS: Commissioner approval enforced");

console.log(
  "HISTORICAL RECORD PUBLICATION TESTS PASSED"
);

console.log("Live Yahoo requests: 0");
console.log("Production database writes: 0");

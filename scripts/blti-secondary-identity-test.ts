
import assert from "node:assert/strict";

import {
  parseSecondaryPlayerCrosswalk,
  loadSecondaryPlayerCrosswalk,
} from "../lib/blti-secondary-player-crosswalk";

const csv = [
  "gsis_id,display_name,birth_date,position",
  "00-0000100,Fixture Kicker,2000-01-01,K",
  "00-0000101,Second Kicker,2001-01-01,K",
  "00-0000102,Third Kicker,2002-01-01,K",
].join("\n");

const sleeper = {
  "100": {
    full_name: "Fixture Kicker",
    birth_date: "2000-01-01",
    position: "K",
  },
  "101": {
    full_name: "Second Kicker",
    birth_date: "2001-01-01",
    position: "K",
  },
  "102": {
    full_name: "Second Kicker",
    birth_date: "2001-01-01",
    position: "K",
  },
  "103": {
    full_name: "Third Kicker",
    birth_date: "2002-01-01",
    position: "QB",
  },
};

const parsed =
  parseSecondaryPlayerCrosswalk(
    csv,
    sleeper
  );

assert.deepEqual(parsed, [
  {
    sleeperId: "100",
    gsisId: "00-0000100",
  },
]);

const conflict =
  parseSecondaryPlayerCrosswalk(
    csv,
    {
      "100": {
        ...sleeper["100"],
        gsis_id: "00-0000999",
      },
    }
  );

assert.equal(conflict.length, 0);

const duplicateRegistry =
  parseSecondaryPlayerCrosswalk(
    csv +
      "\n00-0000999,Fixture Kicker,2000-01-01,K",
    sleeper
  );

assert.equal(
  duplicateRegistry.length,
  0
);

console.log(
  "PASS: Exact name, birth date and position."
);

console.log(
  "PASS: Ambiguous identities rejected."
);

console.log(
  "PASS: Conflicting GSIS identifiers rejected."
);

async function main() {
  const result =
    await loadSecondaryPlayerCrosswalk();

  const targets = new Set([
    "00-0040899",
    "00-0041145",
    "00-0041182",
    "00-0039229",
  ]);

  const resolved =
    result.entries.filter(
      entry => targets.has(entry.gsisId)
    );

  console.log(
    JSON.stringify({
      totalMappings:
        result.entryCount,

      resolvedTargetMappings:
        resolved,

      resolvedTargetCount:
        new Set(
          resolved.map(
            entry => entry.gsisId
          )
        ).size,

      officialRulingsEnabled: false,
    }, null, 2)
  );

  assert.ok(
    resolved.length >= 1,
    "No previously unmatched kicker resolved."
  );
}

main().catch(error => {
  console.error(error);
  process.exitCode = 1;
});

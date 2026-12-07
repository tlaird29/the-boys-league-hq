
import assert from "node:assert/strict";

import {
  CAREER_PUBLICATION_QUERY,
  createCareerRecordPrivateTransport,
} from "../lib/career-record-private-transport";

async function main() {

  let reads = 0;

  const fixture = {
    fictionalFixture: true,
    status: "published",
    revision: 1,
  };

  const loader =
    createCareerRecordPrivateTransport(
      async statement => {

        reads++;

        assert.equal(
          statement,
          CAREER_PUBLICATION_QUERY
        );

        assert.match(
          statement,
          /^SELECT public\.read_verified_career_record_publication\(\) AS publication$/
        );

        return {
          rows: [
            { publication: fixture },
          ],
        };
      }
    );

  assert.equal(reads, 0);

  assert.deepEqual(
    await loader(),
    fixture
  );

  assert.equal(reads, 1);

  console.log(
    "PASS: Lazy read-only publication transport"
  );

  const emptyPublication =
    createCareerRecordPrivateTransport(
      async () => ({
        rows: [
          { publication: null },
        ],
      })
    );

  assert.equal(
    await emptyPublication(),
    null
  );

  console.log(
    "PASS: Empty publication handling"
  );

  const missingRows =
    createCareerRecordPrivateTransport(
      async () => ({
        rows: [],
      })
    );

  await assert.rejects(
    missingRows,
    /Invalid career publication response/
  );

  const duplicateRows =
    createCareerRecordPrivateTransport(
      async () => ({
        rows: [
          { publication: fixture },
          { publication: fixture },
        ],
      })
    );

  await assert.rejects(
    duplicateRows,
    /Invalid career publication response/
  );

  console.log(
    "PASS: Invalid result protection"
  );

  const failedConnection =
    createCareerRecordPrivateTransport(
      async () => {
        throw new Error(
          "Fictional database failure"
        );
      }
    );

  await assert.rejects(
    failedConnection
  );

  console.log(
    "PASS: Database failure propagation"
  );

  console.log(
    "All private transport tests passed."
  );
}

main().catch(() => {
  console.error(
    "Private transport verification failed."
  );

  process.exitCode = 1;
});

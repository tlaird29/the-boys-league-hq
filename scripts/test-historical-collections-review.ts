import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { historicalDirectoryTarget, reviewHistoricalCollections } from "../lib/historical-collections-review";

async function main() {
  let calls = 0;
  const blocked = await reviewHistoricalCollections({
    seasons: [2026, 2025, 2026, 2019, 2101],
    managerIds: ["a", "a", "b"],
    recordBookAllowed: false, archiveReadEnabled: false, annualReadAllowed: false,
    readArchive: async () => { calls++; throw new Error("blocked"); },
    readAnnual: async () => { calls++; throw new Error("blocked"); },
    readTrophy: async () => { calls++; throw new Error("blocked"); },
  });
  assert.equal(calls, 0);
  assert.equal(blocked.recordBook, "blocked");
  assert.deepEqual(blocked.seasons, [
    { season: 2026, archive: "blocked", annualAwards: "blocked" },
    { season: 2025, archive: "blocked", annualAwards: "blocked" },
  ]);
  assert.equal(blocked.managers.length, 2);
  assert.equal(blocked.managers[0].lifetime, "blocked");
  console.log("PASS: blocked readers never called; directory scope deduplicated");

  const validAward = (season: number) => ({
    season, seasonComplete: true, historicalCoverageVerified: true, publicationAuthorized: true,
  });
  const reviewed = await reviewHistoricalCollections({
    seasons: [2026, 2025, 2024, 2023, 2022],
    managerIds: ["complete", "partial", "wrong-id", "failed", "invalid"],
    recordBookAllowed: true, archiveReadEnabled: true, annualReadAllowed: true,
    readArchive: async year => {
      if (year === 2024) throw new Error("failed");
      return year === 2025 ? { season: year } : { season: 2020 };
    },
    readAnnual: async () => [
      validAward(2025),
      validAward(2024), validAward(2024),
      { ...validAward(2023), publicationAuthorized: false },
      { ...validAward(2022), seasonComplete: false },
    ],
    readTrophy: async managerId => {
      if (managerId === "failed") throw new Error("failed");
      return {
        managerId: managerId === "wrong-id" ? "other" : managerId,
        verified: managerId !== "invalid",
        complete: managerId !== "partial",
        totals: { championship: 0, annual: 2, weekly: managerId === "partial" ? null : 3, superlative: 0 },
      };
    },
  });
  assert.equal(reviewed.recordBook, "available");
  assert.deepEqual(reviewed.seasons.map(r => [r.season, r.archive, r.annualAwards]), [
    [2026, "unavailable", "unavailable"],
    [2025, "available", "available"],
    [2024, "unavailable", "unavailable"],
    [2023, "unavailable", "unavailable"],
    [2022, "unavailable", "unavailable"],
  ]);
  assert.equal(reviewed.managers[0].coverage.championship, "available");
  assert.equal(reviewed.managers[0].lifetime, "available");
  assert.equal(reviewed.managers[1].coverage.weekly, "unavailable");
  assert.equal(reviewed.managers[1].lifetime, "unavailable");
  for (const row of reviewed.managers.slice(2)) assert.equal(row.lifetime, "unavailable");
  console.log("PASS: valid season identity, award revision exclusions, zero trophies and incomplete collections");

  const independent = await reviewHistoricalCollections({
    seasons: [2025], managerIds: ["a"], recordBookAllowed: false,
    archiveReadEnabled: true, annualReadAllowed: false,
    readArchive: async season => ({ season }),
    readAnnual: async () => { throw new Error("blocked"); },
    readTrophy: async () => { throw new Error("blocked"); },
  });
  assert.equal(independent.seasons[0].archive, "available");
  assert.equal(independent.seasons[0].annualAwards, "blocked");
  assert.equal(independent.managers[0].lifetime, "blocked");
  console.log("PASS: publication gates remain separate");

  assert.equal(historicalDirectoryTarget(new Date("2027-08-31T23:00:00Z")), 2026);
  assert.equal(historicalDirectoryTarget(new Date("2027-09-01T06:00:00Z")), 2027);
  assert.equal(historicalDirectoryTarget(new Date("2028-01-01T12:00:00Z")), 2027);
  console.log("PASS: future-season directory display without verified rollover");

  const page = readFileSync("app/commissioner/record-book-verification/page.tsx", "utf8");
  const guard = page.indexOf("if (!user)");
  assert.ok(guard >= 0 && guard < page.indexOf("const collections = await reviewHistoricalCollections"));
  for (const text of ["getRecordBookPublicationReview(snapshot)", "getPublishedDocumentaryReadiness().archiveReadEnabled", "getAnnualAwardDatabaseAccess().readAllowed", "await loadAuthorizedSeasonArchive(season)", "readAnnual: readPublishedAnnualAwards", "await getManagerTrophyProfile", "reconcileLifetimeManagerTrophies", "does not change approvals"]) {
    assert.ok(page.includes(text), text);
  }
  for (const text of ['"use server"', ".insert(", ".update(", ".delete("]) assert.ok(!page.includes(text));
  const manager = readFileSync("app/managers/[slug]/page.tsx", "utf8");
  assert.ok(manager.includes("historicalDirectoryTarget()"));
  assert.ok(manager.includes("getPublishableLeagueRecords("));
  assert.ok(manager.includes("snapshot.publicationAuthorized"));
  console.log("PASS: commissioner authentication and authorized projection wiring");

  console.log("SUCCESS: A2.3 historical collection verification passed");
}

main().catch(error => { console.error(error); process.exitCode = 1; });

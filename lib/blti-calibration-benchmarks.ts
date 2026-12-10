
import {
  evaluateStandalonePackage,
  BLTI_PACKAGE_POLICY,
  type BltiPackageSettings,
  type StandaloneTradeAsset,
} from "./blti-standalone-package";

export type BltiCalibrationBenchmark = {
  id: string;
  description: string;
  sideA: readonly StandaloneTradeAsset[];
  sideB: readonly StandaloneTradeAsset[];
  expectedWithinThreshold: boolean;
};

function asset(
  id: string,
  grade: number,
  name = id
): StandaloneTradeAsset {
  return {
    id,
    name,
    grade,
  };
}

export const BLTI_CALIBRATION_BENCHMARKS:
  readonly BltiCalibrationBenchmark[] = [
    {
      id: "commissioner-elite-package",
      description:
        "Illustrative Gibbs for Lamb and Bowers scenario.",
      sideA: [
        asset("gibbs", 96, "Jahmyr Gibbs"),
      ],
      sideB: [
        asset("lamb", 88, "CeeDee Lamb"),
        asset("bowers", 45, "Brock Bowers"),
      ],
      expectedWithinThreshold: true,
    },
    {
      id: "balanced-one-for-one",
      description:
        "Comparable high-end starters.",
      sideA: [
        asset("starter-a", 85),
      ],
      sideB: [
        asset("starter-b", 82),
      ],
      expectedWithinThreshold: true,
    },
    {
      id: "elite-for-bench-package",
      description:
        "Elite asset offered for three low-value players.",
      sideA: [
        asset("elite", 95),
      ],
      sideB: [
        asset("bench-a", 20),
        asset("bench-b", 15),
        asset("bench-c", 10),
      ],
      expectedWithinThreshold: false,
    },
    {
      id: "exact-threshold",
      description:
        "Exactly 25 points is permitted.",
      sideA: [
        asset("threshold-a", 90),
      ],
      sideB: [
        asset("threshold-b", 65),
      ],
      expectedWithinThreshold: true,
    },
    {
      id: "above-threshold",
      description:
        "A 25.1-point gap exceeds the league rule.",
      sideA: [
        asset("threshold-a", 90),
      ],
      sideB: [
        asset("threshold-b", 64.9),
      ],
      expectedWithinThreshold: false,
    },
    {
      id: "balanced-two-for-two",
      description:
        "Equal-sized packages receive no surplus discount.",
      sideA: [
        asset("a1", 85),
        asset("a2", 60),
      ],
      sideB: [
        asset("b1", 80),
        asset("b2", 65),
      ],
      expectedWithinThreshold: true,
    },
  ];

export function runBltiCalibrationBenchmarks(
  settings: BltiPackageSettings =
    BLTI_PACKAGE_POLICY
) {
  const results =
    BLTI_CALIBRATION_BENCHMARKS.map(
      benchmark => {
        const result =
          evaluateStandalonePackage(
            benchmark.sideA,
            benchmark.sideB,
            settings
          );

        const reversed =
          evaluateStandalonePackage(
            benchmark.sideB,
            benchmark.sideA,
            settings
          );

        const symmetric =
          result.assessment !== null &&
          reversed.assessment !== null &&
          result.assessment.gap ===
            reversed.assessment.gap;

        const waiverFree =
          result.assessment !== null &&
          result.assessment
            .waiverAdditionValueA === 0 &&
          result.assessment
            .waiverAdditionValueB === 0;

        const passed =
          result.assessment?.withinThreshold ===
            benchmark.expectedWithinThreshold &&
          symmetric &&
          waiverFree;

        return {
          id: benchmark.id,
          description: benchmark.description,
          expectedWithinThreshold:
            benchmark.expectedWithinThreshold,
          actualWithinThreshold:
            result.assessment
              ?.withinThreshold ?? null,
          gap:
            result.assessment?.gap ?? null,
          symmetric,
          waiverFree,
          passed,
        };
      }
    );

  return {
    total: results.length,
    passed:
      results.filter(row => row.passed).length,
    failed:
      results.filter(row => !row.passed).length,
    results,
    syntheticEvidenceOnly: true,
    livePlayerValuationsVerified: false,
    historicalCalibrationVerified: false,
    officialRulingsEnabled: false,
  };
}

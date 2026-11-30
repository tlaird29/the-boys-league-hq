import {
  NextResponse,
} from "next/server";

import {
  BLTI_NORMALIZATION_POLICY,
} from "../../../../../lib/blti-normalization";

import {
  BLTI_REFRESH_POLICY,
} from "../../../../../lib/blti-valuation-refresh";

import {
  BLTI_FALLBACK_POLICY,
} from "../../../../../lib/blti-valuation-fallback";

import {
  BLTI_STORAGE_POLICY,
} from "../../../../../lib/blti-valuation-storage";

import {
  BLTI_TRADE_POLICY,
} from "../../../../../lib/blti-trade-evaluator";

export const runtime = "nodejs";

export const dynamic = "force-dynamic";

export async function GET() {
  return NextResponse.json(
    {
      success: true,

      system: "Boys League Trade Index",

      mode: "experimental-infrastructure",

      availability: "unavailable",

      formulaVersion:
        BLTI_NORMALIZATION_POLICY.version,

      tradePolicyVersion:
        BLTI_TRADE_POLICY.version,

      league: {
        teams: 10,

        format: "redraft",

        receptionPoints: 1,

        passingTouchdownPoints: 6,

        maximumTradeGap:
          BLTI_TRADE_POLICY.maximumGap,

        maximumPlayersPerSide:
          BLTI_TRADE_POLICY.maximumPlayersPerSide,

        surplusPlayerDiscount:
          BLTI_TRADE_POLICY.surplusPlayerDiscount,
      },

      freshnessPolicy: {
        freshMarketAgeHours:
          BLTI_FALLBACK_POLICY.freshMarketAgeHours,

        maximumFallbackAgeHours:
          BLTI_FALLBACK_POLICY.maximumFallbackAgeHours,

        maximumStatisticalWeekLag:
          BLTI_FALLBACK_POLICY.maximumStatisticalWeekLag,
      },

      infrastructure: {
        normalizationImplemented: true,

        refreshImplemented: true,

        fallbackImplemented: true,

        storageSchemaImplemented: true,

        experimentalEvaluatorImplemented: true,

        refreshSchedule:
          BLTI_REFRESH_POLICY.schedule,

        refreshEnabled:
          process.env.BLTI_REFRESH_ENABLED ===
            "true",

        automaticStorageEnabled:
          BLTI_STORAGE_POLICY.automaticWritesEnabled,
      },

      production: {
        sourceAccessAuthorized: false,

        retentionAuthorized: false,

        historicalCalibrationVerified: false,

        playerAvailabilityVerified: false,

        projectionsVerified: false,

        snapshotReaderImplemented: false,

        liveValuationsAvailable: false,

        experimentalEvaluationAvailable: false,

        officialRulingsEnabled: false,
      },

      snapshot: null,

      message:
        "BLTI infrastructure is available, but production player valuations are not yet authorized for use.",

      issues: [
        "External provider authorization remains unverified.",

        "Historical valuation storage is not active.",

        "Production snapshot retrieval is not implemented.",

        "Historical trade calibration remains incomplete.",

        "Official trade rulings remain disabled.",
      ],
    },

    {
      status: 200,

      headers: {
        "Cache-Control":
          "no-store, max-age=0",
      },
    }
  );
}
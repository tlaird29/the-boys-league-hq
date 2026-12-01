import {
  FIRST_SEASON,
  getCurrentArchiveSeason,
} from "../app/season-recaps";

import {
  planDocumentaryProduction,
  type DocumentaryProductionInput,
} from "./documentary-production";

import {
  DOCUMENTARY_EXECUTION_POLICY,
} from "./documentary-execution";

import {
  DOCUMENTARY_STORAGE_POLICY,
} from "./documentary-storage";

export const DOCUMENTARY_COORDINATOR_POLICY = {
  version: "1.0.0",
  timeZone: "America/Boise",
  requireVerifiedSeasonCompletion: true,
  requireApprovedHistoricalArchive: true,
  requireCommissionerReview: true,
  automaticProductionEnabled: false,
  automaticEmailEnabled: false,
  automaticPublicationEnabled: false,
  maximumAutomaticSpendingCents: 0,
} as const;

export function coordinateDocumentaryProduction(
  input: DocumentaryProductionInput
) {
  const production =
    planDocumentaryProduction(input);

  let nextAction: string;

  switch (production.stage) {
    case "historical-evidence":
      nextAction =
        "Wait for authorized and verified historical evidence.";
      break;

    case "script-generation":
      nextAction =
        "Prepare a documentary script for commissioner review.";
      break;

    case "script-review":
      nextAction =
        "Obtain commissioner approval of the current script.";
      break;

    case "narration-production":
      nextAction =
        "Prepare and verify authorized narration.";
      break;

    case "graphics-production":
      nextAction =
        "Prepare and verify documentary graphics.";
      break;

    case "video-rendering":
      nextAction =
        "Render and independently inspect the documentary.";
      break;

    case "final-review":
      nextAction =
        "Obtain commissioner approval of the current video.";
      break;

    case "publication-authorization":
      nextAction =
        "Obtain explicit publication authorization.";
      break;

    case "archive-publication":
      nextAction =
        "Verify private storage and playback authorization.";
      break;
  }

  if (production.status === "already-published") {
    nextAction =
      "Preserve the published documentary.";
  }

  if (
    production.status === "revision-review-required"
  ) {
    nextAction =
      "Commissioner revision review is required.";
  }

  return {
    season: input.season,
    production,
    nextAction,
    executionMode: "readiness-check-only" as const,
    automaticExecutionEnabled: false,
    automaticPublicationEnabled: false,
    yahooRequests: 0,
    aiRequests: 0,
    narrationRequests: 0,
    renderingRequests: 0,
    databaseWrites: 0,
    storageWrites: 0,
    emailsSent: 0,
    amountSpentCents: 0,
  };
}

export function getDocumentaryCoordinatorStatus(
  now = new Date()
) {
  const validDate =
    now instanceof Date &&
    Number.isFinite(now.getTime());

  const currentSeason = validDate
    ? getCurrentArchiveSeason(now)
    : FIRST_SEASON;

  const queue = [];

  if (validDate && currentSeason <= 2100) {
    for (
      let season = currentSeason;
      season >= FIRST_SEASON;
      season--
    ) {
      queue.push(
        coordinateDocumentaryProduction({
          season,
          now,
          evidence: null,
        })
      );
    }
  }

  return {
    status: validDate
      ? "preproduction" as const
      : "blocked" as const,

    currentSeason,
    policy: DOCUMENTARY_COORDINATOR_POLICY,

    infrastructure: {
      productionPlannerImplemented: true,
      scriptEngineImplemented: true,
      narrationPlannerImplemented: true,
      graphicsPlannerImplemented: true,
      compositionPlannerImplemented: true,
      reviewValidationImplemented: true,
      executionAdapterImplemented: true,
      storagePathValidationImplemented: true,
      playbackPolicyImplemented: true,
      postseasonCoordinatorImplemented: true,
    },

    activationRequirements: [
      "Authorized historical archive retrieval",
      "Verified historical storyline adapter",
      "Authenticated commissioner review persistence",
      "Authorized narration provider",
      "Actual graphics renderer",
      "Independent audio and video inspection",
      "Production budget authorization",
      "Private storage bucket configuration",
      "Authorized storage writer and reader",
      "Distributed execution locking",
      "Authenticated playback authorization",
      "Signed URL generation",
      "Commissioner publication approval",
      "Scheduled execution verification",
    ],

    executionPolicy: DOCUMENTARY_EXECUTION_POLICY,
    storagePolicy: DOCUMENTARY_STORAGE_POLICY,

    queue,

    liveIntegrationVerified: false,
    productionActivationEnabled: false,
    readyForExecution: false,
    readyForPublication: false,
    yahooRequests: 0,
    aiRequests: 0,
    narrationRequests: 0,
    renderingRequests: 0,
    databaseWrites: 0,
    storageWrites: 0,
    emailsSent: 0,
    amountSpentCents: 0,
  };
}
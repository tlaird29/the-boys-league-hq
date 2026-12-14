
import {
  validFinaleSeason,
  type HistoricalFinaleStage,
} from "./historical-finale-policy";

export type HistoricalFinaleEvidence = {
  season: number;
  seasonComplete: boolean;
  historicalCoverageVerified: boolean;

  awardRevision: string | null;
  approvedAwardRevision: string | null;
  publishedAwardRevision: string | null;

  archiveAwardRevision: string | null;
  archiveVerified: boolean;

  documentaryRevision: string | null;
  documentaryAwardRevision: string | null;
  documentaryAssetHash: string | null;
  documentaryAssetVerified: boolean;

  approvedDocumentaryRevision: string | null;
  approvedDocumentaryAssetHash: string | null;

  publishedDocumentaryRevision: string | null;
  publishedDocumentaryAssetHash: string | null;

  documentaryProductionInProgress: boolean;
};

export function emptyHistoricalFinaleEvidence(
  season: number
): HistoricalFinaleEvidence {
  return {
    season,
    seasonComplete: false,
    historicalCoverageVerified: false,

    awardRevision: null,
    approvedAwardRevision: null,
    publishedAwardRevision: null,

    archiveAwardRevision: null,
    archiveVerified: false,

    documentaryRevision: null,
    documentaryAwardRevision: null,
    documentaryAssetHash: null,
    documentaryAssetVerified: false,

    approvedDocumentaryRevision: null,
    approvedDocumentaryAssetHash: null,

    publishedDocumentaryRevision: null,
    publishedDocumentaryAssetHash: null,

    documentaryProductionInProgress: false,
  };
}

function validRevision(
  revision: string | null
): revision is string {
  return (
    typeof revision === "string" &&
    revision.trim().length > 0 &&
    revision.length <= 200
  );
}

function validAssetHash(
  hash: string | null
): hash is string {
  return (
    typeof hash === "string" &&
    /^[a-f0-9]{64}$/i.test(hash)
  );
}

export function evaluateHistoricalFinaleProgress(
  evidence: HistoricalFinaleEvidence
): HistoricalFinaleStage {

  if (!validFinaleSeason(evidence.season)) {
    return "blocked";
  }

  if (evidence.seasonComplete !== true) {
    return "awaiting-season-completion";
  }

  if (
    evidence.historicalCoverageVerified !== true
  ) {
    return "awaiting-historical-coverage";
  }

  if (!validRevision(evidence.awardRevision)) {
    return "awaiting-award-generation";
  }

  if (
    evidence.approvedAwardRevision !==
    evidence.awardRevision
  ) {
    return "awaiting-award-approval";
  }

  if (
    evidence.publishedAwardRevision !==
    evidence.awardRevision
  ) {
    return "awaiting-award-publication";
  }

  if (
    evidence.archiveVerified !== true ||
    evidence.archiveAwardRevision !==
      evidence.awardRevision
  ) {
    return "awaiting-archive";
  }

  if (
    !validRevision(evidence.documentaryRevision) ||
    evidence.documentaryAwardRevision !==
      evidence.awardRevision ||
    evidence.documentaryAssetVerified !== true ||
    !validAssetHash(
      evidence.documentaryAssetHash
    )
  ) {
    return "awaiting-documentary-production";
  }

  if (
    evidence.approvedDocumentaryRevision !==
      evidence.documentaryRevision ||
    evidence.approvedDocumentaryAssetHash !==
      evidence.documentaryAssetHash
  ) {
    return "awaiting-documentary-approval";
  }

  if (
    evidence.publishedDocumentaryRevision !==
      evidence.documentaryRevision ||
    evidence.publishedDocumentaryAssetHash !==
      evidence.documentaryAssetHash
  ) {
    return "awaiting-documentary-publication";
  }

  return "complete";
}

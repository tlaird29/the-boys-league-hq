import type {
  AnnualDocumentaryDraft,
} from "./annual-season-documentary";

import type {
  AnnualDocumentaryAsset,
} from "./annual-season-publication";

export type AnnualDocumentaryDatabaseRecord = {
  season: number;
  revision: number;
  award_revision: number;

  status:
    | "awaiting-review"
    | "approved"
    | "published"
    | "superseded";

  authorization_reference: string;

  documentary_payload:
    AnnualDocumentaryDraft;

  asset_payload:
    AnnualDocumentaryAsset | null;

  approved_by: string | null;
  approved_at: string | null;
  published_at: string | null;
};

export function verifyAnnualDocumentaryRecord(
  value: unknown,
  authorizationReference: string,
  expectedAwardRevision: number
): AnnualDocumentaryDatabaseRecord | null {
  try {
    if (
      !value ||
      typeof value !== "object" ||
      !authorizationReference.trim()
    ) {
      return null;
    }

    const record =
      value as AnnualDocumentaryDatabaseRecord;

    const documentary =
      record.documentary_payload;

    const asset =
      record.asset_payload;

    if (
      record.status !== "published" ||
      record.authorization_reference !==
        authorizationReference ||
      !Number.isInteger(record.season) ||
      record.season < 2020 ||
      record.season > 2100 ||
      !Number.isSafeInteger(record.revision) ||
      record.revision <= 0 ||
      record.award_revision !==
        expectedAwardRevision ||
      !documentary ||
      !asset ||
      documentary.status !== "approved" ||
      documentary.season !== record.season ||
      documentary.revision !== record.revision ||
      documentary.awardRevision !==
        record.award_revision ||
      !documentary.title.trim() ||
      !record.approved_by?.trim() ||
      documentary.approvedBy !==
        record.approved_by ||
      !Array.isArray(documentary.issues) ||
      documentary.issues.length > 0 ||
      !Array.isArray(documentary.scenes) ||
      documentary.scenes.length === 0 ||
      asset.verified !== true ||
      asset.season !== record.season ||
      asset.awardRevision !==
        record.award_revision ||
      asset.documentaryRevision !==
        record.revision
    ) {
      return null;
    }

    const approvedAt =
      Date.parse(record.approved_at ?? "");

    const publishedAt =
      Date.parse(record.published_at ?? "");

    if (
      !Number.isFinite(approvedAt) ||
      !Number.isFinite(publishedAt) ||
      approvedAt !== Date.parse(
        documentary.approvedAt ?? ""
      ) ||
      publishedAt < approvedAt ||
      publishedAt > Date.now()
    ) {
      return null;
    }

    const duration =
      documentary.scenes.reduce(
        (total, scene) =>
          total + scene.durationSeconds,
        0
      );

    if (
      documentary.scenes.some(
        scene =>
          !scene.narration.trim() ||
          !Number.isFinite(
            scene.durationSeconds
          ) ||
          scene.durationSeconds <= 0
      ) ||
      duration !== documentary.durationSeconds ||
      duration < 100 ||
      duration > 140 ||
      !Number.isFinite(asset.durationSeconds) ||
      asset.durationSeconds < 100 ||
      asset.durationSeconds > 140
    ) {
      return null;
    }

    const urls = [
      asset.videoUrl,
      ...(asset.downloadUrl
        ? [asset.downloadUrl]
        : []),
    ];

    for (const value of urls) {
      const url = new URL(value);

      if (
        url.protocol !== "https:" ||
        url.username ||
        url.password
      ) {
        return null;
      }
    }

    return record;
  } catch {
    return null;
  }
}


import {
  validNewsletterDeliveryIdentity,
  type NewsletterDeliveryIdentity,
} from "./newsletter-delivery-identity";

import {
  getNewsletterDraftRevision,
} from "./newsletter-draft-revision";

export type EditorApprovalDraft = {
  id: string;
  year: number;
  week: number;
  status: string;
  updated_at: string;
  sections: unknown;
  history: unknown;
};

export type EditorApprovalSelection = {
  year: number;
  week: number;
  expectedRevision: unknown;
};

export type EditorApprovalValidation =
  | {
      status: "ready";
      identity: NewsletterDeliveryIdentity;
    }
  | {
      status:
        | "invalid"
        | "not-found"
        | "conflict";
      identity: null;
    };

export function validateEditorApproval(
  draft: EditorApprovalDraft | null,
  selection: EditorApprovalSelection
): EditorApprovalValidation {

  if (
    typeof selection.expectedRevision !== "string" ||
    !/^[a-f0-9]{64}$/.test(
      selection.expectedRevision
    )
  ) {
    return {
      status: "invalid",
      identity: null,
    };
  }

  if (!draft) {
    return {
      status: "not-found",
      identity: null,
    };
  }

  if (
    draft.year !== selection.year ||
    draft.week !== selection.week ||
    draft.status !== "draft"
  ) {
    return {
      status: "conflict",
      identity: null,
    };
  }

  const revision =
    getNewsletterDraftRevision(draft);

  if (
    revision !== selection.expectedRevision
  ) {
    return {
      status: "conflict",
      identity: null,
    };
  }

  const identity: NewsletterDeliveryIdentity = {
    year: draft.year,
    week: draft.week,
    draftId: draft.id,
    revision,
  };

  if (
    !validNewsletterDeliveryIdentity(identity)
  ) {
    return {
      status: "invalid",
      identity: null,
    };
  }

  return {
    status: "ready",
    identity,
  };
}

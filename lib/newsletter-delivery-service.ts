
import "server-only";

import {
  createClient,
} from "@supabase/supabase-js";

import {
  getNewsletterAuthorization,
} from "./newsletter-authorization";

import {
  createNewsletterExecutionStore,
} from "./newsletter-execution-store";

import {
  createNewsletterResendProvider,
} from "./newsletter-resend-provider";

import {
  executeNewsletterDelivery,
  type SavedNewsletterDraft,
} from "./newsletter-delivery-adapter";

import type {
  NewsletterDeliveryResult,
} from "./newsletter-delivery-coordinator";

export type NewsletterDeliveryServiceResult = {
  status:
    | "blocked"
    | "unconfigured"
    | "completed"
    | "failed";

  result:
    NewsletterDeliveryResult | null;

  blockers: string[];

  productionActivated: boolean;

  publicationPerformed: false;
};

export function getNewsletterDeliveryServiceReadiness() {

  const authorization =
    getNewsletterAuthorization();

  const requirements = [

    {
      id: "delivery-authorization",
      passed:
        authorization.deliveryAuthorized,
      label:
        "Newsletter delivery authorization",
    },

    {
      id: "verified-draft-integration",
      passed:
        authorization.verifiedDraftIntegration,
      label:
        "Verified draft integration",
    },

    {
      id: "delivery-enabled",
      passed:
        authorization.deliveryEnabled,
      label:
        "Production delivery enabled",
    },

    {
      id: "execution-configuration",
      passed:
        process.env.NEWSLETTER_VERIFIED_DELIVERY
          === "enabled",
      label:
        "Delivery execution configuration",
    },

    {
      id: "database-configuration",
      passed:
        Boolean(
          process.env.NEXT_PUBLIC_SUPABASE_URL
            ?.trim() &&
          process.env.SUPABASE_SERVICE_ROLE_KEY
            ?.trim()
        ),
      label:
        "Database service configuration",
    },

    {
      id: "email-configuration",
      passed:
        Boolean(
          process.env.RESEND_API_KEY?.trim() &&
          process.env.RESEND_FROM_EMAIL?.trim() &&
          process.env.COMMISSIONER_EMAIL?.trim()
        ),
      label:
        "Commissioner email configuration",
    },
  ];

  return {

    adapterImplemented: true,

    databaseStoreImplemented: true,

    providerAdapterImplemented: true,

    requirements,

    blockers:
      requirements
        .filter(
          requirement =>
            !requirement.passed
        )
        .map(
          requirement =>
            requirement.label
        ),

    ready:
      requirements.every(
        requirement =>
          requirement.passed
      ),

    liveIntegrationVerified: false,

    automaticPublicationEnabled: false,
  };
}

export async function runNewsletterDeliveryService(
  loadDraft?: () =>
    Promise<SavedNewsletterDraft | null>
): Promise<NewsletterDeliveryServiceResult> {

  const readiness =
    getNewsletterDeliveryServiceReadiness();

  if (!readiness.ready) {

    return {
      status: "blocked",
      result: null,
      blockers: readiness.blockers,
      productionActivated: false,
      publicationPerformed: false,
    };
  }

  if (!loadDraft) {

    return {
      status: "unconfigured",
      result: null,
      blockers: [
        "Trusted saved draft loader required.",
      ],
      productionActivated: false,
      publicationPerformed: false,
    };
  }

  try {

    const client = createClient(

      process.env.NEXT_PUBLIC_SUPABASE_URL!,

      process.env.SUPABASE_SERVICE_ROLE_KEY!,

      {
        auth: {
          persistSession: false,
          autoRefreshToken: false,
          detectSessionInUrl: false,
        },
      }
    );

    const store =
      createNewsletterExecutionStore(
        client
      );

    const provider =
      createNewsletterResendProvider({

        apiKey:
          process.env.RESEND_API_KEY!,

        sender:
          process.env.RESEND_FROM_EMAIL!,

        commissionerEmail:
          process.env.COMMISSIONER_EMAIL!,
      });

    const result =
      await executeNewsletterDelivery({

        authorized: true,

        executionEnabled: true,

        loadDraft,

        store,

        provider,
      });

    return {

      status: "completed",

      result,

      blockers: [],

      productionActivated: true,

      publicationPerformed: false,
    };

  } catch {

    return {

      status: "failed",

      result: null,

      blockers: [
        "Newsletter delivery service failed.",
      ],

      productionActivated: false,

      publicationPerformed: false,
    };
  }
}

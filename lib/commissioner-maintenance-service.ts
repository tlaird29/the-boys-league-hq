
import "server-only";

import {
  getHistoricalAccessPolicy,
} from "./historical-access-policy";

import {
  COMMISSIONER_REMINDER_POLICY,
} from "./commissioner-reminder-coordinator";

import {
  ANNUAL_ROLLOVER_POLICY,
} from "./annual-rollover-coordinator";

export function getCommissionerMaintenanceStatus() {
  const historical =
    getHistoricalAccessPolicy();

  const remindersConfigured =
    process.env.COMMISSIONER_REMINDERS ===
      "enabled";

  const rolloverConfigured =
    process.env.AUTOMATIC_SEASON_ROLLOVER ===
      "enabled";

  return {
    mode: "readiness-check-only",

    timezone: "America/Boise",

    routineCommissionerResponsibilities: [
      "newsletter",
      "annual-awards",
      "season-video",
    ],

    routineCommissionerResponsibilityCount: 3,

    separateScriptApprovalRequired: false,

    reminders: {
      planningImplemented: true,

      configured: remindersConfigured,

      trustedApprovalQueueConnected: false,

      verifiedDeliveryHistoryConnected: false,

      automaticDeliveryEnabled:
        COMMISSIONER_REMINDER_POLICY
          .productionDeliveryEnabled,

      maximumRemindersPerRevision: 1,

      historicalNewsletterRemindersEnabled:
        false,

      commissionerOnly: true,
    },

    rollover: {
      planningImplemented: true,

      configured: rolloverConfigured,

      historicalStorageAuthorized:
        historical.historicalRecordStorageAllowed,

      historicalPublicationAuthorized:
        historical.historicalRecordPublicationAllowed,

      trustedSeasonDiscoveryConnected: false,

      registryTransitionConnected: false,

      newSeasonConsumersConnected: false,

      automaticExecutionEnabled:
        ANNUAL_ROLLOVER_POLICY
          .productionExecutionEnabled,

      commissionerApprovalRequired: false,

      carryForwardPlayerGrades: false,

      preserveHistoricalRecords: true,
    },

    scheduledReadinessEndpointImplemented: true,

    productionExecutionEnabled: false,

    automaticApprovals: 0,

    databaseWrites: 0,

    yahooRequests: 0,

    aiRequests: 0,

    emailsSent: 0,

    historicalNewsletterJobs: 0,

    amountSpentCents: 0,
  };
}

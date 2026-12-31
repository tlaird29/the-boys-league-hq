// Display-only aggregation of existing service readiness. Does not execute jobs,
// read credentials, register approval tasks, send emails, or grant authorization.
type Readiness = { ready: boolean; blockers: readonly string[] };
type ReviewGate = Readiness & { registrationEnabled: boolean; approvalEnabled: boolean };
type Job = { path: string; schedule: string };
type WorkflowInput = {
  jobs: readonly Job[];
  newsletter: Readiness;
  newsletterPublicationEnabled: boolean;
  notifications: Readiness;
  maintenanceExecutionEnabled: boolean;
  annual: ReviewGate;
  video: ReviewGate;
  videoPlaybackConfigured: boolean;
  awardsPublicationEnabled: boolean;
  videoPublicationEnabled: boolean;
  publishedPlaybackEnabled: boolean;
  documentaryExecutionEnabled: boolean;
  documentaryBlockers: readonly string[];
  rollover: Readiness;
};
type Stage = { label: string; ready: boolean; blockers: string[] };

export function buildCommissionerWorkflowReadiness(input: WorkflowInput) {
  const scheduled = (path: string) =>
    input.jobs.filter(job => job.path === path).length === 1;
  const weeklyScheduled = scheduled("/api/cron/weekly-update");
  const maintenanceScheduled = scheduled("/api/cron/commissioner-maintenance");
  const finaleScheduled = scheduled("/api/cron/season-finale");

  function stage(label: string, conditions: Array<[boolean, string]>, extra: readonly string[] = []): Stage {
    const blockers = [...new Set([
      ...extra,
      ...conditions.filter(([ok]) => ok !== true).map(([, reason]) => reason),
    ])];
    return { label, ready: blockers.length === 0, blockers };
  }

  // A scheduled route is not evidence of a successful execution.
  // The newsletter cron includes its Wednesday time-window check; isolate
  // that temporal condition from structural readiness in the dashboard.
  const structuralNewsletterBlockers = input.newsletter.blockers.filter(
    blocker => blocker !== "wednesday-delivery-window"
  );
  const newsletterStructuralReady = input.newsletter.ready === true ||
    (input.newsletter.blockers.length === 1 &&
      input.newsletter.blockers[0] === "wednesday-delivery-window");

  const workflows = [
    {
      id: "newsletter",
      title: "Weekly newsletter",
      href: "/commissioner/newsletters",
      stages: [
        stage("Wednesday preparation and commissioner delivery", [
          [weeklyScheduled, "Weekly-update cron is not uniquely configured."],
          [newsletterStructuralReady, "Newsletter production prerequisites are not satisfied."],
        ], structuralNewsletterBlockers),
        stage("Approved publication", [
          [input.newsletterPublicationEnabled, "Verified draft publication gate is closed."],
        ]),
        stage("Thursday reminder", [
          [false, "No verified current-week Thursday newsletter reminder execution path is connected."],
        ]),
      ],
    },
    {
      id: "annual-awards",
      title: "Annual awards",
      href: "/commissioner/season-finales",
      stages: [
        stage("Register and review awards", [
          [input.annual.ready, "Annual award review is not verified."],
          [input.annual.registrationEnabled, "Annual award registration is disabled."],
          [input.annual.approvalEnabled, "Commissioner award approval is disabled."],
        ], input.annual.blockers),
        stage("Publish approved awards", [
          [finaleScheduled, "Season-finale cron is not uniquely configured."],
          [input.awardsPublicationEnabled, "Approved award publication is disabled."],
        ]),
      ],
    },
    {
      id: "season-video",
      title: "Season recap video",
      href: "/commissioner/documentaries",
      stages: [
        stage("Production and inspection", [
          [input.documentaryExecutionEnabled, "Production rendering and inspection are not activated."],
        ], input.documentaryExecutionEnabled ? [] : input.documentaryBlockers),
        stage("Final-video review", [
          [input.video.ready, "Final-video review integration is not verified."],
          [input.video.registrationEnabled, "Verified video registration is disabled."],
          [input.video.approvalEnabled, "Commissioner video approval is disabled."],
          [input.videoPlaybackConfigured, "Commissioner review playback is not configured."],
        ], input.video.blockers),
        stage("Approved publication and private playback", [
          [finaleScheduled, "Season-finale cron is not uniquely configured."],
          [input.videoPublicationEnabled, "Approved video publication is disabled."],
          [input.publishedPlaybackEnabled, "Authorized published-video playback is disabled."],
        ]),
      ],
    },
    {
      id: "maintenance",
      title: "Commissioner maintenance",
      href: "/commissioner/approvals",
      stages: [
        stage("Annual award and season-video notifications", [
          [maintenanceScheduled, "Commissioner-maintenance cron is not uniquely configured."],
          [input.notifications.ready, "Verified notification delivery is not ready."],
          [input.maintenanceExecutionEnabled, "Maintenance execution is not activated."],
        ], input.notifications.blockers),
        stage("Automatic season rollover", [
          [input.rollover.ready, "Verified rollover execution requirements are not satisfied."],
        ], input.rollover.blockers),
      ],
    },
  ];

  const stages = workflows.flatMap(workflow => workflow.stages);
  return {
    workflows,
    weeklyScheduled,
    maintenanceScheduled,
    finaleScheduled,
    newsletterWindowOpen: !input.newsletter.blockers.includes("wednesday-delivery-window"),
    newsletterThursdayReminderConnected: false,
    readyStages: stages.filter(item => item.ready).length,
    totalStages: stages.length,
    executionVerified: false,
    automaticApprovalEnabled: false,
    historicalNewsletterBackfillEnabled: false,
  };
}

export function approvalQueueState(readAllowed: boolean, loaded: boolean) {
  if (!readAllowed) return "blocked" as const;
  return loaded ? "available" as const : "unavailable" as const;
}

import {
  APPROVAL_RESPONSIBILITIES,
  COMMISSIONER_APPROVAL_POLICY,
  type ApprovalCategory,
} from "./commissioner-approval-schedule";

type ManualLink = { label: string; href: string };

type ManualWorkflow = {
  steps: readonly string[];
  verify: string;
  links: readonly ManualLink[];
};

const workflowDetails: Record<ApprovalCategory, ManualWorkflow> = {
  newsletter: {
    steps: [
      "Open the pending newsletter from Approval Center. Confirm the season and completed fantasy week.",
      "Read the entire article, check scores and GOAT/BUM results against verified league evidence, and review the Perfect Team.",
      "Edit or request a revision if needed. Recheck the revised draft before approving that exact revision.",
      "After authorized publication, confirm the edition appears in Newsletters and that delivery status is recorded. Do not submit duplicate approvals or emails.",
    ],
    verify: "The correct weekly edition and revision have a confirmed publication record. No historical newsletter backfill.",
    links: [{ label: "Newsletter Editor", href: "/commissioner/newsletters" }, { label: "Published Newsletters", href: "/newsletters" }],
  },
  "annual-awards": {
    steps: [
      "Wait for the completed season and championship results to be verified.",
      "Review the annual awards and manager superlatives against the season results, including the correct manager identities.",
      "Request corrections if necessary. Approve only the verified annual award revision; an award approval is not video approval.",
      "After authorized publication, confirm awards, manager trophy cases and championship records reflect the finalized season.",
    ],
    verify: "The correct season's approved awards are published without changing earlier seasons.",
    links: [{ label: "Season Finales", href: "/commissioner/season-finales" }, { label: "Awards", href: "/awards" }, { label: "Manager Profiles", href: "/managers" }, { label: "Rafters", href: "/rafters" }],
  },
  "season-video": {
    steps: [
      "Wait for the finished video and a verified revision-specific review task. A script or preview alone is not sufficient.",
      "Open the exact final-video review from Approval Center and watch the entire video. Check season facts, names, assets and audio.",
      "Request corrections when needed. Approve only the final video revision after its review requirements are satisfied.",
      "After authorized publication, verify the correct video is accessible in the season archive. Do not manually publish around the approval gate.",
    ],
    verify: "The final video matches its reviewed revision and has a confirmed publication record.",
    links: [{ label: "Documentary HQ", href: "/commissioner/documentaries" }, { label: "Season Archives", href: "/seasons" }],
  },
};

export const MANUAL_APPROVALS = (
  Object.keys(APPROVAL_RESPONSIBILITIES) as ApprovalCategory[]
).map(category => ({
  category,
  ...APPROVAL_RESPONSIBILITIES[category],
  ...workflowDetails[category],
}));

export const MANUAL_POLICY = {
  timezone: COMMISSIONER_APPROVAL_POLICY.timezone,
  maximumRemindersPerRevision:
    COMMISSIONER_APPROVAL_POLICY.maximumRemindersPerRevision,
  automaticApprovalEnabled:
    COMMISSIONER_APPROVAL_POLICY.automaticApprovalEnabled,
  automaticDeliveryEnabled:
    COMMISSIONER_APPROVAL_POLICY.automaticDeliveryEnabled,
  historicalNewsletterBackfill: false,
  officialTradeRulingsEnabled: false,
} as const;

export const MANUAL_SECTIONS = [
  {
    id: "before-activation",
    title: "Before activation",
    description: "The current release is not authorization to publish or send live content.",
    steps: [
      "Review the Activation Center and production configuration. A configured value is not evidence of permission.",
      "Confirm applicable Yahoo and other provider permissions, database preflight and live readiness before enabling any dependent feature.",
      "Use existing read-only verification and experimental tools where available. Do not populate authorization references with placeholders or bypass blocked switches.",
    ],
    links: [
      { label: "Activation Center", href: "/commissioner/production-audit" },
      { label: "Production Configuration", href: "/commissioner/production-configuration" },
      { label: "Yahoo Connection", href: "/commissioner/yahoo-status" },
    ],
  },
  {
    id: "weekly-operation",
    title: "Weekly operation after activation",
    description: "Routine work is limited to reviewing the newsletter when it is ready.",
    steps: [
      "Wednesday: check Approval Center for a verified task for the completed fantasy week. A scheduled check is not a guarantee that a draft exists.",
      "The weekly-update cron is scheduled for Wednesday at 16:00 UTC (9 AM Mountain Standard Time or 10 AM Mountain Daylight Time).",
      "If a verified newsletter reminder is eligible, the intended reminder is Thursday morning; annual reminders are intended 48 hours after the initial notice.",
      "If no task appears or email is missing, inspect readiness and automation before retrying. Do not create a past-week edition or send manually to bypass the gate.",
    ],
    links: [
      { label: "Approval Center", href: "/commissioner/approvals" },
      { label: "Automation & Costs", href: "/commissioner/automation" },
    ],
  },
  {
    id: "season-transition",
    title: "Postseason and new season",
    description: "Annual awards and the season recap video are separate approvals; archive and rollover checks are maintenance, not routine editorial approvals.",
    steps: [
      "Verify the final fantasy championship week, league identity, standings and historical data before postseason processing.",
      "Review the two annual tasks separately when they become available. Confirm each approved item appears only in the intended season.",
      "Before the next season, check the verified season transition, Yahoo league and scoring settings. Newsletter activation is forward-only; do not backfill prior years.",
      "BLTI grades must use current-season evidence. Do not copy previous-season grades or treat unverified league settings as confirmed.",
    ],
    links: [
      { label: "Season Finales", href: "/commissioner/season-finales" },
      { label: "Yahoo League Settings", href: "/commissioner/yahoo-settings" },
      { label: "Record Book Verification", href: "/commissioner/record-book-verification" },
    ],
  },
  {
    id: "exceptions",
    title: "When something goes wrong",
    description: "Investigate exceptions instead of performing routine manual imports, refreshes or approvals.",
    steps: [
      "Missing draft or approval: check Activation Center, the verified season/week and the approval queue. Do not approve a stale or superseded revision.",
      "Email issue: check Automation & Costs and notification status. A test email is optional and does not prove permitted live delivery.",
      "Trade question: use BLTI experimental results as reference only; official rulings stay blocked until the independent-source, injury, scoring and league requirements pass. Missing grades are not zero grades.",
      "Historical discrepancy: use Record Book Verification; do not overwrite a published season or expose credentials in screenshots.",
    ],
    links: [
      { label: "Troubleshooting", href: "/commissioner/system" },
      { label: "Trade Hub", href: "/trade-hub" },
      { label: "Record Book Verification", href: "/commissioner/record-book-verification" },
    ],
  },
] as const;


export type SupportLink = {
  label: string;
  href: string;
};

export type ActivationGuide = {
  title: string;
  owner: string;
  action: string;
  verification: string;
  links: readonly SupportLink[];
};

export const ACTIVATION_GUIDES:
  Record<string, ActivationGuide> = {

  authorization: {
    title: "Yahoo & Data Authorization",
    owner: "Commissioner + development",
    action:
      "Confirm the approved Yahoo application scope, league identity and permitted data usage.",
    verification:
      "Verify the connected account, approved permissions and authorized historical access.",
    links: [
      {
        label: "Yahoo Connection",
        href: "/commissioner/yahoo-status",
      },
      {
        label: "League Discovery",
        href: "/commissioner/yahoo-leagues",
      },
    ],
  },

  historical: {
    title: "Historical Records",
    owner: "Development",
    action:
      "Complete authorized imports, reconcile historical seasons and connect the verified archive to public records.",
    verification:
      "Compare season coverage, scoring, championships and manager identities against Yahoo.",
    links: [
      {
        label: "Manager Identity Review",
        href: "/commissioner/manager-identities",
      },
      {
        label: "League Settings",
        href: "/commissioner/yahoo-settings",
      },
      {
        label: "Career Statistics",
        href: "/commissioner/career-statistics",
      },
    ],
  },

  newsletter: {
    title: "Newsletter & Email Automation",
    owner: "Development + commissioner testing",
    action:
      "Connect verified weekly data, draft generation, email delivery and authenticated approval.",
    verification:
      "Confirm a complete test edition is delivered, approved and published without duplicate emails.",
    links: [
      {
        label: "Newsletter Editor",
        href: "/commissioner/newsletters",
      },
      {
        label: "Email Connection Test",
        href: "/commissioner/test-email",
      },
      {
        label: "Automation & Costs",
        href: "/commissioner/automation",
      },
    ],
  },

  trade: {
    title: "Trade Hub",
    owner: "Development",
    action:
      "Verify authorized valuation sources, complete player coverage, persistent storage and automatic refresh.",
    verification:
      "Compare live player valuations and test the 25-point trade threshold with verified rosters.",
    links: [
      {
        label: "Trade Hub",
        href: "/trade-hub",
      },
      {
        label: "Trade Readiness Report",
        href: "/api/trade-hub/blti/readiness",
      },
    ],
  },

  documentaries: {
    title: "Season Awards & Recap Video",
    owner: "Development + commissioner approval",
    action:
      "Connect verified completed-season evidence, awards approval, media generation and archive publication.",
    verification:
      "Confirm the correct season awards and a playable, approved video are published to the season archive.",
    links: [
      {
        label: "Season Finale Queue",
        href: "/commissioner/season-finales",
      },
      {
        label: "Documentary HQ",
        href: "/commissioner/documentaries",
      },
      {
        label: "Approval Center",
        href: "/commissioner/approvals",
      },
    ],
  },

  infrastructure: {
    title: "Hosting, Security & Final Testing",
    owner: "Development",
    action:
      "Verify production authentication, database permissions, scheduled execution, recovery and spending safeguards.",
    verification:
      "Complete authenticated production testing and review actual execution logs before release.",
    links: [
      {
        label: "Automation & Costs",
        href: "/commissioner/automation",
      },
      {
        label: "GitHub Checks",
        href: "https://github.com/tlaird29/the-boys-league-hq/actions",
      },
      {
        label: "Vercel Deployments",
        href: "https://vercel.com/the-boys-01d0/the-boys-league-hq/deployments",
      },
    ],
  },
};

export type TroubleshootingIssue = {
  id: string;
  title: string;
  category: string;
  possibleCauses: readonly string[];
  steps: readonly string[];
  verification: string;
  escalation: string;
  links: readonly SupportLink[];
};

export const TROUBLESHOOTING_ISSUES:
  readonly TroubleshootingIssue[] = [

  {
    id: "yahoo",
    title: "Yahoo is disconnected or not retrieving data",
    category: "authorization",
    possibleCauses: [
      "Expired or revoked Yahoo authorization.",
      "Incorrect application scope or league identity.",
      "Provider request failure or access restriction.",
    ],
    steps: [
      "Open Yahoo Connection and review the reported status.",
      "If authorization has expired, use the existing Yahoo reconnection workflow.",
      "Confirm the expected league and season appear in League Discovery.",
      "If a 403 error persists, review approved application permissions before retrying.",
    ],
    verification:
      "The correct league is accessible through the authorized connection.",
    escalation:
      "Persistent authorization errors require application scope or integration review.",
    links: [
      {
        label: "Yahoo Connection",
        href: "/commissioner/yahoo-status",
      },
      {
        label: "League Discovery",
        href: "/commissioner/yahoo-leagues",
      },
    ],
  },

  {
    id: "records",
    title: "Records, trophies or historical statistics are missing",
    category: "historical",
    possibleCauses: [
      "Historical publication has not been activated.",
      "Incomplete season coverage.",
      "Unresolved manager identity or scoring discrepancies.",
    ],
    steps: [
      "Check the Historical Records activation requirements.",
      "Review the affected season and manager identity.",
      "Compare the disputed statistic with the original Yahoo result.",
      "Record the season, week and manager involved before requesting a correction.",
    ],
    verification:
      "Verified historical totals agree with the original league results.",
    escalation:
      "Do not manually overwrite career statistics to correct an unverified import.",
    links: [
      {
        label: "Historical Activation",
        href: "/commissioner/production-audit#historical",
      },
      {
        label: "Manager Identity Review",
        href: "/commissioner/manager-identities",
      },
      {
        label: "Career Statistics",
        href: "/commissioner/career-statistics",
      },
    ],
  },

  {
    id: "newsletter",
    title: "The weekly newsletter is missing or incorrect",
    category: "newsletter",
    possibleCauses: [
      "Weekly generation is not activated.",
      "The scheduled job failed or source data is incomplete.",
      "A draft is awaiting review or publication.",
    ],
    steps: [
      "Open the Newsletter Editor and select the correct season and week.",
      "Review the Approval Center for pending work.",
      "Check the weekly scheduled job in Vercel if no draft exists.",
      "Correct editorial issues in the draft before approving.",
    ],
    verification:
      "The correct weekly edition is available and its approved revision is published.",
    escalation:
      "Missing source data or failed generation requires integration review.",
    links: [
      {
        label: "Newsletter Editor",
        href: "/commissioner/newsletters",
      },
      {
        label: "Approval Center",
        href: "/commissioner/approvals",
      },
      {
        label: "Automation & Costs",
        href: "/commissioner/automation",
      },
    ],
  },

  {
    id: "email",
    title: "I did not receive an approval email",
    category: "newsletter",
    possibleCauses: [
      "Notification automation is disabled.",
      "No verified approval item is ready.",
      "Sender configuration or email delivery failed.",
      "The message was filtered into spam.",
    ],
    steps: [
      "Check whether an approval is pending in the Approval Center.",
      "Review email activation status under Automation & Costs.",
      "Check spam and the Resend delivery dashboard.",
      "If needed, send one controlled test email using the existing test workspace.",
    ],
    verification:
      "A test or approval email reaches the intended commissioner address.",
    escalation:
      "Do not repeatedly trigger production delivery when an earlier send is uncertain.",
    links: [
      {
        label: "Approval Center",
        href: "/commissioner/approvals",
      },
      {
        label: "Email Connection Test",
        href: "/commissioner/test-email",
      },
      {
        label: "Resend",
        href: "https://resend.com",
      },
    ],
  },

  {
    id: "trade",
    title: "Trade Hub player values are unavailable or outdated",
    category: "trade",
    possibleCauses: [
      "Live valuation sources are not activated.",
      "The latest valuation snapshot is missing or stale.",
      "Player identity, projection or roster verification failed.",
    ],
    steps: [
      "Open the Trade Hub and review its availability notice.",
      "Inspect the Trade Readiness Report.",
      "Check the latest scheduled refresh in Vercel.",
      "Do not substitute fictional values for missing live valuations.",
    ],
    verification:
      "The Trade Hub displays a current, verified player snapshot for the correct season.",
    escalation:
      "Unavailable or stale values require source, storage or refresh integration review.",
    links: [
      {
        label: "Trade Hub",
        href: "/trade-hub",
      },
      {
        label: "Trade Readiness Report",
        href: "/api/trade-hub/blti/readiness",
      },
      {
        label: "Automation & Costs",
        href: "/commissioner/automation",
      },
    ],
  },

  {
    id: "awards",
    title: "Annual awards are missing or awaiting approval",
    category: "documentaries",
    possibleCauses: [
      "Championship results have not been finalized.",
      "Completed-season evidence is incomplete.",
      "Awards approval or publication is not activated.",
    ],
    steps: [
      "Open the Season Finale Queue.",
      "Confirm the correct season and championship result.",
      "Check the Approval Center for an available awards review.",
      "Review awards and superlatives before approving the verified revision.",
    ],
    verification:
      "Approved annual awards appear in the appropriate historical collections.",
    escalation:
      "Incomplete championship evidence must be resolved before final approval.",
    links: [
      {
        label: "Season Finale Queue",
        href: "/commissioner/season-finales",
      },
      {
        label: "Approval Center",
        href: "/commissioner/approvals",
      },
    ],
  },

  {
    id: "video",
    title: "The season recap video is missing or will not play",
    category: "documentaries",
    possibleCauses: [
      "Media production has not been activated.",
      "Rendering, inspection or storage is incomplete.",
      "The finished video has not been approved.",
    ],
    steps: [
      "Review the season in Documentary HQ.",
      "Confirm whether a finished video exists rather than only a script or preview.",
      "Review the production readiness requirements.",
      "Approve only the verified finished video when available.",
    ],
    verification:
      "The approved video plays correctly from the appropriate season archive.",
    escalation:
      "Rendering, audio, storage and playback failures require production review.",
    links: [
      {
        label: "Documentary HQ",
        href: "/commissioner/documentaries",
      },
      {
        label: "Documentary Readiness",
        href: "/api/documentaries/readiness",
      },
      {
        label: "Season Archives",
        href: "/seasons",
      },
    ],
  },

  {
    id: "deployment",
    title: "The website is broken or a deployment failed",
    category: "infrastructure",
    possibleCauses: [
      "A failed build or automated check.",
      "A production environment configuration problem.",
      "A runtime, authentication or database error.",
    ],
    steps: [
      "Open GitHub Actions and locate the latest commit.",
      "Identify any failed checks and inspect their logs.",
      "Open Vercel Deployments and review the latest deployment.",
      "Record the failing commit, affected page and error message.",
    ],
    verification:
      "The corrected deployment passes checks and the affected page works.",
    escalation:
      "Use the actual error logs to diagnose the issue. Never share secret values or OAuth tokens.",
    links: [
      {
        label: "GitHub Actions",
        href: "https://github.com/tlaird29/the-boys-league-hq/actions",
      },
      {
        label: "Vercel Deployments",
        href: "https://vercel.com/the-boys-01d0/the-boys-league-hq/deployments",
      },
    ],
  },

  {
    id: "rollover",
    title: "The website is showing the wrong fantasy season",
    category: "historical",
    possibleCauses: [
      "The next Yahoo league has not been discovered.",
      "The previous season archive is incomplete.",
      "Automatic rollover integration is not activated.",
    ],
    steps: [
      "Verify the renewed league in Yahoo League Discovery.",
      "Review the previous season's archive and championship status.",
      "Check historical activation requirements.",
      "Do not reset lifetime statistics or delete previous seasons.",
    ],
    verification:
      "The correct current season is active and previous seasons remain archived.",
    escalation:
      "Unverified league continuity or registry errors require integration review.",
    links: [
      {
        label: "League Discovery",
        href: "/commissioner/yahoo-leagues",
      },
      {
        label: "Historical Activation",
        href: "/commissioner/production-audit#historical",
      },
    ],
  },

];

export function findTroubleshootingIssues(
  query: string
) {
  const terms = query
    .trim()
    .toLowerCase()
    .split(/\s+/)
    .filter(Boolean);

  return TROUBLESHOOTING_ISSUES.filter(
    issue => {
      const searchable = [
        issue.title,
        issue.category,
        ...issue.possibleCauses,
        ...issue.steps,
        issue.verification,
        issue.escalation,
      ].join(" ").toLowerCase();

      return terms.every(
        term => searchable.includes(term)
      );
    }
  );
}

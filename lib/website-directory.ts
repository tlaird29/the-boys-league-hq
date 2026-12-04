export type WebsiteLink = {
  label: string;
  href: string;
  description: string;
};

export type WebsiteSection = {
  title: string;
  description: string;
  links: readonly WebsiteLink[];
};

export const WEBSITE_NAVIGATION:
  readonly WebsiteLink[] = [
    {
      label: "Dashboard",
      href: "/",
      description: "The Boys weekly newspaper.",
    },
    {
      label: "Record Book",
      href: "/records",
      description: "All-time league records.",
    },
    {
      label: "Rafters",
      href: "/rafters",
      description: "League championship history.",
    },
    {
      label: "Season Awards",
      href: "/awards",
      description: "Annual awards and superlatives.",
    },
    {
      label: "Rivalries",
      href: "/rivalries",
      description: "Historical head-to-head records.",
    },
    {
      label: "Managers",
      href: "/managers",
      description: "League manager profiles.",
    },
    {
      label: "Season Archives",
      href: "/seasons",
      description: "Historical season collections.",
    },
    {
      label: "Newsletters",
      href: "/newsletters",
      description: "Archived weekly newspapers.",
    },
    {
      label: "Trade Hub",
      href: "/trade-hub",
      description: "League trade evaluation.",
    },
    {
      label: "Commissioner",
      href: "/commissioner",
      description: "Commissioner management tools.",
    },
  ];

export const COMMISSIONER_SECTIONS:
  readonly WebsiteSection[] = [
    {
      title: "SYSTEM MANAGEMENT",
      description:
        "Monitor infrastructure, production restrictions and integration readiness.",
      links: [
        {
          label: "Production Readiness Audit",
          href: "/commissioner/production-audit",
          description:
            "Review the complete launch checklist and outstanding activation requirements.",
        },
        {
          label: "System Control Center",
          href: "/commissioner/system",
          description:
            "Review documentary, Trade Hub and historical integration readiness.",
        },
        {
          label: "AI Cost Monitoring",
          href: "/commissioner/ai-costs",
          description:
            "Review available AI usage and cost information.",
        },
      ],
    },
    {
      title: "WEEKLY NEWSPAPER",
      description:
        "Manage weekly league coverage and editorial decisions.",
      links: [
        {
          label: "Newsletter Editor",
          href: "/commissioner/newsletters",
          description:
            "Edit, regenerate, review and approve weekly newsletters.",
        },
        {
          label: "Article Writer",
          href: "/commissioner/article-writer",
          description:
            "Develop original league journalism and matchup coverage.",
        },
        {
          label: "Matchup Analysis Lab",
          href: "/commissioner/analysis-lab",
          description:
            "Explore player impacts, awards and matchup analysis.",
        },
      ],
    },
    {
      title: "ORIGINAL PRODUCTIONS",
      description:
        "Manage season documentaries and championship coverage.",
      links: [
        {
          label: "Documentary HQ",
          href: "/commissioner/documentaries",
          description:
            "Review fictional scripts, revisions, narration, graphics and video previews.",
        },
        {
          label: "Season Finale Queue",
          href: "/commissioner/season-finales",
          description:
            "Review postseason processing and finale drafts.",
        },
        {
          label: "Season Analysis",
          href: "/commissioner/season-analysis",
          description:
            "Explore league scoring and historical analysis.",
        },
      ],
    },
    {
      title: "YAHOO INTEGRATION",
      description:
        "Manage the authorized fantasy league connection and private commissioner verification tools.",
      links: [
        {
          label: "Yahoo Connection Status",
          href: "/commissioner/yahoo-status",
          description:
            "Review the existing Yahoo connection.",
        },
        {
          label: "Yahoo League Discovery",
          href: "/commissioner/yahoo-leagues",
          description:
            "Review available league discovery tools.",
        },
        {
          label: "Yahoo Matchups",
          href: "/commissioner/yahoo-matchups",
          description:
            "Access existing matchup inspection tools.",
        },
        {
          label: "Yahoo League Settings",
          href: "/commissioner/yahoo-settings",
          description:
            "Inspect authorized league settings, scoring definitions and playoff configuration.",
        },
        {
          label: "Yahoo Live Statistics",
          href: "/commissioner/yahoo-statistics",
          description:
            "Review temporary commissioner-only statistical previews within existing request limits.",
        },
        {
          label: "Playoff Source Verification",
          href: "/commissioner/yahoo-playoffs",
          description:
            "Inspect a single authorized postseason week without historical storage.",
        },
        {
          label: "Championship Progression",
          href: "/commissioner/championship-progression",
          description:
            "Test fictional championship advancement, placement games and verification safeguards.",
        },
        {
          label: "Manager Identity Review",
          href: "/commissioner/manager-identities",
          description:
            "Review simulated historical ownership, ambiguous identities, former managers and career aggregation readiness.",
        },
        {
          label: "Historical Season Analysis",
          href: "/commissioner/season-analysis",
          description:
            "Review the existing season analysis workspace and its production restrictions.",
        },
        {
          label: "Connect Yahoo Fantasy",
          href: "/api/yahoo/connect",
          description:
            "Begin the existing Yahoo authorization workflow.",
        },
      ],
    },
    {
      title: "TRADE INTELLIGENCE",
      description:
        "Review the trade evaluation system and experimental sandbox.",
      links: [
        {
          label: "Trade Hub",
          href: "/trade-hub",
          description:
            "Open the league trade evaluation workspace.",
        },
        {
          label: "Trade Sandbox",
          href: "/trade-hub/sandbox",
          description:
            "Test fictional trade packages without official rulings.",
        },
      ],
    },
    {
      title: "COMMUNICATIONS",
      description:
        "Manage commissioner email delivery.",
      links: [
        {
          label: "Email Delivery Test",
          href: "/commissioner/test-email",
          description:
            "Test the existing commissioner email connection.",
        },
      ],
    },
    {
      title: "LEAGUE HISTORY",
      description:
        "Access the public historical collections.",
      links: [
        {
          label: "Record Book",
          href: "/records",
          description:
            "Historical league and player records.",
        },
        {
          label: "Championship Rafters",
          href: "/rafters",
          description:
            "Championship banners and history.",
        },
        {
          label: "Season Awards",
          href: "/awards",
          description:
            "Annual awards and historical honors.",
        },
        {
          label: "Season Archives",
          href: "/seasons",
          description:
            "Annual league history and documentary collections.",
        },
        {
          label: "Newsletter Archive",
          href: "/newsletters",
          description:
            "Previously published weekly newspapers.",
        },
        {
          label: "Manager Profiles",
          href: "/managers",
          description:
            "League manager history.",
        },
        {
          label: "Rivalries",
          href: "/rivalries",
          description:
            "Head-to-head historical comparisons.",
        },
      ],
    },
  ];

export function getActiveWebsitePath(
  pathname: string
): string | null {
  if (pathname === "/") {
    return "/";
  }

  if (
    pathname === "/newspaper" ||
    pathname.startsWith("/newspaper/")
  ) {
    return "/newsletters";
  }

  const matches = WEBSITE_NAVIGATION
    .filter(link =>
      link.href !== "/" &&
      (
        pathname === link.href ||
        pathname.startsWith(`${link.href}/`)
      )
    )
    .sort(
      (a, b) =>
        b.href.length - a.href.length
    );

  return matches[0]?.href ?? null;
}

export const WEBSITE_INTEGRATION_POLICY = {
  version: "1.3.0",
  commissionerAuthenticationRequired: true,
  liveActivationEnabled: false,
  automaticPublicationEnabled: false,
  automaticSpendingEnabled: false,
  preserveExistingHomepage: true,
  preserveExistingProductionTools: true,
} as const;
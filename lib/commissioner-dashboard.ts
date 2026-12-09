
import {
  COMMISSIONER_SECTIONS,
  type WebsiteLink,
  type WebsiteSection,
} from "./website-directory";

export const COMMISSIONER_RESPONSIBILITIES = [
  {
    number: "01",
    title: "Weekly Newsletter",
    href: "/commissioner/newsletters",
    schedule: "Every Wednesday",
    description:
      "Review, edit and approve the weekly newspaper.",
    action: "Review Newsletter",
  },
  {
    number: "02",
    title: "Annual Awards",
    href: "/commissioner/season-finales",
    schedule: "After championship finalization",
    description:
      "Review annual awards and manager superlatives.",
    action: "Review Awards",
  },
  {
    number: "03",
    title: "Season Recap Video",
    href: "/commissioner/documentaries",
    schedule: "When the finished video is ready",
    description:
      "Review and approve the finished season documentary.",
    action: "Review Video",
  },
] as const;

export const COMMISSIONER_MANAGEMENT = [
  {
    title: "Activation Center",
    href: "/commissioner/production-audit",
    description:
      "See what remains before live operation.",
    action: "View Activation Checklist",
  },
  {
    title: "Troubleshooting",
    href: "/commissioner/system",
    description:
      "Investigate system and integration problems.",
    action: "Diagnose Problems",
  },
  {
    title: "Yahoo Connection",
    href: "/commissioner/yahoo-status",
    description:
      "Check league access and authorization.",
    action: "Check Connection",
  },
  {
    title: "Automation & Costs",
    href: "/commissioner/automation",
    description:
      "Review scheduled jobs, email and AI costs.",
    action: "Manage Automation",
  },
] as const;

export const COMMISSIONER_SYSTEM_OVERVIEW = [
  {
    title: "Yahoo Connection",
    href: "/commissioner/yahoo-status",
    description: "Account and league access",
  },
  {
    title: "Historical Data",
    href: "/commissioner/production-audit",
    description: "Import and publication readiness",
  },
  {
    title: "Newsletter Automation",
    href: "/commissioner/newsletters",
    description: "Drafts and approval workflow",
  },
  {
    title: "Trade Hub",
    href: "/trade-hub",
    description: "Player valuation availability",
  },
  {
    title: "Season Archives",
    href: "/commissioner/season-finales",
    description: "Postseason processing",
  },
  {
    title: "Email Notifications",
    href: "/commissioner/test-email",
    description: "Commissioner email connection",
  },
] as const;

const PRIMARY_PATHS = new Set<string>([
  "/commissioner/approvals",
  ...COMMISSIONER_RESPONSIBILITIES.map(
    item => item.href
  ),
  ...COMMISSIONER_MANAGEMENT.map(
    item => item.href
  ),
]);

const AUTOMATION_PATHS = new Set<string>([
  "/commissioner/ai-costs",
  "/commissioner/test-email",
]);

const CAREER_STATISTICS: WebsiteLink = {
  label: "Career Statistics",
  href: "/commissioner/career-statistics",
  description:
    "Inspect lifetime records and historical aggregation.",
};

export function getAdvancedCommissionerSections():
  WebsiteSection[] {

  const seen = new Set<string>([
    ...PRIMARY_PATHS,
    ...AUTOMATION_PATHS,
  ]);

  const sections: WebsiteSection[] = [];

  for (const section of COMMISSIONER_SECTIONS) {
    if (section.title === "LEAGUE HISTORY") {
      continue;
    }

    const candidates = [
      ...section.links,
    ];

    if (
      section.title === "YAHOO INTEGRATION"
    ) {
      candidates.push(CAREER_STATISTICS);
    }

    const links = candidates.filter(link => {
      if (
        seen.has(link.href) ||
        link.href === "/trade-hub"
      ) {
        return false;
      }

      seen.add(link.href);

      return true;
    });

    if (links.length > 0) {
      sections.push({
        title: section.title,
        description: section.description,
        links,
      });
    }
  }

  return sections;
}

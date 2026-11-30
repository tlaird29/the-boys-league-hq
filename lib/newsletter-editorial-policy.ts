
export const NEWSLETTER_EDITORIAL_POLICY = {
  publicationName:
    "THE BOYS LEAGUE HQ",

  editionName:
    "WEEKLY EDITION",

  minimumWords: 1000,

  maximumWords: 1400,

  expectedMatchups: 5,

  expectedManagers: 10,

  closing:
    "ICE TF UP! 🏈",

  format:
    "One continuous newspaper article",

  headlineCount: 1,

  matchupSubheadings: false,

  separateAwardsHeadings: false,

  separateClosingHeading: false,

  goatDefinition:
    "Highest-scoring fantasy team of the week",

  bumDefinition:
    "Lowest-scoring fantasy team of the week",

  playerImpactDefinition:
    "Verified player contributions that materially " +
    "affected the outcome of an official matchup",

  commissionerApprovalRequired: true,

  instructions: [
    "Write an energetic sports-radio-style article " +
      "with original trash talk and real statistical analysis.",

    "Use one original headline followed by " +
      "a continuous flowing article.",

    "Cover all five verified matchups.",

    "Mention the relevant managers, fantasy teams, " +
      "players and verified final scores.",

    "Do not create separate matchup headlines.",

    "Blend GOAT and BUM into the article naturally.",

    "The weekly GOAT is the highest-scoring team.",

    "The weekly BUM is the lowest-scoring team.",

    "Acknowledge tied awards rather than inventing " +
      "an unsupported tiebreaker.",

    "Distinguish team awards from impactful " +
      "individual player performances.",

    "Discuss Sunday night and Monday night " +
      "clutch performances only when game timing " +
      "and matchup impact are verified.",

    "Do not invent scoring swings, injuries, " +
      "bench decisions, projections or transactions.",

    "Use league relationships selectively " +
      "for friendly personalized trash talk.",

    "Avoid repeating previous headlines, " +
      "opening lines and punchlines.",

    "Use fresh transitions between matchups.",

    "Do not invent quotations or manager reactions.",

    "Do not present fictional test data as " +
      "actual league results.",

    "Keep Perfect Team as a separate statistical " +
      "feature outside the continuous article.",

    "Close the article exactly with ICE TF UP! 🏈",
  ],
} as const;

export type NewsletterEditorialInput = {
  headline: string;

  article: string;

  coveredMatchupIds:
    readonly string[];

  expectedMatchupIds:
    readonly string[];

  previousHeadlines?:
    readonly string[];
};

function normalize(value: string) {
  return value
    .normalize("NFKC")
    .toLowerCase()
    .replace(/\s+/g, " ")
    .trim();
}

export function validateNewsletterEditorial(
  input: NewsletterEditorialInput
) {
  const issues: string[] = [];

  const headline =
    input.headline.trim();

  const article =
    input.article.trim();

  const words =
    article
      .split(/\s+/)
      .filter(
        word =>
          /[\p{L}\p{N}]/u.test(word)
      ).length;

  if (!headline) {
    issues.push(
      "An original headline is required."
    );
  }

  if (
    headline.includes("\n")
  ) {
    issues.push(
      "Only one headline is allowed."
    );
  }

  if (
    words <
      NEWSLETTER_EDITORIAL_POLICY.minimumWords ||
    words >
      NEWSLETTER_EDITORIAL_POLICY.maximumWords
  ) {
    issues.push(
      `Article contains ${words} words. ` +
      "Expected 1000–1400."
    );
  }

  if (
    !article.endsWith(
      NEWSLETTER_EDITORIAL_POLICY.closing
    )
  ) {
    issues.push(
      "Required closing phrase is missing."
    );
  }

  const expected =
    new Set(
      input.expectedMatchupIds
    );

  const covered =
    new Set(
      input.coveredMatchupIds
    );

  if (
    expected.size !==
      NEWSLETTER_EDITORIAL_POLICY.expectedMatchups ||
    input.expectedMatchupIds.length !==
      expected.size
  ) {
    issues.push(
      "Exactly five unique official " +
      "matchups are required."
    );
  }

  if (
    input.coveredMatchupIds.length !==
      covered.size
  ) {
    issues.push(
      "Duplicate matchup references detected."
    );
  }

  for (const id of expected) {
    if (!covered.has(id)) {
      issues.push(
        `Missing matchup reference: ${id}`
      );
    }
  }

  for (const id of covered) {
    if (!expected.has(id)) {
      issues.push(
        `Unexpected matchup reference: ${id}`
      );
    }
  }

  if (
    input.previousHeadlines?.some(
      previous =>
        normalize(previous) ===
        normalize(headline)
    )
  ) {
    issues.push(
      "Headline repeats a previous edition."
    );
  }

  if (
    /^\s{0,3}#{1,6}\s+/m.test(article)
  ) {
    issues.push(
      "Article contains additional Markdown headings."
    );
  }

  if (
    /^\s*(?:MATCHUP\s*\d+|GOAT OF THE WEEK|BUM OF THE WEEK|CLOSING)\s*:?\s*$/im
      .test(article)
  ) {
    issues.push(
      "Article contains separate section headings."
    );
  }

  return {
    valid: issues.length === 0,

    issues,

    wordCount: words,

    matchupsCovered:
      covered.size,

    factualReviewRequired: true,

    commissionerApprovalRequired: true,

    readyForPublication: false,
  };
}

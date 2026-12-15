
import {
  ARTICLE_SECTION_IDS,
  type ArticleSection,
} from "./newsletter-article-generation";

export type NewsletterEditorVersion = {
  at: string;
  reason: string;
  sections: ArticleSection[];
};

export function defaultNewsletterSections(
  week: number
): ArticleSection[] {
  return ARTICLE_SECTION_IDS.map(
    (id, index) => ({
      id,
      title:
        index === 0
          ? `WEEK ${week} — THE BOYS LEAGUE HQ`
          : "",
      body: "",
    })
  );
}

export function validEditorSections(
  value: unknown
): value is ArticleSection[] {
  if (
    !Array.isArray(value) ||
    value.length !== ARTICLE_SECTION_IDS.length
  ) {
    return false;
  }

  return value.every(
    (section, index) =>
      section !== null &&
      typeof section === "object" &&
      section.id === ARTICLE_SECTION_IDS[index] &&
      typeof section.title === "string" &&
      section.title.length <= 120 &&
      typeof section.body === "string" &&
      section.body.length <= 12000
  );
}

export function validEditorHistory(
  value: unknown
): value is NewsletterEditorVersion[] {
  return (
    Array.isArray(value) &&
    value.every(
      version =>
        version !== null &&
        typeof version === "object" &&
        typeof version.at === "string" &&
        Number.isFinite(
          Date.parse(version.at)
        ) &&
        typeof version.reason === "string" &&
        validEditorSections(
          version.sections
        )
    )
  );
}

export function sameEditorSections(
  first: ArticleSection[],
  second: ArticleSection[]
): boolean {
  return (
    first.length === second.length &&
    first.every(
      (section, index) =>
        section.id === second[index].id &&
        section.title === second[index].title &&
        section.body === second[index].body
    )
  );
}

export function readEditorSelection(
  params: URLSearchParams
) {
  const yearText = params.get("year");
  const weekText = params.get("week");

  if (
    !yearText ||
    !weekText ||
    !/^\d{4}$/.test(yearText) ||
    !/^\d{1,2}$/.test(weekText)
  ) {
    return null;
  }

  const year = Number(yearText);
  const week = Number(weekText);

  if (
    year < 2020 ||
    year > new Date().getFullYear() ||
    week < 1 ||
    week > 20
  ) {
    return null;
  }

  return { year, week };
}

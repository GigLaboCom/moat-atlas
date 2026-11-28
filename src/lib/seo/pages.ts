/**
 * The page index — one walker, read by everything that has to enumerate the
 * site: `/sitemap.xml`, `/llms.txt`, the `.md` twins and the JSON-LD graph.
 *
 * There is deliberately no second list anywhere. A page hand-written into
 * llms.txt or into the sitemap is a future dead link; a twin generated for a
 * path the sitemap hides is a public URL nobody meant to publish. Both classes
 * of bug disappear if every consumer walks the same index.
 *
 * Titles and descriptions come from the same dictionary keys the pages
 * themselves render, so a twin can never disagree with its HTML page.
 */
import { MOATS, MOAT_COUNT, byNumber, type Moat } from "../../data/moats";
import { STRATEGIES, type Strategy } from "../../data/strategies";
import { pageOf } from "../../data/strategy-pages";
import { defaultLocale, locales, type Locale } from "../../i18n/config";
import { getLocalizedPath, getTranslations } from "../../i18n/index";
import { getMoatStrings, isDraft } from "../../i18n/translations/moats/index";
import { aboutPage } from "../../i18n/translations/pages/about";
import { cookiesPage } from "../../i18n/translations/pages/cookies";
import { creditsPage } from "../../i18n/translations/pages/credits";
import { strategyPage } from "../../i18n/translations/pages/strategy";
import { homeDescription } from "../home";
import { DESCRIPTION_MAX, descriptionOf } from "../strategy-pages";
import { nameOf } from "../strategies";
import { siteUrl } from "../url";

/** The sections llms.txt groups pages under; also the breadcrumb trail. */
export type AreaKey = "atlas" | "catalogue" | "calculator" | "strategies" | "about";

export type PageKind =
  | "atlas"
  | "catalogue"
  | "sheet"
  | "calculator"
  | "strategies"
  | "strategy"
  | "about"
  | "cookies"
  | "credits";

export interface PageEntry {
  kind: PageKind;
  area: AreaKey;
  /** Locale-neutral, directory-style: "/", "/moats/", "/moats/7/". */
  base: string;
  /** The path this locale is actually served at — "/ru/moats/7/". */
  path: string;
  /** Absolute URL of the HTML page. */
  url: string;
  locale: Locale;
  title: string;
  description: string;
  /** Sheets only: the moat number, its matrix row, and whether prose is missing. */
  n?: number;
  moat?: Moat;
  draft?: boolean;
  /** Strategy pages only: the row of sheet III the page explains. */
  strategy?: Strategy;
  /** Sitemap hint. Nothing else reads it. */
  priority: number;
}

/**
 * Paths that exist but are never advertised. The reason is part of the record:
 * an unexplained gap makes an agent hunt for a URL that was withheld on purpose.
 */
export const NOT_LISTED: { path: string; why: string }[] = [
  { path: "/404", why: "error page, no content of its own" },
];

/**
 * The page title without the " — Moat Atlas" suffix: the twin's single `# `
 * heading and the label in llms.txt. The home page has no suffix to drop.
 */
export function shortTitle(page: PageEntry): string {
  const t = getTranslations(page.locale);
  // Strategy and sheet titles are a sentence around the name, not name + suffix.
  if (page.strategy) return nameOf(page.strategy, page.locale);
  if (page.kind === "sheet" && page.n) return getMoatStrings(page.locale, page.n).name;
  return page.title.replace(new RegExp(`\\s*[—-]\\s*${t.atlas.title}$`), "");
}

/** The sheet title, shared by `/moats/[n].astro` and its twin so they cannot drift. */
export function sheetMeta(locale: Locale, n: number) {
  const t = getTranslations(locale);
  const s = getMoatStrings(locale, n);
  const m = t.sheet.meta;
  const template = /(^|\s)(moat|ров)(\s|$)/i.test(s.name) ? m.titleNamed : m.title;
  return {
    title: `${template.replace("{name}", s.name)} — ${t.atlas.title}`,
    description: s.essence ? sheetDescription(s.essence, m.tail) : t.catalogue.meta.description,
  };
}

/**
 * The essence's first sentence, clipped to a snippet's length; a short one gets
 * the tail that says what else the sheet carries. The full essence runs 300–400
 * characters and would be cut mid-word by the search engine.
 */
function sheetDescription(essence: string, tail: string): string {
  const text = essence.replace(/\s+/g, " ").trim();
  let first = text.match(/^.*?[.!?…](?=\s|$)/)?.[0] ?? text;
  if (first.length > DESCRIPTION_MAX) {
    const cut = first.slice(0, DESCRIPTION_MAX - 1);
    first = `${cut.slice(0, cut.lastIndexOf(" ")).replace(/[,;:—–-]$/, "")}…`;
  }
  return first.length + tail.length <= DESCRIPTION_MAX ? first + tail : first;
}

/**
 * The strategy page's title and description, shared by `/strategies/[slug].astro`
 * and its twin. The description is the first sentence of the page's own summary
 * — never the gist, which would give eighty pages near-identical snippets.
 */
export function strategyMeta(locale: Locale, s: Strategy) {
  return {
    title: strategyPage[locale].meta.title.replace("{name}", nameOf(s, locale)),
    description: descriptionOf(pageOf(s.slug), locale),
  };
}

/** Every published page of the site, in reading order, for one locale. */
export function pagesFor(locale: Locale): PageEntry[] {
  const t = getTranslations(locale);
  const entry = (
    kind: PageKind,
    area: AreaKey,
    base: string,
    title: string,
    description: string,
    priority: number,
    rest: Partial<PageEntry> = {},
  ): PageEntry => {
    const path = getLocalizedPath(base, locale);
    return {
      kind,
      area,
      base,
      path,
      url: siteUrl(path),
      locale,
      title,
      description,
      priority,
      ...rest,
    };
  };

  return [
    // The home page's description is the hero's own line, counts filled from
    // the data — the same sentence the page, its twin and its graph carry.
    entry("atlas", "atlas", "/", t.meta.title, homeDescription(locale), 1.0),
    entry(
      "catalogue",
      "catalogue",
      "/moats/",
      t.catalogue.meta.title,
      t.catalogue.meta.description,
      0.9,
    ),
    ...MOATS.map((m) => {
      const meta = sheetMeta(locale, m.n);
      return entry("sheet", "catalogue", `/moats/${m.n}/`, meta.title, meta.description, 0.8, {
        n: m.n,
        moat: m,
        draft: isDraft(getMoatStrings(locale, m.n)),
      });
    }),
    entry(
      "calculator",
      "calculator",
      "/calculator/",
      t.calculator.meta.title,
      t.calculator.meta.description,
      0.9,
    ),
    entry(
      "strategies",
      "strategies",
      "/strategies/",
      t.strategies.meta.title,
      t.strategies.meta.description,
      0.9,
    ),
    ...STRATEGIES.map((s) => {
      const meta = strategyMeta(locale, s);
      return entry("strategy", "strategies", `/strategies/${s.slug}/`, meta.title, meta.description, 0.7, {
        strategy: s,
      });
    }),
    entry(
      "about",
      "about",
      "/about/",
      aboutPage[locale].title,
      aboutPage[locale].description,
      0.5,
    ),
    entry(
      "credits",
      "about",
      "/credits/",
      creditsPage[locale].title,
      creditsPage[locale].description,
      0.4,
    ),
    entry(
      "cookies",
      "about",
      "/cookies/",
      cookiesPage[locale].title,
      cookiesPage[locale].description,
      0.3,
    ),
  ];
}

/** The same index across every locale — what the sitemap and the twins walk. */
export function allPages(): PageEntry[] {
  return locales.flatMap((l) => pagesFor(l));
}

export function pageAt(locale: Locale, base: string): PageEntry | undefined {
  return pagesFor(locale).find((p) => p.base === base);
}

/** Sibling URLs of one page in every locale — hreflang and the twins' footer. */
export function alternatesOf(base: string): { locale: Locale; url: string }[] {
  return locales.map((l) => ({ locale: l, url: siteUrl(getLocalizedPath(base, l)) }));
}

export { MOAT_COUNT, byNumber, defaultLocale, locales };
export type { Locale };

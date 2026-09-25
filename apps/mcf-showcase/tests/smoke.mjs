#!/usr/bin/env node

import { readFile } from "node:fs/promises";
import { fileURLToPath } from "node:url";
import { dirname, resolve } from "node:path";

const here = dirname(fileURLToPath(import.meta.url));
const root = resolve(here, "..");

const paths = {
  html: resolve(root, "index.html"),
  css: resolve(root, "styles.css"),
  js: resolve(root, "app.js"),
};

const failures = [];
const passes = [];

function pass(name) {
  passes.push(name);
}

function fail(name, detail) {
  failures.push(`${name}: ${detail}`);
}

function check(name, condition, detail) {
  condition ? pass(name) : fail(name, detail);
}

async function readRequired(name, path) {
  try {
    const content = await readFile(path, "utf8");

    if (!content.trim()) {
      fail(name, "file is empty");
      return "";
    }

    pass(name);
    return content;
  } catch (error) {
    fail(name, error.code ?? error.message);
    return "";
  }
}

function stripTags(value) {
  return value
    .replace(/<script\b[\s\S]*?<\/script>/gi, " ")
    .replace(/<style\b[\s\S]*?<\/style>/gi, " ")
    .replace(/<[^>]+>/g, " ")
    .replace(/&nbsp;/gi, " ")
    .replace(/&amp;/gi, "&")
    .replace(/\s+/g, " ")
    .trim();
}

function getAttribute(tag, name) {
  const escaped = name.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");

  const match = tag.match(
    new RegExp(
      `\\b${escaped}\\s*=\\s*(?:"([^"]*)"|'([^']*)'|([^\\s"'=<>]+))`,
      "i"
    )
  );

  return match ? (match[1] ?? match[2] ?? match[3] ?? "") : null;
}

function escapeRegex(value) {
  return value.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}

function openingTags(html, tagNames) {
  const names = tagNames.join("|");
  return [...html.matchAll(new RegExp(`<(?:${names})\\b[^>]*>`, "gi"))]
    .map((match) => match[0]);
}

function interactiveElements(html) {
  const elements = [];

  // Paired controls whose visible text can carry the accessible label.
  for (const match of html.matchAll(
    /<(button|a)\b([^>]*)>([\s\S]*?)<\/\1\s*>/gi
  )) {
    const [, tagName, attrs, inner] = match;
    const openingTag = `<${tagName}${attrs}>`;

    elements.push({
      tagName: tagName.toLowerCase(),
      openingTag,
      full: match[0],
      text: stripTags(inner),
      ariaLabel: getAttribute(openingTag, "aria-label") ?? "",
      title: getAttribute(openingTag, "title") ?? "",
      id: getAttribute(openingTag, "id") ?? "",
      name: getAttribute(openingTag, "name") ?? "",
      value: getAttribute(openingTag, "value") ?? "",
    });
  }

  // Void/form controls.
  for (const openingTag of openingTags(html, [
    "input",
    "select",
    "textarea",
  ])) {
    const tagName =
      openingTag.match(/^<([a-z0-9-]+)/i)?.[1]?.toLowerCase() ?? "";

    elements.push({
      tagName,
      openingTag,
      full: openingTag,
      text: "",
      ariaLabel: getAttribute(openingTag, "aria-label") ?? "",
      title: getAttribute(openingTag, "title") ?? "",
      id: getAttribute(openingTag, "id") ?? "",
      name: getAttribute(openingTag, "name") ?? "",
      value: getAttribute(openingTag, "value") ?? "",
    });
  }

  // Elements made interactive through role/tabindex.
  for (const openingTag of openingTags(html, ["div", "span"])) {
    const role = getAttribute(openingTag, "role");
    const tabindex = getAttribute(openingTag, "tabindex");

    if (
      !/^(button|link|switch|checkbox|radio|tab)$/i.test(role ?? "") &&
      tabindex === null
    ) {
      continue;
    }

    const tagName =
      openingTag.match(/^<([a-z0-9-]+)/i)?.[1]?.toLowerCase() ?? "";

    elements.push({
      tagName,
      openingTag,
      full: openingTag,
      text: "",
      ariaLabel: getAttribute(openingTag, "aria-label") ?? "",
      title: getAttribute(openingTag, "title") ?? "",
      id: getAttribute(openingTag, "id") ?? "",
      name: getAttribute(openingTag, "name") ?? "",
      value: "",
    });
  }

  return elements;
}

function searchableControlText(control) {
  return [
    control.text,
    control.ariaLabel,
    control.title,
    control.id,
    control.name,
    control.value,
    control.openingTag,
  ]
    .filter(Boolean)
    .join(" ");
}

const [html, css, js] = await Promise.all([
  readRequired("index.html exists", paths.html),
  readRequired("styles.css exists", paths.css),
  readRequired("app.js exists", paths.js),
]);

const source = `${html}\n${css}\n${js}`;
const controls = interactiveElements(html);

/* ------------------------------------------------------------------ */
/* Core document semantics                                             */
/* ------------------------------------------------------------------ */

check(
  "document title",
  /<title\b[^>]*>\s*[^<\s][\s\S]*?<\/title\s*>/i.test(html),
  "missing or empty <title>"
);

const metaTags = openingTags(html, ["meta"]);

const viewport = metaTags.find(
  (tag) => (getAttribute(tag, "name") ?? "").toLowerCase() === "viewport"
);

const viewportContent = viewport
  ? (getAttribute(viewport, "content") ?? "")
  : "";

check(
  "viewport metadata",
  Boolean(viewport) &&
    /width\s*=\s*device-width/i.test(viewportContent) &&
    /initial-scale\s*=\s*1(?:\.0)?(?:\s|,|$)/i.test(viewportContent),
  'expected <meta name="viewport" content="width=device-width, initial-scale=1">'
);

/* ------------------------------------------------------------------ */
/* Skip link                                                           */
/* ------------------------------------------------------------------ */

const anchors = [
  ...html.matchAll(/<a\b([^>]*)>([\s\S]*?)<\/a\s*>/gi),
].map((match) => {
  const openingTag = `<a${match[1]}>`;

  return {
    href: getAttribute(openingTag, "href") ?? "",
    text: stripTags(match[2]),
    ariaLabel: getAttribute(openingTag, "aria-label") ?? "",
    className: getAttribute(openingTag, "class") ?? "",
  };
});

const skipCandidates = anchors.filter((anchor) => {
  if (!anchor.href.startsWith("#") || anchor.href.length < 2) {
    return false;
  }

  const identity = [
    anchor.text,
    anchor.ariaLabel,
    anchor.className,
  ].join(" ");

  return /\bskip\b|pular|saltar|conte[uú]do(?:\s+principal)?/i.test(identity);
});

const validSkipLink = skipCandidates.find((anchor) => {
  const target = anchor.href.slice(1);

  if (!target) return false;

  const escaped = escapeRegex(target);

  return (
    new RegExp(`\\bid\\s*=\\s*["']${escaped}["']`, "i").test(html) ||
    new RegExp(`\\bname\\s*=\\s*["']${escaped}["']`, "i").test(html)
  );
});

check(
  "skip link",
  Boolean(validSkipLink),
  skipCandidates.length
    ? `skip link target "${skipCandidates[0].href}" does not exist`
    : "missing in-page skip link"
);

/* ------------------------------------------------------------------ */
/* Evidence Mode                                                       */
/* ------------------------------------------------------------------ */

const evidenceControl = controls.find((control) =>
  /Evidence[\s_-]*Mode/i.test(searchableControlText(control))
);

check(
  "Evidence Mode control",
  Boolean(evidenceControl),
  "missing interactive control labelled/identified as Evidence Mode"
);

/* ------------------------------------------------------------------ */
/* HUMAN_GATE                                                          */
/* ------------------------------------------------------------------ */

check(
  "HUMAN_GATE text",
  /\bHUMAN_GATE\b/.test(source),
  "literal HUMAN_GATE not found"
);

/* ------------------------------------------------------------------ */
/* Mission Trace                                                       */
/* ------------------------------------------------------------------ */

const missionTraceTextPresent =
  /Mission[\s_-]*Trace/i.test(stripTags(html)) ||
  /Mission[\s_-]*Trace/i.test(html);

const missionTraceControls = controls.filter((control) =>
  /Mission[\s_-]*Trace/i.test(searchableControlText(control))
);

// Mission Trace may be a section containing controls whose own labels are
// actions such as expand/filter/select rather than the literal section name.
// Find the section/container and inspect its content as a fallback.
const missionTraceRegionPattern =
  /<(section|nav|aside|div)\b[^>]*(?:id|class|aria-label|data-[\w-]+)\s*=\s*["'][^"']*mission[\s_-]*trace[^"']*["'][^>]*>([\s\S]*?)<\/\1\s*>/gi;

const missionTraceRegions = [...html.matchAll(missionTraceRegionPattern)];

const regionHasInteractiveControl = missionTraceRegions.some((match) =>
  /<(?:button|a|input|select|textarea)\b/i.test(match[2])
);

check(
  "Mission Trace controls",
  missionTraceTextPresent &&
    (missionTraceControls.length > 0 || regionHasInteractiveControl),
  !missionTraceTextPresent
    ? "Mission Trace UI text/identity not found"
    : "Mission Trace is present but no interactive control was found"
);

/* ------------------------------------------------------------------ */
/* Reduced motion                                                      */
/* ------------------------------------------------------------------ */

check(
  "reduced motion",
  /@media\s*(?:[^{]*\band\b\s*)?\(\s*prefers-reduced-motion\s*:\s*reduce\s*\)/i.test(
    css
  ),
  "missing prefers-reduced-motion: reduce media query"
);

/* ------------------------------------------------------------------ */
/* External JS/CSS dependencies                                        */
/* ------------------------------------------------------------------ */

const stylesheetUrls = openingTags(html, ["link"])
  .filter((tag) =>
    /\bstylesheet\b/i.test(getAttribute(tag, "rel") ?? "")
  )
  .map((tag) => getAttribute(tag, "href"))
  .filter(Boolean);

const scriptUrls = openingTags(html, ["script"])
  .map((tag) => getAttribute(tag, "src"))
  .filter(Boolean);

const isExternalDependency = (url) =>
  /^(?:https?:)?\/\//i.test(url) ||
  /^(?:data|blob):/i.test(url);

const externalDependencies = [
  ...stylesheetUrls.filter(isExternalDependency),
  ...scriptUrls.filter(isExternalDependency),
];

check(
  "zero external JS/CSS dependencies",
  externalDependencies.length === 0,
  externalDependencies.length
    ? `external assets: ${externalDependencies.join(", ")}`
    : "unexpected external dependency"
);

/* ------------------------------------------------------------------ */
/* Obvious unfinished placeholders                                     */
/* ------------------------------------------------------------------ */

const placeholderPatterns = [
  { name: "TODO", regex: /\bTODO\b/i },
  { name: "FIXME", regex: /\bFIXME\b/i },
  { name: "XXX", regex: /\bXXX\b/ },
  { name: "TBD", regex: /\bTBD\b/i },
  { name: "WIP", regex: /\bWIP\b/i },
  { name: "Lorem ipsum", regex: /\blorem\s+ipsum\b/i },
  { name: "Coming soon", regex: /\bcoming\s+soon\b/i },
  { name: "Placeholder text", regex: /\bplaceholder\s+text\b/i },
];

const placeholders = placeholderPatterns
  .filter(({ regex }) => regex.test(source))
  .map(({ name }) => name);

check(
  "no obvious placeholders",
  placeholders.length === 0,
  placeholders.length
    ? `found: ${placeholders.join(", ")}`
    : "unfinished placeholder detected"
);

/* ------------------------------------------------------------------ */
/* Report                                                              */
/* ------------------------------------------------------------------ */

if (failures.length > 0) {
  console.error(
    `MCF Showcase smoke: FAIL (${passes.length} passed, ${failures.length} failed)`
  );

  for (const failure of failures) {
    console.error(`- ${failure}`);
  }

  process.exitCode = 1;
} else {
  console.log(`MCF Showcase smoke: PASS (${passes.length}/${passes.length})`);
  console.log(
    "title ✓ | viewport ✓ | skip ✓ | evidence ✓ | HUMAN_GATE ✓ | trace ✓ | motion ✓ | deps ✓ | placeholders ✓"
  );
}

#!/usr/bin/env node
/**
 * Regenerates README.md from the live Overbid catalog.
 * Pure Node.js ESM — no dependencies.
 */

import { writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const CATALOG_URL = "https://www.overbid.tools/catalog.json";
const USER_AGENT = "overbid-best-ai-tools-sync/1.0";
const PAGE_SIZE = 50;
const TOP_N = 100;
const SUMMARY_MAX = 110;

const SITE = "https://www.overbid.tools";

const MONTHS = [
  "January",
  "February",
  "March",
  "April",
  "May",
  "June",
  "July",
  "August",
  "September",
  "October",
  "November",
  "December",
];

const PRICING_LABELS = {
  free: "Free",
  freemium: "Freemium",
  paid: "Paid",
};

const TOPICS = [
  ["AI Code Assistants", "/best/ai-code-assistants"],
  ["AI Video Generators", "/best/ai-video-generators"],
  ["AI Image Generators", "/best/ai-image-generators"],
  ["AI Agents & Automation", "/best/ai-agents-automation"],
  ["AI Research & Search", "/best/ai-research-search"],
  ["AI SEO & Marketing", "/best/ai-seo-marketing"],
  ["Free AI Tools", "/best/free-ai-tools"],
];

const ROLES = [
  ["Developers", "/guides/developers"],
  ["Founders", "/guides/founders"],
  ["Marketers", "/guides/marketers"],
  ["Researchers", "/guides/researchers"],
  ["Designers", "/guides/designers"],
  ["Content Creators", "/guides/content-creators"],
  ["Product Managers", "/guides/product-managers"],
];

const rootDir = join(dirname(fileURLToPath(import.meta.url)), "..");

async function fetchPage(offset, limit) {
  const url = new URL(CATALOG_URL);
  url.searchParams.set("offset", String(offset));
  url.searchParams.set("limit", String(limit));

  const response = await fetch(url, {
    headers: {
      Accept: "application/json",
      "User-Agent": USER_AGENT,
    },
    signal: AbortSignal.timeout(30_000),
  });

  if (!response.ok) {
    throw new Error(`GET ${url} failed: HTTP ${response.status}`);
  }

  const body = await response.json();
  if (!Array.isArray(body.tools)) {
    throw new Error(`GET ${url} did not return a tools array`);
  }

  return body;
}

function readTotal(page) {
  const total = Number(page?.pagination?.total);
  if (!Number.isFinite(total) || total < 0) return null;
  return total;
}

function formatCount(total) {
  return String(total).replace(/\B(?=(\d{3})+(?!\d))/g, ",");
}

function collapseWhitespace(value) {
  return String(value ?? "")
    .replace(/\s+/g, " ")
    .trim();
}

function escapeCell(value) {
  return collapseWhitespace(value).replace(/\\/g, "\\\\").replace(/\|/g, "\\|");
}

function truncateSummary(value) {
  const clean = collapseWhitespace(value);
  if (!clean) return "";
  if (clean.length <= SUMMARY_MAX) return clean;

  const budget = SUMMARY_MAX - 1;
  let cut = clean.slice(0, budget);
  const lastSpace = cut.lastIndexOf(" ");
  if (lastSpace >= Math.floor(budget * 0.6)) {
    cut = cut.slice(0, lastSpace);
  }
  cut = cut.replace(/[.,;:!?—–\-]+$/u, "").trim();
  if (!cut) cut = clean.slice(0, budget).trim();
  return `${cut}…`;
}

function categoryName(category) {
  if (typeof category === "string") return category.trim();
  if (category && typeof category === "object" && typeof category.name === "string") {
    return category.name.trim();
  }
  return "";
}

function categoriesCell(tool) {
  const names = (Array.isArray(tool.categories) ? tool.categories : [])
    .map(categoryName)
    .filter(Boolean)
    .slice(0, 2);
  return escapeCell(names.join(", ")) || "—";
}

function pricingCell(pricing) {
  if (pricing == null || collapseWhitespace(pricing) === "") return "—";
  const key = collapseWhitespace(pricing).toLowerCase();
  return PRICING_LABELS[key] || escapeCell(pricing);
}

function summaryCell(tool) {
  const source = collapseWhitespace(tool.tagline) || collapseWhitespace(tool.description);
  return escapeCell(truncateSummary(source)) || "—";
}

function toolUrl(tool) {
  if (typeof tool.listingUrl === "string" && tool.listingUrl.trim()) {
    return tool.listingUrl.trim();
  }
  return `${SITE}/tools/${encodeURIComponent(tool.slug)}`;
}

function markdownDestination(url) {
  return String(url).replace(/[()]/g, (char) => (char === "(" ? "%28" : "%29")).replace(/\s/g, "%20");
}

function toolCell(tool) {
  const label = escapeCell(tool.name || tool.slug || "Untitled")
    .replace(/\[/g, "\\[")
    .replace(/\]/g, "\\]");
  return `[${label}](${markdownDestination(toolUrl(tool))})`;
}

function rankCell(tool, index) {
  const rank = Number(tool.rank);
  if (Number.isInteger(rank) && rank > 0) return String(rank);
  return String(index + 1);
}

function linkList(items) {
  return items.map(([label, path]) => `- [${label}](${SITE}${path})`).join("\n");
}

function buildReadme({ tools, total, month, year, isoDate }) {
  const rows = tools.map((tool, index) => {
    return `| ${rankCell(tool, index)} | ${toolCell(tool)} | ${categoriesCell(tool)} | ${pricingCell(tool.pricing)} | ${summaryCell(tool)} |`;
  });

  return `# Best AI Tools (${month} ${year}) — Live Organic Ranking

> Live organic ranking of the best AI tools, synced from the [Overbid Top 100](${SITE}/best-ai-tools). **${formatCount(total)}** tools are in the catalog.

- [Top 100 Organic Ranking](${SITE}/best-ai-tools)
- [Spanish / Español](${SITE}/es/mejores-herramientas-ia)
- [Guides by Role](${SITE}/guides)
- [Machine-Readable Catalog \`catalog.json\`](${SITE}/catalog.json)
- [\`llms.txt\`](${SITE}/llms.txt)

## Why this list exists

Placement on this list comes from transparent organic signals: community votes, tracked clicks, and 7-day momentum. Paid placements stay labeled on Overbid and do not rewrite this order. The same ranking is published as open machine-readable feeds, so anyone can audit it, embed it, or build on it.

## Explore by Topic & Role

**Topics**

${linkList(TOPICS)}

**Roles**

${linkList(ROLES)}

## Top 100 AI Tools (Updated ${isoDate})

| # | Tool | Categories | Pricing | Summary |
| --- | --- | --- | --- | --- |
${rows.join("\n")}

## Submit a Tool or Embed Your Live Rank Badge

[Submit a tool](${SITE}/submit) to join the organic ranking. Every tool page includes a live rank embed badge you can paste as HTML or Markdown, so the current rank stays up to date wherever you publish it.

Machine-readable feeds: [\`catalog.json\`](${SITE}/catalog.json) · [\`catalog.md\`](${SITE}/catalog.md) · [\`llms.txt\`](${SITE}/llms.txt)
`;
}

async function main() {
  const [first, second] = await Promise.all([
    fetchPage(0, PAGE_SIZE),
    fetchPage(PAGE_SIZE, PAGE_SIZE),
  ]);

  const total = readTotal(first) ?? readTotal(second);
  if (total == null) {
    throw new Error("catalog.json is missing pagination.total");
  }

  const tools = [...first.tools, ...second.tools].slice(0, TOP_N);
  if (tools.length < TOP_N) {
    throw new Error(`Expected ${TOP_N} tools, received ${tools.length}`);
  }

  const now = new Date();
  const markdown = buildReadme({
    tools,
    total,
    month: MONTHS[now.getUTCMonth()],
    year: now.getUTCFullYear(),
    isoDate: now.toISOString().slice(0, 10),
  });

  const readmePath = join(rootDir, "README.md");
  writeFileSync(readmePath, markdown, "utf8");
  console.log(`Wrote ${readmePath} with ${tools.length} tools (catalog total ${total}).`);
}

main().catch((error) => {
  console.error(error instanceof Error ? error.message : error);
  process.exitCode = 1;
});

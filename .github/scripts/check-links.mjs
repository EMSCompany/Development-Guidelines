// Fails when a relative Markdown link or #anchor in this repo does not resolve.
// External links (http, https, mailto) are not checked.
//
//   node .github/scripts/check-links.mjs

import { readFileSync, readdirSync, statSync, existsSync } from "node:fs";
import { dirname, join, relative, resolve } from "node:path";

const root = resolve(dirname(new URL(import.meta.url).pathname.replace(/^\/([A-Za-z]:)/, "$1")), "..", "..");
const skipDirs = new Set([".git", "node_modules"]);

function* markdownFiles(dir) {
  for (const entry of readdirSync(dir)) {
    if (skipDirs.has(entry)) continue;
    const path = join(dir, entry);
    if (statSync(path).isDirectory()) yield* markdownFiles(path);
    else if (entry.endsWith(".md")) yield path;
  }
}

/** Markdown text with fenced code blocks and inline code removed. */
function prose(markdown) {
  return markdown
    .replace(/\r\n/g, "\n")
    .replace(/^\s*```[\s\S]*?^\s*```/gm, "")
    .replace(/`[^`\n]*`/g, "");
}

/** GitHub-style heading anchors for a Markdown file. */
const anchorCache = new Map();
function anchorsOf(file) {
  if (anchorCache.has(file)) return anchorCache.get(file);
  const seen = new Map();
  const anchors = new Set();
  const text = readFileSync(file, "utf8").replace(/\r\n/g, "\n").replace(/^\s*```[\s\S]*?^\s*```/gm, "");
  for (const [, heading] of text.matchAll(/^#{1,6}\s+(.+?)\s*#*\s*$/gm)) {
    const base = heading
      .toLowerCase()
      .replace(/<[^>]+>/g, "")
      .replace(/[^\p{L}\p{N}\s_-]/gu, "")
      .trim()
      .replace(/\s/g, "-");
    const count = seen.get(base) ?? 0;
    anchors.add(count === 0 ? base : `${base}-${count}`);
    seen.set(base, count + 1);
  }
  anchorCache.set(file, anchors);
  return anchors;
}

const errors = [];
for (const file of markdownFiles(root)) {
  for (const [, rawTarget] of prose(readFileSync(file, "utf8")).matchAll(/\]\(([^)\s]+)(?:\s+"[^"]*")?\)/g)) {
    const target = rawTarget.replace(/^<|>$/g, "");
    if (/^(https?:|mailto:)/i.test(target)) continue;
    const [pathPart, anchor] = target.split("#");
    const resolved = pathPart ? resolve(dirname(file), decodeURIComponent(pathPart)) : file;
    const where = relative(root, file);
    if (!existsSync(resolved)) {
      errors.push(`${where}: missing target ${target}`);
      continue;
    }
    if (anchor && resolved.endsWith(".md") && !anchorsOf(resolved).has(anchor.toLowerCase())) {
      errors.push(`${where}: missing anchor ${target}`);
    }
  }
}

if (errors.length > 0) {
  console.error(errors.join("\n"));
  console.error(`\n${errors.length} broken link(s).`);
  process.exit(1);
}
console.log("All relative links and anchors resolve.");

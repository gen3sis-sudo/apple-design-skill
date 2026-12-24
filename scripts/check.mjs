#!/usr/bin/env node
/**
 * check.mjs
 *
 * Validates the repository without touching the network: the skill's frontmatter, the page index
 * in SKILL.md against references/hig/, every citation and internal link, the generated pages'
 * headers, the plugin manifests, and the page counts quoted in the docs.
 *
 * Usage:
 *   node scripts/check.mjs            # every check, exit 1 on the first failing group
 *   node scripts/check.mjs --verbose  # also print what each check looked at
 *   node scripts/check.mjs links      # only the checks whose name contains "links"
 *
 * Requires Node 18 or newer. No dependencies.
 */

import { readFileSync, readdirSync, existsSync, realpathSync, statSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const HIG_DIR = 'references/hig';
const SCRIPT_FILE = 'scripts/pull-hig.mjs';

/** Docs written by hand; they may cite pages and link to each other. */
const HAND_WRITTEN_DOCS = [
  'SKILL.md',
  'README.md',
  'AGENTS.md',
  'GEMINI.md',
  '.cursorrules',
  'references/cross-platform.md',
  'references/code-audit.md',
  'references/heritage.md',
  'references/example-review.md',
  'references/hig/liquid-glass.md',
  'evals/README.md',
  'evals/cases.md',
];

const MANIFESTS = [
  '.claude-plugin/plugin.json',
  '.claude-plugin/marketplace.json',
  '.codex-plugin/plugin.json',
  '.agents/plugins/marketplace.json',
];

const MAX_SKILL_LINES = 500; // Anthropic's guidance caps the skill body at 500 lines.
const SOFT_SKILL_LINES = 450; // The repository's own target.

const read = (rel) => readFileSync(path.join(ROOT, rel), 'utf8');
const has = (rel) => existsSync(path.join(ROOT, rel));
const fail = (list, message) => list.push(message);

/** Remove fenced code blocks so examples never look like real links or citations. */
function stripFences(text) {
  return text.replace(/^```[\s\S]*?^```/gm, (block) => block.replace(/[^\n]/g, ''));
}

/** GitHub's heading anchor: lowercase, drop punctuation, spaces to hyphens. */
function slug(text) {
  return text
    .toLowerCase()
    .replace(/[`*_~]/g, '')
    .replace(/[^\p{L}\p{N}\s-]/gu, '')
    .trim()
    .replace(/\s+/g, '-');
}

/** Normalize a heading or a citation for comparison: letters and digits only. */
function normalize(text) {
  return text
    .toLowerCase()
    .replace(/[`*_]/g, '')
    .replace(/[^\p{L}\p{N}]+/gu, ' ')
    .trim();
}

/** Headings of a Markdown file, with and without their leading hashes. */
function headingsOf(rel) {
  const text = stripFences(read(rel));
  const headings = [];
  for (const line of text.split('\n')) {
    const match = /^(#{1,6})\s+(.*)$/.exec(line);
    if (match) headings.push(match[2].trim());
  }
  return headings;
}

function anchorsOf(rel) {
  return new Set(headingsOf(rel).map(slug));
}

/** All Markdown files in the repository, skipping .git and other local state. */
function markdownFiles() {
  const skip = new Set(['.git', 'node_modules', '.cache', 'dist', 'build']);
  const out = [];
  const walk = (dir, prefix = '') => {
    for (const entry of readdirSync(path.join(ROOT, dir), { withFileTypes: true })) {
      if (skip.has(entry.name)) continue;
      const rel = prefix ? `${prefix}/${entry.name}` : `${dir}/${entry.name}`;
      if (entry.isDirectory()) walk(rel, rel);
      else if (entry.name.endsWith('.md')) out.push(rel);
    }
  };
  for (const entry of readdirSync(ROOT, { withFileTypes: true })) {
    if (skip.has(entry.name) || entry.name.startsWith('.git')) continue;
    if (entry.isDirectory()) walk(entry.name, entry.name);
    else if (entry.name.endsWith('.md')) out.push(entry.name);
  }
  return out;
}

/** Page files, split into generated and curated, from CURATED_FILES in the pull script. */
function pages() {
  const files = readdirSync(path.join(ROOT, HIG_DIR)).filter((f) => f.endsWith('.md'));
  const script = read(SCRIPT_FILE);
  const block = /const CURATED_FILES\s*=\s*\[([\s\S]*?)\]/.exec(script);
  const curated = block ? [...block[1].matchAll(/['"]([a-z0-9-]+\.md)['"]/g)].map((m) => m[1]) : [];
  return {
    all: files,
    curated,
    generated: files.filter((f) => !curated.includes(f)),
  };
}

/** The pages named in the "Every page, by Apple's section" table of SKILL.md. */
function indexedPages() {
  const text = read('SKILL.md');
  const start = text.indexOf("### Every page, by Apple's section");
  if (start === -1) return null;
  const rest = text.slice(start);
  const end = rest.indexOf('\n## ', 1);
  const section = end === -1 ? rest : rest.slice(0, end);
  return new Set([...section.matchAll(/`([a-z0-9-]+\.md)`/g)].map((m) => m[1]));
}

/** The frontmatter block of SKILL.md, or null when it is missing or malformed. */
function frontmatter() {
  const text = read('SKILL.md');
  if (!text.startsWith('---\n')) return { raw: null, body: text };
  const end = text.indexOf('\n---\n', 4);
  if (end === -1) return { raw: null, body: text };
  return { raw: text.slice(4, end), body: text.slice(end + 5), text };
}

const checks = [];
const check = (name, run) => checks.push({ name, run });

// ---------------------------------------------------------------------------
// Skill frontmatter
// ---------------------------------------------------------------------------

check('skill frontmatter', () => {
  const problems = [];
  const { raw, text } = frontmatter();
  if (raw === null) return ['SKILL.md does not start with a `---` frontmatter block closed by `---` on its own line'];

  if (/\s$/.test(raw)) problems.push('frontmatter ends with a blank line; close it directly after the last key');
  if (!/^name:\s*\S+/m.test(raw)) problems.push('frontmatter has no `name` key');
  if (!/^description:\s*\S+/m.test(raw)) problems.push('frontmatter has no `description` key');

  const name = /^name:\s*(.+)$/m.exec(raw)?.[1]?.trim();
  if (name && !/^[a-z0-9]+(-[a-z0-9]+)*$/.test(name)) {
    problems.push(`name \`${name}\` must be lowercase letters, digits, and single hyphens`);
  }

  const description = /^description:\s*(.+)$/m.exec(raw)?.[1]?.trim();
  if (description) {
    if (description.length > 1024) {
      problems.push(`description is ${description.length} characters; the skill spec caps it at 1024`);
    }
    if (!/(review|audit|improv|check|evaluat)/i.test(description)) {
      problems.push('description does not say what the skill does');
    }
    if (!/\b(use|when|for|support)/i.test(description)) {
      problems.push('description does not say when to use the skill');
    }
    if (description.startsWith('"') !== description.endsWith('"')) {
      problems.push('description has an unbalanced quote');
    }
  }

  const lines = (text ?? '').split('\n').length;
  if (lines > MAX_SKILL_LINES) {
    problems.push(`SKILL.md is ${lines} lines; the skill spec caps the body at ${MAX_SKILL_LINES}`);
  }
  return problems;
});

check('skill length', () => {
  const { body } = frontmatter();
  const lines = (body ?? read('SKILL.md')).split('\n').length;
  if (lines <= SOFT_SKILL_LINES) return [];
  if (lines <= MAX_SKILL_LINES) {
    return [{ level: 'warn', message: `SKILL.md body is ${lines} lines, past the ${SOFT_SKILL_LINES}-line target` }];
  }
  return [`SKILL.md body is ${lines} lines, past the hard cap of ${MAX_SKILL_LINES}`];
});

// ---------------------------------------------------------------------------
// The page index
// ---------------------------------------------------------------------------

check('page index in SKILL.md', () => {
  const problems = [];
  const index = indexedPages();
  if (!index) return ["SKILL.md has no \"### Every page, by Apple's section\" table"];
  const { all, generated, curated } = pages();

  for (const file of generated) {
    if (!index.has(file)) fail(problems, `${HIG_DIR}/${file} is missing from the page index in SKILL.md`);
  }
  for (const file of index) {
    if (!all.includes(file)) fail(problems, `SKILL.md indexes \`${file}\`, which is not in ${HIG_DIR}/`);
  }
  for (const file of curated) {
    if (!index.has(file)) fail(problems, `curated file ${file} is missing from the page index`);
  }
  return problems;
});

// ---------------------------------------------------------------------------
// Citations: `page.md › Heading`
// ---------------------------------------------------------------------------

check('citations resolve to headings', () => {
  const problems = [];
  const headingCache = new Map();
  // A citation names a guideline page, but also a hand-written reference such as code-audit.md.
  const resolve = (doc, file) => {
    const candidates = [`${HIG_DIR}/${file}`, `references/${file}`, path.posix.join(path.posix.dirname(doc), file), file];
    return candidates.find((candidate) => has(candidate)) ?? null;
  };
  const headingsFor = (rel) => {
    if (!headingCache.has(rel)) headingCache.set(rel, headingsOf(rel).map(normalize));
    return headingCache.get(rel);
  };

  for (const doc of HAND_WRITTEN_DOCS) {
    const text = stripFences(read(doc));
    // Both `page.md › Heading` and `page.md › Heading`, items 1 and 2
    for (const match of text.matchAll(/`((?:[a-z0-9-]+\/)*[a-z0-9-]+\.md)\s*›\s*([^`\n]+)`/g)) {
      const [, rawFile, rawHeading] = match;
      const file = rawFile.replace(/^.*\//, '');
      const heading = rawHeading.replace(/[.,;:]+$/, '').trim();
      if (file === 'file.md' || /[<>…]/.test(heading) || heading === 'Heading') continue; // placeholders

      const rel = resolve(doc, file);
      if (rel === null) {
        fail(problems, `${doc} cites \`${rawFile}\`, which is not in the repository`);
        continue;
      }
      const headings = headingsFor(rel);
      const wanted = normalize(heading);
      const found = headings.some((h) => h === wanted || h.includes(wanted) || wanted.includes(h));
      if (!found) fail(problems, `${doc} cites \`${rawFile} › ${heading}\`, but that page has no such heading`);
    }
  }
  return problems;
});

// ---------------------------------------------------------------------------
// Internal links and anchors
// ---------------------------------------------------------------------------

check('internal links and anchors', () => {
  const problems = [];
  for (const doc of markdownFiles()) {
    const text = stripFences(read(doc));
    for (const match of text.matchAll(/(?<!!)\[([^\]]*)\]\(([^)\s]+)\)/g)) {
      const href = match[2];
      if (/^(https?:|mailto:|tel:)/.test(href)) continue;

      const [target, hash] = href.split('#');
      const resolved = target === '' ? doc : path.normalize(path.join(path.dirname(doc), target));

      if (target !== '' && !has(resolved)) {
        fail(problems, `${doc} links to \`${href}\`, which does not exist`);
        continue;
      }
      if (hash && resolved.endsWith('.md') && has(resolved)) {
        const anchors = anchorsOf(resolved);
        if (!anchors.has(slug(decodeURIComponent(hash)))) {
          fail(problems, `${doc} links to \`${href}\`, but that heading is not in ${resolved}`);
        }
      }
    }
  }
  return problems;
});

// ---------------------------------------------------------------------------
// Files named in prose
// ---------------------------------------------------------------------------

check('referenced files exist', () => {
  const problems = [];
  const known = new Set(['SKILL.md', 'AGENTS.md', 'README.md', 'GEMINI.md', 'LICENSE']);
  for (const doc of HAND_WRITTEN_DOCS) {
    const text = stripFences(read(doc));
    for (const match of text.matchAll(/`((?:[a-z0-9-]+\/)*[a-z0-9-]+\.(?:md|mjs|json|yml))`/g)) {
      const rel = match[1];
      if (rel === 'file.md' || known.has(rel)) continue;
      const candidates = [rel, `${HIG_DIR}/${rel}`, `references/${rel}`, `scripts/${rel}`, path.posix.join(path.posix.dirname(doc), rel)];
      if (!candidates.some(has)) fail(problems, `${doc} names \`${rel}\`, which is not in the repository`);
    }
  }
  return problems;
});

// ---------------------------------------------------------------------------
// Generated pages
// ---------------------------------------------------------------------------

check('generated page headers', () => {
  const problems = [];
  const { generated, curated } = pages();
  if (curated.length === 0) return ['CURATED_FILES in the pull script is empty'];

  for (const file of generated) {
    const rel = `${HIG_DIR}/${file}`;
    const text = read(rel);
    if (text.length < 400) fail(problems, `${rel} looks truncated (${text.length} bytes)`);
    if (!text.startsWith('# ')) fail(problems, `${rel} does not start with an H1 title`);
    if (!/> Source: <https:\/\/developer\.apple\.com\/design\/human-interface-guidelines\//.test(text)) {
      fail(problems, `${rel} has no Apple source line`);
    }
    if (!/^> Section: /m.test(text)) fail(problems, `${rel} has no \`> Section:\` line`);
    if (text.includes('doc://')) fail(problems, `${rel} contains an unresolved \`doc://\` link`);
  }

  for (const file of curated) {
    const rel = `${HIG_DIR}/${file}`;
    if (!has(rel)) {
      fail(problems, `CURATED_FILES names ${file}, but ${rel} does not exist`);
      continue;
    }
    const text = read(rel);
    if (!text.includes('> Curated guide')) {
      fail(problems, `${rel} must open with \`> Curated guide\` so prune never removes it`);
    }
    if (/> Source: <[^>]+>\n?>\s*Section:/.test(text)) {
      fail(problems, `${rel} starts like generated output; prune could mistake it for a pulled page`);
    }
  }
  return problems;
});

// ---------------------------------------------------------------------------
// Page counts quoted in the docs
// ---------------------------------------------------------------------------

check('page counts in the docs', () => {
  const problems = [];
  const { generated } = pages();
  const count = generated.length;

  const lookup = read('references/hig-lookup.md');
  const lookupCount = /(\d+)\s+guideline files/.exec(lookup);
  if (!lookupCount) fail(problems, 'references/hig-lookup.md does not state how many guideline files it lists');
  else if (Number(lookupCount[1]) !== count) {
    fail(problems, `references/hig-lookup.md says ${lookupCount[1]} guideline files; there are ${count}`);
  }

  const omittedRows = [...lookup.matchAll(/^\| \[[^\]]+\]\(https:\/\/developer\.apple\.com/gm)].length;
  const totalClaim = /(\d+) pages as of/.exec(read('AGENTS.md'));
  if (totalClaim && Number(totalClaim[1]) !== count + omittedRows) {
    fail(problems, `AGENTS.md says Apple publishes ${totalClaim[1]} pages; ${count} included + ${omittedRows} omitted = ${count + omittedRows}`);
  }

  const claims = [
    ['README.md', /against (\d+) HIG pages/, 'HIG pages'],
    ['README.md', /(\d+) generated pages/, 'generated pages'],
    ['AGENTS.md', /backed by (\d+) pages of Apple/, 'pages of Apple'],
    ['AGENTS.md', /(\d+) generated pages/, 'generated pages'],
    ['SKILL.md', /as (\d+) Markdown pages/, 'Markdown pages'],
  ];
  for (const [doc, pattern, label] of claims) {
    const match = pattern.exec(read(doc));
    if (match && Number(match[1]) !== count) {
      fail(problems, `${doc} says ${match[1]} ${label}; there are ${count} generated pages`);
    }
  }
  return problems;
});

// ---------------------------------------------------------------------------
// Freshness
// ---------------------------------------------------------------------------

check('references freshness', () => {
  const lookup = read('references/hig-lookup.md');
  const match = /Generated by `scripts\/pull-hig\.mjs` on (\d{4}-\d{2}-\d{2})/.exec(lookup);
  if (!match) return ['references/hig-lookup.md does not record the date of the pull'];

  const pulled = Date.parse(`${match[1]}T00:00:00Z`);
  if (Number.isNaN(pulled)) return [`the pull date \`${match[1]}\` is not a date`];

  const days = Math.floor((Date.now() - pulled) / 86_400_000);
  if (days <= 120) return [];
  const advice = 'the Refresh HIG references workflow pulls Apple\'s current pages and opens a pull request; run it, or `node scripts/pull-hig.mjs`, from a machine that can reach developer.apple.com.';
  if (days <= 365) {
    return [{ level: 'warn', message: `the references were pulled ${days} days ago (${match[1]}); ${advice}` }];
  }
  return [`the references were pulled ${days} days ago (${match[1]}), which is more than a year; ${advice}`];
});

// ---------------------------------------------------------------------------
// Evals
// ---------------------------------------------------------------------------

check('eval cases', () => {
  const problems = [];
  if (!has('evals/cases.md')) return ['evals/cases.md is missing'];
  const text = stripFences(read('evals/cases.md'));
  const cases = text.split(/^## Case /m).slice(1);
  if (cases.length < 8) return [`evals/cases.md has ${cases.length} cases; keep at least 8`];

  for (const block of cases) {
    const title = block.split('\n')[0].trim();
    for (const required of ['**Prompt**', '**Artifact**', '**Passes when**', '**Fails when**']) {
      if (!block.includes(required)) problems.push(`case \`${title}\` has no ${required} block`);
    }
    if (!/`[a-z0-9-]+\.md › [^`]+`/.test(block)) {
      problems.push(`case \`${title}\` names no citation; a case without one cannot be graded on grounding`);
    }
  }
  return problems;
});

// ---------------------------------------------------------------------------
// Manifests
// ---------------------------------------------------------------------------

check('plugin manifests', () => {
  const problems = [];
  const parsed = new Map();

  for (const file of MANIFESTS) {
    if (!has(file)) {
      fail(problems, `${file} is missing`);
      continue;
    }
    try {
      parsed.set(file, JSON.parse(read(file)));
    } catch (error) {
      fail(problems, `${file} is not valid JSON: ${error.message}`);
    }
  }

  for (const file of ['.claude-plugin/plugin.json', '.codex-plugin/plugin.json']) {
    const manifest = parsed.get(file);
    if (!manifest) continue;
    if (!manifest.name) fail(problems, `${file} has no name`);
    if (!manifest.description) fail(problems, `${file} has no description`);
    if (!manifest.license) fail(problems, `${file} has no license`);
    if (!manifest.skills) fail(problems, `${file} does not point at a skills directory`);
    else if (!has(path.normalize(path.join(path.dirname(file), '..', manifest.skills)))) {
      fail(problems, `${file} points at \`${manifest.skills}\`, which does not exist`);
    }
    if (manifest.interface) {
      for (const key of ['displayName', 'shortDescription', 'longDescription', 'category', 'developerName']) {
        if (!manifest.interface[key]) fail(problems, `${file} interface has no ${key}`);
      }
      if (manifest.interface.logo && !has(path.normalize(path.join(path.dirname(file), '..', manifest.interface.logo)))) {
        fail(problems, `${file} points its logo at \`${manifest.interface.logo}\`, which does not exist`);
      }
    }
  }

  for (const file of ['.claude-plugin/marketplace.json', '.agents/plugins/marketplace.json']) {
    const manifest = parsed.get(file);
    if (!manifest) continue;
    if (!manifest.name) fail(problems, `${file} has no name`);
    if (!Array.isArray(manifest.plugins) || manifest.plugins.length === 0) {
      fail(problems, `${file} lists no plugins`);
      continue;
    }
    for (const plugin of manifest.plugins) {
      if (!plugin.name) fail(problems, `${file} has a plugin without a name`);
      const source = typeof plugin.source === 'string' ? plugin.source : plugin.source?.path;
      if (!source) fail(problems, `${file}:${plugin.name ?? '?'} has no source path`);
      else if (!has(path.normalize(path.join(path.dirname(file), '..', source)))) {
        fail(problems, `${file}:${plugin.name ?? '?'} points at \`${source}\`, which does not exist`);
      }
    }
  }

  const names = new Set();
  for (const file of ['.claude-plugin/plugin.json', '.codex-plugin/plugin.json', '.claude-plugin/marketplace.json', '.agents/plugins/marketplace.json']) {
    const manifest = parsed.get(file);
    const plugin = manifest?.plugins?.[0] ?? manifest;
    if (plugin?.name) names.add(plugin.name);
  }
  if (names.size > 1) fail(problems, `the manifests disagree on the plugin name: ${[...names].join(', ')}`);
  return problems;
});

// ---------------------------------------------------------------------------
// The skills/ view and the agent entry points
// ---------------------------------------------------------------------------

check('skills/ view', () => {
  const problems = [];
  const skill = 'skills/apple-design/SKILL.md';
  const refs = 'skills/apple-design/references';
  if (!has(skill)) return [`${skill} is missing; the plugin manifests point here`];
  if (!has(refs)) problems.push(`${refs} is missing`);

  try {
    if (realpathSync(path.join(ROOT, skill)) !== realpathSync(path.join(ROOT, 'SKILL.md'))) {
      problems.push(`${skill} must resolve to the repository's SKILL.md`);
    }
    if (has(refs) && realpathSync(path.join(ROOT, refs)) !== realpathSync(path.join(ROOT, 'references'))) {
      problems.push(`${refs} must resolve to the repository's references/`);
    }
  } catch (error) {
    problems.push(`skills/ view cannot be resolved: ${error.message}`);
  }
  if (!statSync(path.join(ROOT, 'skills/apple-design')).isDirectory()) {
    problems.push('skills/apple-design must be a directory');
  }
  return problems;
});

check('agent entry points', () => {
  const problems = [];
  const cursor = read('.cursorrules');
  const gemini = read('GEMINI.md');
  if (cursor.trim() !== gemini.trim()) {
    problems.push('.cursorrules and GEMINI.md have drifted apart; keep them identical');
  }
  for (const file of ['GEMINI.md', '.cursorrules']) {
    if (!read(file).includes('SKILL.md')) fail(problems, `${file} does not point at SKILL.md`);
  }
  return problems;
});

// ---------------------------------------------------------------------------
// Runner
// ---------------------------------------------------------------------------

const args = process.argv.slice(2);
const verbose = args.includes('--verbose');
const filters = args.filter((a) => !a.startsWith('--'));

let failures = 0;
let warnings = 0;
console.log('apple-design-skill checks\n');

for (const { name, run } of checks) {
  if (filters.length && !filters.some((f) => name.includes(f))) continue;

  let result;
  try {
    result = run();
  } catch (error) {
    result = [`check crashed: ${error.message}`];
  }

  const errors = result.filter((r) => typeof r === 'string');
  const notes = result.filter((r) => typeof r === 'object' && r.level === 'warn');

  if (errors.length === 0) {
    console.log(`  ✓ ${name}${notes.length ? ` (${notes.length} warning${notes.length > 1 ? 's' : ''})` : ''}`);
    for (const note of notes) console.log(`      ! ${note.message}`);
    warnings += notes.length;
    continue;
  }

  failures += 1;
  console.log(`  ✗ ${name}`);
  for (const error of errors) console.log(`      ${error}`);
}

console.log();
if (verbose) {
  const { all, curated } = pages();
  console.log(`${all.length} pages (${curated.length} curated), ${markdownFiles().length} Markdown files, ${checks.length} checks.\n`);
}
if (failures === 0) {
  console.log(`All checks passed${warnings ? ` with ${warnings} warning${warnings > 1 ? 's' : ''}` : ''}.`);
  process.exit(0);
}
console.log(`${failures} check${failures > 1 ? 's' : ''} failed.`);
process.exit(1);

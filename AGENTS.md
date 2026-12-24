# AGENTS.md

Operating manual for AI agents working in this repository, or using it from another project.

## What this repository is

Apple Design Skill: a design-review skill (`SKILL.md`) backed by 123 pages of Apple's Human
Interface Guidelines pulled from developer.apple.com into `references/hig/`, one curated guide,
a generated lookup table, and the scripts that regenerate and check all of it. Nothing here needs
a build step or a dependency: every script is Node 18 or newer and runs from the repository root.

## Running a design review

1. Read `SKILL.md` in full. It defines the reviewer's stance, Apple's eight design principles,
   the five audit lenses, the report format, and the improvement process.
2. Pick files from `SKILL.md`: the always-load set, the "Load by what is on screen" table, and
   the index of every page by Apple's section. `references/hig-lookup.md` adds Apple's
   one-line summary of each page and the list of pages left out; open it to check what a page
   covers when its name is ambiguous.
3. Load the always-load set (`accessibility.md`, `layout.md`, `typography.md`, `color.md`, plus
   `designing-for-ios.md` or `designing-for-macos.md`, plus `references/cross-platform.md` unless
   the app is SwiftUI, UIKit, or AppKit) and 3 to 6 more files for what is on screen. Never load
   the whole directory.
4. Quote the guideline and cite it as `file.md › Heading`. Use the user's framework vocabulary
   (Flutter, React Native, Tauri, Electron, SwiftUI, UIKit, AppKit).
5. Write the report in the `SKILL.md` format: Summary, Critical, Improvements, Craft notes,
   What works, Platform notes. Each finding has a What, a Why with a citation, and a Fix.
   `references/example-review.md` is the reference implementation of that shape.

## File map

| Path | Role | Edit by hand? |
| --- | --- | --- |
| `SKILL.md` | The skill: stance, principles, lenses, report format, improvement mode | Yes |
| `AGENTS.md` | This file | Yes |
| `README.md` | Installation and overview for people | Yes |
| `.cursorrules` | Entry point for Cursor | Yes |
| `GEMINI.md` | Entry point for Antigravity | Yes |
| `.github/FUNDING.yml` | GitHub Sponsors button configuration | Yes |
| `references/hig-lookup.md` | Generated table of every page with Apple's summary and change date, plus an omitted-pages list | No, re-run the script |
| `references/hig/*.md` | 123 generated pages in Apple's wording | No, re-run the script |
| `references/hig/liquid-glass.md` | Curated Liquid Glass guide; the script never touches it | Yes |
| `references/cross-platform.md` | Apple's vocabulary and conventions for Flutter, React Native, Tauri, and Electron | Yes |
| `references/code-audit.md` | Code patterns to search for (Apple Pay, Liquid Glass, iPhone Duo), with citations and replacements | Yes |
| `references/heritage.md` | Classic principles from Apple's archived 1980 to 2014 guidelines, summarized in our own words, mapped to today's | Yes |
| `references/example-review.md` | One finished review, with a badly and a well written finding side by side, so the report format has a reference implementation | Yes |
| `evals/cases.md` | Twelve eval prompts with pass and fail criteria, one per review mode | Yes |
| `evals/README.md` | How to run the evals and how to score them | Yes |
| `scripts/pull-hig.mjs` | Pull script, Node 18 or newer, no dependencies | Yes |
| `scripts/check.mjs` | Repository checks: frontmatter, page index, citations, links, generated headers, manifests, page counts | Yes |
| `scripts/contrast.mjs` | Contrast CLI used during reviews, built on `scripts/lib/color.mjs` | Yes |
| `scripts/lib/color.mjs` | WCAG luminance and contrast math, plus Apple's thresholds | Yes |
| `scripts/contrast.test.mjs` | Tests for the contrast math, run with `node --test` | Yes |
| `.github/workflows/validate.yml` | Runs the checks and tests on every push and pull request | Yes |
| `.github/workflows/refresh-hig.yml` | Monthly pull that opens a pull request when Apple changes a page | Yes |

## Refreshing the references

The monthly `Refresh HIG references` workflow does the first command and opens a pull request
when anything changed. Run the same two commands by hand to refresh sooner:

```bash
node scripts/pull-hig.mjs                 # pull from developer.apple.com into references/
node scripts/pull-hig.mjs --cache .cache  # also keep the raw JSON for fast re-runs
```

Options: `--out <dir>`, `--lookup <file>`, `--cache <dir>`, `--concurrency <n>`, `--no-prune`,
`--force-prune`.

What the script does:

- Crawls Apple's six HIG sections and their sub-collections (158 pages as of October 2026).
- Keeps every page that applies to iOS, iPadOS, or macOS, omits Apple-only hardware and services
  listed in `OMITTED_PAGES`, and records every omission with a reason in `hig-lookup.md`.
- Renders Apple's JSON to Markdown faithfully: headings, paragraphs, lists, tables, notes, and
  tabbed content as sub-headings. Images and videos are dropped except for check-mark glyphs in
  comparison tables.
- Relabels platform headings by device class (`Phone (iOS)`, `Tablet (iPadOS)`,
  `Mobile (iOS, iPadOS)`, `Desktop (macOS)`, and combinations), drops sections that apply only
  to tvOS, visionOS, or watchOS (sentences that mention them stay), and rewrites cross-references
  as local links whose anchors match the relabeled headings. Links to headings that were dropped
  or that Apple no longer publishes point at the file instead.
- Keeps each page's change log and turns Apple's "Related" links into a "Related guidelines"
  list.
- Prunes generated files for pages Apple removed. Curated files are never pruned, and a run
  that would prune more than a tenth of the files stops and asks for `--force-prune`.

After running it: review `git diff --stat`, spot-check a changed file, run the checks below,
refresh `liquid-glass.md` if a page it links to changed, and, if pages were added or removed,
update the page counts in `README.md`, `SKILL.md`, and this file, and add or remove the page in
the "Every page, by Apple's section" table in `SKILL.md`. A new "Designing for" page has
no platform metadata: if its `Platforms covered` line doesn't name a platform, add its slug to
`DESIGNING_FOR_COVERAGE` in the script.

## Checks before finishing any change

```bash
node scripts/check.mjs                                            # must pass
node --test                                                       # contrast math
node scripts/pull-hig.mjs --cache .cache && git status --short    # second run must change nothing
npx skills add . --list                                           # must find the apple-design skill
```

`scripts/check.mjs` is the repository's regression net. It fails when:

- `SKILL.md` loses its frontmatter, the description passes 1024 characters, the body passes 500
  lines, or the frontmatter has a blank line before its closing `---`.
- A page in `references/hig/` is missing from the "Every page, by Apple's section" table, or a page
  the table names is gone.
- A citation such as `` `buttons.md › Style` `` points at a heading that page does not have, or a
  hand-written file names a page that no longer exists.
- An internal link or `#anchor` does not resolve.
- A generated page lost its title or source lines, or contains an unresolved `doc://` link.
- A curated file stops opening with `> Curated guide`, or starts like generated output.
- `README.md`, `AGENTS.md`, `SKILL.md`, or `hig-lookup.md` quotes a page count that no longer
  matches the directory.
- The references are more than 120 days old (a warning) or more than a year old (a failure).
- An eval case loses its prompt, artifact, pass or fail block, or its citations, or cites a heading
  that no longer exists.
- A plugin manifest is invalid, points at a missing skills directory or logo, or disagrees with
  the others about the plugin name.
- `skills/apple-design/` no longer resolves to `SKILL.md` and `references/`.
- `.cursorrules` and `GEMINI.md` have drifted apart.

The second pull is the idempotence test: a clean `git status` after it means the generated files
are deterministic. `npx skills add . --list` proves the skill still installs.

## Evals

`evals/cases.md` holds twelve prompts, one per review mode, each with the evidence a passing answer
must contain. Run them in a fresh session with the skill installed, grade with the rubric in
`evals/README.md`, and compare scores before and after a change to `SKILL.md` or the references.
The cases are graded by a person or a second agent; there is no runner.

When you add a case, write its expected citations as `file.md › Heading`, because `check.mjs`
verifies them. When Apple retires a page the cases name, the check fails, which is the reminder to
rewrite the case rather than let it drift.

## Conventions

- Keep `SKILL.md` under about 450 lines; Anthropic's skill guidance caps the body at 500. It loads
  in full every time the skill triggers, and it names every guideline page so that no reference
  sits more than one level away from it.
- Apple's text in `references/hig/` is quoted, not paraphrased. Cross-platform translation lives
  in `references/cross-platform.md`, `SKILL.md`, and `liquid-glass.md`, and code patterns in
  `references/code-audit.md`, not in the pulled files.
- `references/heritage.md` is the opposite: it summarizes the archived editions in our own words
  and never reproduces them. Don't add the archived PDFs or long excerpts to the repository, and
  keep its "Superseded advice" table in step when a current page replaces an old rule.
- Don't add pages to `references/hig/` by hand. Change `OMITTED_PAGES` or the platform rule in
  the script instead.
- A hand-written file in `references/hig/` must be registered in `CURATED_FILES` and must not
  start with the generated header (a `> Source: <...>` line followed by `> Section:`). Open it
  with `> Curated guide` as `liquid-glass.md` does, so prune can never mistake it for output.
- Run `node scripts/check.mjs` before every commit; CI runs it, the tests, and a `doc://` scan on
  every push and pull request.
- Commit generated changes separately from hand-written changes.
- Do not commit `.cache/`, `.omc/`, or other local state.
- Keep `.cursorrules` and `GEMINI.md` byte-for-byte identical; the check fails when they drift.

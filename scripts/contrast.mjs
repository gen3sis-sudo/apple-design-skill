#!/usr/bin/env node
/**
 * contrast.mjs
 *
 * Measures a color pair, so a review can say "2.85:1, below 4.5:1" instead of "hard to read".
 * The thresholds are Apple's, from `accessibility.md › Vision`: 4.5:1 up to 17 pt, 3:1 at 18 pt
 * or larger, and 3:1 for bold text at any size. Icons and controls use 3:1 (WCAG 1.4.11).
 *
 * Usage:
 *   node scripts/contrast.mjs "#999999" "#FFFFFF"
 *   node scripts/contrast.mjs "#999999" "#FFFFFF" --size 22
 *   node scripts/contrast.mjs "#8E8E93" "#FFFFFF" --ui
 *   node scripts/contrast.mjs "#FFFFFF80" "#1C1C1E" --json
 *
 * Options:
 *   --size <pt>  text size in points (default 17)
 *   --bold       the text is bold
 *   --ui         the pair is an icon, border, or control, not text
 *   --json       print one JSON object
 *   --help       this text
 *
 * Exit codes: 0 when the pair passes, 1 when it fails, 2 on a usage error. A failing ratio is a
 * measurement, not a crash.
 */

import { evaluate, nearestPassing } from './lib/color.mjs';

const HELP = `Measure contrast against Apple's minimum ratios.

Usage:
  node scripts/contrast.mjs <foreground> <background> [options]

Colors are hex: #rgb, #rgba, #rrggbb, or #rrggbbaa. A translucent foreground is composited over
the background first, so #FFFFFF80 on #1C1C1E measures what people actually see.

Options:
  --size <pt>  text size in points (default 17)
  --bold       treat the text as bold
  --ui         measure an icon, border, or control instead of text
  --json       print one JSON object
  --help       this text

Thresholds, from accessibility.md › Vision:
  up to 17 pt, not bold   4.5:1
  18 pt or larger         3:1
  bold at any size        3:1
  icons and controls      3:1

Exit codes: 0 passes, 1 fails, 2 usage error.
`;

function main(argv) {
  if (argv.includes('--help') || argv.includes('-h')) {
    process.stdout.write(HELP);
    return 0;
  }

  const positional = [];
  const options = { size: 17, bold: false, ui: false, json: false };

  for (let i = 0; i < argv.length; i += 1) {
    const arg = argv[i];
    if (arg === '--size') {
      const value = Number(argv[++i]);
      if (!Number.isFinite(value) || value <= 0) {
        process.stderr.write('--size needs a positive number of points\n');
        return 2;
      }
      options.size = value;
    } else if (arg === '--bold') options.bold = true;
    else if (arg === '--ui') options.ui = true;
    else if (arg === '--json') options.json = true;
    else if (arg.startsWith('-')) {
      process.stderr.write(`unknown option: ${arg}\nRun with --help.\n`);
      return 2;
    } else positional.push(arg);
  }

  if (positional.length !== 2) {
    process.stderr.write('give exactly two colors: foreground and background\nRun with --help for usage.\n');
    return 2;
  }

  const [foreground, background] = positional;

  let result;
  try {
    result = evaluate(foreground, background, { size: options.size, bold: options.bold, ui: options.ui });
  } catch (error) {
    process.stderr.write(`${error.message}\n`);
    return 2;
  }

  const ratio = result.ratio.toFixed(2);
  const fix = result.pass ? null : nearestPassing({ foreground, background, options: { size: options.size, bold: options.bold, ui: options.ui } });

  if (options.json) {
    process.stdout.write(`${JSON.stringify({
      foreground,
      background,
      effective: result.effective,
      alpha: Number(result.alpha.toFixed(3)),
      ratio: Number(ratio),
      minimum: result.minimum,
      pass: result.pass,
      rule: result.rule,
      nearestPassing: fix ? { hex: fix.hex, ratio: Number(fix.ratio.toFixed(2)) } : null,
    }, null, 2)}\n`);
    return result.pass ? 0 : 1;
  }

  const lines = [];
  const subject = options.ui ? 'icon or control' : `${options.size} pt${options.bold ? ' bold' : ''} text`;
  lines.push(`${foreground} on ${background} (${subject})`);
  if (result.alpha < 1) lines.push(`  composites to ${result.effective} at ${(result.alpha * 100).toFixed(0)}% alpha`);
  lines.push(`  ${ratio}:1  ${result.pass ? '✓ passes' : '✗ fails'}`);
  lines.push(`  needs ${result.minimum}:1 — ${result.rule}`);
  if (!result.pass) {
    lines.push(`  short by ${result.shortBy.toFixed(2)}`);
    if (fix) lines.push(`  nearest passing shade: ${fix.hex} at ${fix.ratio.toFixed(2)}:1`);
  }
  process.stdout.write(`${lines.join('\n')}\n`);
  return result.pass ? 0 : 1;
}

process.exit(main(process.argv.slice(2)));

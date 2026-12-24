/**
 * color.mjs
 *
 * WCAG 2.x relative luminance and contrast math, plus Apple's minimum ratios from
 * `accessibility.md › Vision`:
 *
 *   | Text size      | Text weight | Minimum contrast ratio |
 *   | Up to 17 pts   | All         | 4.5:1 |
 *   | 18 pts         | All         | 3:1   |
 *   | All            | Bold        | 3:1   |
 *
 * Pure functions, no I/O, so the CLI and the tests share one implementation.
 */

/** Parse #rgb, #rgba, #rrggbb, or #rrggbbaa into {r, g, b, a} with channels in 0 to 255. */
export function parseHex(value) {
  const text = String(value).trim().replace(/^#/, '');
  if (!/^[0-9a-f]+$/i.test(text)) throw new Error(`not a hex color: ${value}`);
  if (![3, 4, 6, 8].includes(text.length)) throw new Error(`hex colors need 3, 4, 6, or 8 digits: ${value}`);

  const expand = text.length <= 4;
  const step = expand ? 1 : 2;
  const channel = (index) => {
    const digits = text.slice(index * step, index * step + step);
    return parseInt(expand ? digits + digits : digits, 16);
  };

  const alpha = text.length === 4 || text.length === 8 ? channel(3) / 255 : 1;
  return { r: channel(0), g: channel(1), b: channel(2), a: alpha };
}

/** Composite a possibly translucent foreground over an opaque background. */
export function composite(foreground, background) {
  if (foreground.a >= 1) return { ...foreground, a: 1 };
  const mix = (f, b) => Math.round(f * foreground.a + b * (1 - foreground.a));
  return { r: mix(foreground.r, background.r), g: mix(foreground.g, background.g), b: mix(foreground.b, background.b), a: 1 };
}

/** WCAG relative luminance, 0 for black to 1 for white. */
export function relativeLuminance({ r, g, b }) {
  const linear = (channel) => {
    const c = channel / 255;
    return c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4;
  };
  return 0.2126 * linear(r) + 0.7152 * linear(g) + 0.0722 * linear(b);
}

/** Contrast ratio between two opaque colors, from 1 to 21. */
export function contrastRatio(first, second) {
  const a = relativeLuminance(first);
  const b = relativeLuminance(second);
  const [lighter, darker] = a >= b ? [a, b] : [b, a];
  return (lighter + 0.05) / (darker + 0.05);
}

/** The minimum ratio Apple's table asks for, and the row it comes from. */
export function requirement({ size = 17, bold = false, ui = false } = {}) {
  if (ui) return { ratio: 3, rule: 'icons and controls need 3:1 (WCAG 1.4.11, and Apple asks 3:1 for icons)' };
  if (bold) return { ratio: 3, rule: 'bold text at any size needs 3:1 (accessibility.md › Vision)' };
  if (size >= 18) return { ratio: 3, rule: `${size} pt text needs 3:1 (accessibility.md › Vision)` };
  return { ratio: 4.5, rule: `text up to 17 pt needs 4.5:1 (accessibility.md › Vision)` };
}

/** Everything a review needs about one pair. */
export function evaluate(foreground, background, options = {}) {
  const fg = parseHex(foreground);
  const bg = parseHex(background);
  if (bg.a < 1) throw new Error('the background must be opaque; contrast is measured against a surface, not another overlay');

  const effective = composite(fg, bg);
  const ratio = contrastRatio(effective, bg);
  const { ratio: minimum, rule } = requirement(options);

  return {
    foreground,
    background,
    effective: toHex(effective),
    alpha: fg.a,
    ratio,
    minimum,
    rule,
    pass: ratio + 1e-9 >= minimum,
    shortBy: Math.max(0, minimum - ratio),
  };
}

export function toHex({ r, g, b }) {
  const hex = (channel) => channel.toString(16).padStart(2, '0');
  return `#${hex(r)}${hex(g)}${hex(b)}`;
}

/**
 * The closest passing shade, reached by walking the foreground toward black or white. A binary
 * search keeps the move as small as possible, so the fix preserves the intended color.
 */
export function nearestPassing({ foreground, background, options = {}, iterations = 24 }) {
  const bg = parseHex(background);
  const start = parseHex(foreground);
  const minimum = requirement(options).ratio;
  const towardDark = relativeLuminance(bg) > 0.5;
  const end = towardDark ? { r: 0, g: 0, b: 0 } : { r: 255, g: 255, b: 255 };

  const at = (mix) => {
    const pick = (from, to) => Math.round(from + (to - from) * mix);
    return { r: pick(start.r, end.r), g: pick(start.g, end.g), b: pick(start.b, end.b), a: 1 };
  };

  if (contrastRatio(at(1), bg) + 1e-9 < minimum) return null; // even black or white is not enough

  let low = 0; // the starting color, which fails
  let high = 1; // black or white, which passes
  for (let i = 0; i < iterations; i += 1) {
    const middle = (low + high) / 2;
    if (contrastRatio(at(middle), bg) + 1e-9 >= minimum) high = middle;
    else low = middle;
  }

  const color = at(high);
  return { hex: toHex(color), ratio: contrastRatio(color, bg) };
}

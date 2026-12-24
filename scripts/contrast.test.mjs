import assert from 'node:assert/strict';
import test from 'node:test';

import {
  composite,
  contrastRatio,
  evaluate,
  nearestPassing,
  parseHex,
  relativeLuminance,
  requirement,
  toHex,
} from './lib/color.mjs';

test('parseHex reads 3, 4, 6, and 8 digit colors', () => {
  assert.deepEqual(parseHex('#fff'), { r: 255, g: 255, b: 255, a: 1 });
  assert.deepEqual(parseHex('ffffff'), { r: 255, g: 255, b: 255, a: 1 });
  assert.deepEqual(parseHex('#0000'), { r: 0, g: 0, b: 0, a: 0 });
  assert.deepEqual(parseHex('#1C1C1E80'), { r: 28, g: 28, b: 30, a: 128 / 255 });
  assert.throws(() => parseHex('#12345'), /3, 4, 6, or 8/);
  assert.throws(() => parseHex('tomato'), /not a hex color/);
});

test('relative luminance runs from black to white', () => {
  assert.equal(relativeLuminance(parseHex('#000000')), 0);
  assert.equal(relativeLuminance(parseHex('#ffffff')), 1);
});

test('contrast ratio matches published figures', () => {
  const white = parseHex('#ffffff');
  const black = parseHex('#000000');
  assert.equal(contrastRatio(white, black), 21);
  assert.equal(contrastRatio(white, white), 1);
  assert.equal(Number(contrastRatio(parseHex('#767676'), white).toFixed(2)), 4.54);
  assert.equal(Number(contrastRatio(parseHex('#999999'), white).toFixed(2)), 2.85);
  assert.equal(Number(contrastRatio(parseHex('#1c1c1e'), parseHex('#ffffff')).toFixed(2)), 17.01);
});

test('requirement follows the table in accessibility.md', () => {
  assert.equal(requirement({ size: 17 }).ratio, 4.5);
  assert.equal(requirement({ size: 11 }).ratio, 4.5);
  assert.equal(requirement({ size: 18 }).ratio, 3);
  assert.equal(requirement({ size: 13, bold: true }).ratio, 3);
  assert.equal(requirement({ ui: true }).ratio, 3);
  assert.match(requirement({ size: 17 }).rule, /accessibility\.md/);
});

test('translucent foregrounds are composited over the background', () => {
  const mixed = composite(parseHex('#ffffff80'), parseHex('#000000'));
  assert.equal(toHex(mixed), '#808080');
  assert.equal(mixed.a, 1);
});

test('evaluate reports the ratio, the bar, and the shortfall', () => {
  const body = evaluate('#999999', '#ffffff');
  assert.equal(body.pass, false);
  assert.equal(body.minimum, 4.5);
  assert.equal(body.shortBy.toFixed(2), '1.65');

  const heading = evaluate('#767676', '#ffffff', { size: 22 });
  assert.equal(heading.pass, true);
  assert.equal(heading.minimum, 3);

  const tooFaint = evaluate('#999999', '#ffffff', { size: 22 });
  assert.equal(tooFaint.pass, false);
  assert.equal(tooFaint.minimum, 3);

  const translucent = evaluate('#ffffff80', '#1c1c1e', { ui: true });
  assert.equal(translucent.effective, '#8e8e8f');
  assert.equal(translucent.pass, true);

  assert.throws(() => evaluate('#000000', '#ffffff80'), /background must be opaque/);
});

test('nearestPassing moves the color as little as it can', () => {
  const fix = nearestPassing({ foreground: '#999999', background: '#ffffff' });
  assert.ok(fix);
  assert.equal(fix.hex, '#767676');
  assert.ok(fix.ratio >= 4.5);

  const dark = nearestPassing({ foreground: '#4a4a4a', background: '#000000', options: { ui: true } });
  assert.ok(dark);
  assert.ok(dark.ratio >= 3);

  // White text on a mid gray can always pass by going darker or lighter, so this returns a shade.
  const onGray = nearestPassing({ foreground: '#777777', background: '#888888' });
  assert.ok(onGray === null || onGray.ratio >= 4.5);

  const alreadyPassing = nearestPassing({ foreground: '#000000', background: '#ffffff' });
  assert.equal(alreadyPassing.ratio, 21);
});

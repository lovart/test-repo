import test from 'node:test';
import assert from 'node:assert/strict';
import { axis, gradientCss, gradientSvg, parseHex, presets, reverse } from '../build/studio.js';

const sample = { colors: ['#000000', '#FF2244', '#FFFFFF'], angle: 90, mid: 36 };

test('accepts six hex digits and normalizes case', () => {
  assert.equal(parseHex('aabbcc'), '#AABBCC');
  assert.equal(parseHex(' #d122a0 '), '#D122A0');
});

test('rejects invalid and partial values', () => {
  for (const value of ['#abc', '##FF3300', 'hello!', '', 'abcd1234']) {
    assert.equal(parseHex(value), null);
  }
});

test('CSS encodes all three stops, midpoint and direction', () => {
  assert.equal(gradientCss(sample),
    'linear-gradient(90deg, #000000 0%, #FF2244 36%, #FFFFFF 100%)');
});

test('reverse mirrors the stops without mutating its input', () => {
  const once = reverse(sample);
  assert.deepEqual(once.colors, ['#FFFFFF', '#FF2244', '#000000']);
  assert.equal(once.mid, 64);
  assert.equal(sample.colors[0], '#000000');
  assert.deepEqual(reverse(once), sample);
});

test('0 degrees points up and 90 points right', () => {
  assert.deepEqual(axis(0, 1500, 1000), { x1: 750, y1: 1000, x2: 750, y2: 0 });
  assert.deepEqual(axis(90, 1500, 1000), { x1: 0, y1: 500, x2: 1500, y2: 500 });
  assert.deepEqual(axis(360, 1500, 1000), axis(0, 1500, 1000));
});

test('diagonal SVG matches CSS projection on a non-square canvas', () => {
  assert.deepEqual(axis(135, 1500, 1000), { x1: 125, y1: -125, x2: 1375, y2: 1125 });
});

test('the SVG export is self-contained with three stops and no guides', () => {
  const svg = gradientSvg(sample);
  assert.match(svg, /gradientUnits="userSpaceOnUse" x1="0" y1="500" x2="1500" y2="500"/);
  assert.match(svg, /<stop offset="36%" stop-color="#FF2244"/);
  assert.equal(svg.match(/<stop /g).length, 3);
  assert.doesNotMatch(svg, /<script|<image|href=|<circle/);
});

test('all presets have valid colors and distinct output', () => {
  assert.equal(new Set(presets.map(gradientCss)).size, presets.length);
  for (const p of presets) {
    assert.ok(p.colors.every(color => parseHex(color) === color));
    assert.ok(p.mid > 0 && p.mid < 100);
    assert.ok(p.angle >= 0 && p.angle <= 360);
  }
});

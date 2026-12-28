import assert from 'node:assert/strict';
import { mkdir, readFile } from 'node:fs/promises';
import { chromium } from 'playwright-core';
import { serve } from '../scripts/server.mjs';

await mkdir('screenshots', { recursive: true });
const { server, url } = await serve();
let browser;
const errors = [];

async function capture(page, name) {
  await page.evaluate(() => document.fonts.ready);
  assert.equal(await page.evaluate(() =>
    document.documentElement.scrollWidth <= innerWidth), true, name + ' overflows');
  const minWidth = await page.locator('#presets i').evaluateAll(tiles =>
    Math.min(...tiles.map(tile => tile.getBoundingClientRect().width)));
  assert.ok(minWidth >= 40, name + ' preset swatches are too small');
  await page.screenshot({ path: 'screenshots/' + name + '.png', fullPage: true });
  // Also make small image previews available to text-only CI log clients.
  if (process.env.GITHUB_ACTIONS) {
    const preview = await page.screenshot({ type: 'jpeg', quality: 81, fullPage: true });
    console.log('::group::Preview ' + name);
    console.log('LUMA_' + name + '=' + preview.toString('base64'));
    console.log('::endgroup::');
  }
}

function monitor(page) {
  page.setDefaultTimeout(7000);
  page.on('pageerror', e => errors.push(e.message));
  page.on('console', msg => {
    if (msg.type() === 'error') errors.push(msg.text());
  });
}

try {
  assert.equal((await fetch(url + '/not-found')).status, 404);
  const response = await fetch(url);
  assert.equal(response.status, 200);
  assert.match(response.headers.get('content-type'), /text\/html/);
  console.log('PASS HTTP 200 for built page and 404 for unknown path');

  const options = process.env.CHROME_BIN
    ? { executablePath: process.env.CHROME_BIN }
    : { channel: 'chrome' };
  browser = await chromium.launch({ headless: true, ...options });
  console.log('Browser', browser.version());
  const desktop = await browser.newContext({ viewport: { width: 1366, height: 900 } });
  await desktop.grantPermissions(['clipboard-read', 'clipboard-write'], { origin: url });
  const page = await desktop.newPage();
  monitor(page);
  await page.goto(url);
  const css = () => page.locator('#css').innerText();
  const original = await css();
  assert.match(original, /132deg/);
  await capture(page, 'desktop');
  const box = await page.locator('#preview').boundingBox();
  const cx = box.x + box.width / 2, cy = box.y + box.height / 2;
  const drag = async (index, x, y) => {
    const dot = await page.locator('#axis i').nth(index).boundingBox();
    await page.mouse.move(dot.x + dot.width / 2, dot.y + dot.height / 2);
    await page.mouse.down();
    await page.mouse.move(x, y, { steps: 10 });
    await page.mouse.up();
  };
  await drag(2, cx + 125, cy);
  assert.equal(await page.locator('#angle').inputValue(), '90');
  await drag(1, cx, cy);
  assert.equal(await page.locator('#mid').inputValue(), '50');
  await drag(0, cx, cy + 120);
  assert.equal(await page.locator('#angle').inputValue(), '0');
  console.log('PASS all three drag handles update the matching sliders');

  await page.locator('#presets button').nth(1).click();
  assert.match(await css(), /42deg/);
  assert.equal(await page.locator('#name').innerText(), '潮汐');
  await page.locator('#angle').press('ArrowRight');
  await page.locator('#mid').press('ArrowLeft');
  assert.match(await css(), /43deg, #152C83 0%, #358EEE 47%/);
  const hex = page.locator('input[type="text"]').first();
  await hex.fill('ae120f');
  await hex.press('Enter');
  assert.match(await css(), /#AE120F/);
  await hex.fill('bogus');
  await hex.press('Enter');
  assert.equal(await hex.inputValue(), '#AE120F');
  await page.locator('#reverse').click();
  assert.match(await css(), /#ACF7E7 0%, #358EEE 53%, #AE120F 100%/);
  assert.match(await page.locator('#preview').evaluate(e => e.style.backgroundImage), /43deg/);
  console.log('PASS preset, range controls, HEX validation, reversal and preview');

  await page.locator('#copy').click();
  await page.getByText('已复制 CSS', { exact: true }).waitFor();
  assert.equal(await page.evaluate(() => navigator.clipboard.readText()), await css());
  const [download] = await Promise.all([
    page.waitForEvent('download'), page.locator('#download').click()
  ]);
  assert.equal(download.suggestedFilename(), 'luma-43.svg');
  const svg = await readFile(await download.path(), 'utf8');
  const stops = await page.evaluate(source => {
    const doc = new DOMParser().parseFromString(source, 'image/svg+xml');
    if (doc.querySelector('parsererror')) throw new Error('Invalid SVG');
    return Array.from(doc.querySelectorAll('stop'), s =>
      [s.getAttribute('offset'), s.getAttribute('stop-color')]);
  }, svg);
  assert.deepEqual(stops, [['0%', '#ACF7E7'], ['53%', '#358EEE'], ['100%', '#AE120F']]);
  await page.locator('#reset').click();
  assert.equal(await css(), original);
  console.log('PASS clipboard matches CSS, SVG download parses and reset restores preset');
  await desktop.close();

  const phone = await browser.newPage({
    viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true
  });
  monitor(phone);
  await phone.goto(url);
  await phone.locator('#presets button').nth(3).tap();
  assert.equal(await phone.locator('#name').innerText(), '桃雾');
  await phone.locator('#guide').tap();
  assert.equal(await phone.locator('#axis').isVisible(), false);
  await capture(phone, 'mobile');
  await phone.setViewportSize({ width: 320, height: 640 });
  await phone.locator('#reset').tap();
  assert.equal(await phone.locator('#axis').isVisible(), true);
  assert.equal(await phone.evaluate(() => document.documentElement.scrollWidth <= innerWidth), true);
  console.log('PASS touch controls and no horizontal overflow at 390px and 320px');
  await phone.close();

  const offline = await browser.newPage({ offline: true });
  monitor(offline);
  await offline.goto(new URL('../dist/index.html', import.meta.url).href);
  await offline.locator('#reverse').click();
  assert.match(await offline.locator('#css').innerText(), /#FFD197 0%/);
  assert.deepEqual(errors, []);
  console.log('PASS local offline HTML interaction, no console or page errors');
} finally {
  await browser?.close();
  server.close();
}

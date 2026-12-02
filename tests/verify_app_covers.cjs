// Run against a served copy of the homepage: SITE_URL=http://127.0.0.1:8000 node tests/verify_app_covers.cjs
'use strict';
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const os = require('node:os');
const bundled = path.join(os.homedir(), '.cache/codex-runtimes/codex-primary-runtime/dependencies/node/node_modules/playwright');
const {chromium} = require(process.env.KRO_PLAYWRIGHT || (fs.existsSync(bundled) ? bundled : 'playwright'));
const origin = new URL(process.env.SITE_URL || 'http://127.0.0.1:8000').origin;
const evidence = process.env.KRO_REPORT_DIR;

async function open(page, search = '') {
  await page.goto(origin + '/' + search, {waitUntil: 'networkidle'});
  await page.waitForFunction(() => window.KROPrototype?.phone?.getScreenPolygon()?.length);
  await page.evaluate(() => document.fonts.ready);
}

async function choose(page, key) {
  await page.locator('.choose').click();
  await page.locator('.pick-option[data-app="' + key + '"]').click();
  await page.waitForFunction(key => window.KROPrototype.getState().key === key, key);
}

async function orbit(page, key) {
  const button = page.locator('.app-node[data-world="' + key + '"]');
  await button.focus();
  await page.keyboard.press('Enter');
}

async function cover(page, key) {
  await page.waitForFunction(key => {
    const layers = [...document.querySelectorAll('.app-cover')];
    if (!key) return layers.every(el => Number(getComputedStyle(el).opacity) === 0);
    return layers.some(el => el.dataset.app === key && el.classList.contains('is-visible') && Number(getComputedStyle(el).opacity) > .015);
  }, key);
  if (!key) return;
  const layer = page.locator('img.app-cover.is-visible[data-app="' + key + '"]');
  return await layer.evaluate(image => {
    if (!image.complete || image.naturalWidth < 800 || image.naturalWidth <= image.naturalHeight) {
      throw new Error('Selection needs a decoded, landscape cover');
    }
    return image.currentSrc;
  });
}

async function capture(page, title, width) {
  if (!evidence) return;
  await page.evaluate(async () => {
    await Promise.all(document.getAnimations().filter(a => a instanceof CSSTransition && a.transitionProperty === 'opacity').map(a => a.finished.catch(() => {})));
    document.activeElement.blur();
    window.scrollTo(0, 0);
  });
  await page.screenshot({path: path.join(evidence, title + '-' + width + '.png')});
}

async function checkLayout(browser, width) {
  const mobile = width < 700;
  const context = await browser.newContext({viewport: {width, height: mobile ? 844 : 900}, hasTouch: mobile, reducedMotion: mobile ? 'reduce' : 'no-preference'});
  try {
    const page = await context.newPage();
    page.setDefaultTimeout(9000);
    const requests = new Set(), errors = [];
    page.on('request', request => requests.add(request.url()));
    page.on('pageerror', error => errors.push(error.message));
    await open(page);
    assert.equal(await page.locator('.app-node[data-world]').count(), 8);
    await cover(page, null);
    await capture(page, 'original', width);
    const phone = page.locator('.signal-device-rotator');
    await phone.focus();
    await page.keyboard.press('Enter');
    await page.waitForFunction(() => window.KROPrototype.getState().shot === 1);
    await cover(page, null);
    const initialRequests = new Set(requests);

    if (mobile) await choose(page, 'kino');
    else await orbit(page, 'kino');
    const kino = await cover(page, 'kino');
    await capture(page, 'sovietkino', width);
    await page.locator('.lang-toggle').click();
    await page.locator('.studio-language-switch [data-language="he"]').click();
    assert.equal(await page.locator('html').getAttribute('dir'), 'rtl');
    assert.equal(await cover(page, 'kino'), kino);
    const before = await page.evaluate(() => ({shot: window.KROPrototype.getState().shot, yaw: window.KROPrototype.phone.getRotation().yaw}));
    const point = await page.evaluate(() => {
      const points = window.KROPrototype.phone.getScreenPolygon();
      return {x: points.reduce((n, p) => n + p.x, 0) / points.length, y: points.reduce((n, p) => n + p.y, 0) / points.length};
    });
    if (mobile) {
      const duration = await page.locator('.app-cover.is-visible').evaluate(el => getComputedStyle(el).transitionDuration);
      assert.equal(parseFloat(duration), 0, 'Reduced motion skips the cover fade');
      await page.touchscreen.tap(point.x, point.y);
      await page.waitForFunction(shot => window.KROPrototype.getState().shot !== shot, before.shot);
    } else {
      await page.mouse.move(point.x, point.y);
      await page.mouse.down();
      await page.mouse.move(point.x + 35, point.y + 2, {steps: 6});
      await page.mouse.up();
      await page.waitForFunction(yaw => window.KROPrototype.phone.getRotation().yaw !== yaw, before.yaw);
      assert.equal(await page.evaluate(() => window.KROPrototype.getState().shot), before.shot);
    }
    assert.equal(await cover(page, 'kino'), kino);
    await choose(page, 'beer');
    const beer = await cover(page, 'beer');
    await capture(page, 'beer', width);
    assert.notEqual(kino, beer);
    await choose(page, 'tanakh');
    const tanakh = await cover(page, 'tanakh');
    await capture(page, 'tanakh', width);
    await choose(page, 'echo');
    const echo = await cover(page, 'echo');
    await capture(page, 'blabflip', width);
    assert.equal(new Set([kino, beer, tanakh, echo]).size, 4);
    for (const url of [kino, beer, tanakh, echo]) {
      assert.ok(requests.has(url), 'Selected cover is fetched');
      assert.ok(!initialRequests.has(url), 'The original homepage does not fetch cover art');
    }
    for (const noCover of ['half-life', 'dune', 'rap', 'feed']) {
      await choose(page, noCover);
      await cover(page, null);
    }
    await open(page, '?app=kino&lang=en');
    await cover(page, 'kino');
    await open(page, '?app=unknown');
    await cover(page, null);
    assert.deepEqual(errors, []);
    return kino;
  } finally {
    await context.close();
  }
}

async function checkInterrupted(browser, kino) {
  const page = await browser.newPage({reducedMotion: 'reduce'});
  page.setDefaultTimeout(9000);
  try {
    await open(page);
    let releaseCover;
    const resume = new Promise(resolve => { releaseCover = resolve; });
    await page.route(kino, async route => {
      await resume;
      await route.continue();
    }, {times: 1});
    const requested = page.waitForRequest(kino);
    await choose(page, 'kino');
    await requested;
    await choose(page, 'beer');
    const beer = await cover(page, 'beer');
    releaseCover();
    await page.waitForLoadState('networkidle');
    assert.equal(await cover(page, 'beer'), beer, 'A slow cover cannot replace the newer selection');

    await page.route(kino, route => route.abort('failed'));
    await page.reload({waitUntil: 'networkidle'});
    const failed = page.waitForEvent('requestfailed', request => request.url() === kino);
    await choose(page, 'kino');
    await failed;
    await cover(page, null);
    await choose(page, 'beer');
    await cover(page, 'beer');
  } finally {
    await page.close();
  }
}

(async () => {
  if (evidence) fs.mkdirSync(evidence, {recursive: true});
  const executablePath = process.env.KRO_CHROME || (process.platform === 'darwin' ? '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome' : undefined);
  const browser = await chromium.launch({headless: true, executablePath});
  try {
    const kino = await checkLayout(browser, 1440);
    await checkLayout(browser, 390);
    await checkInterrupted(browser, kino);
    console.log('Verified the original homepage, selected artwork, deep links, gestures, late loads and failed images on desktop and mobile.');
  } finally {
    await browser.close();
  }
})().catch(error => {console.error(error); process.exitCode = 1;});

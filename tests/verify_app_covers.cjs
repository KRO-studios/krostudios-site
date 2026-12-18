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
const kinoArtwork = /\/studio\/assets\/kino-covers\/[a-z]+\.webp$/;
const tanakhArtwork = /\/studio\/assets\/tanakh-covers\/(01-david|02-daniel|03-sea|04-lamp|05-tiles)\.webp$/;
const beerArtwork = /\/studio\/assets\/beer-covers\/(01-taproom-friends|02-seaside-lager|03-patio-toast|04-the-window-seat|05-after-hours)\.webp$/;
const blabflipArtwork = /\/studio\/assets\/blabflip-covers\/(01-poker-face|02-echo-chamber|03-ice-disco|04-game-night|05-midnight-snack)\.webp$/;
const artwork = {kino: kinoArtwork, tanakh: tanakhArtwork, beer: beerArtwork, echo: blabflipArtwork};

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
    if (['beer', 'echo'].includes(image.dataset.app) && (image.naturalWidth !== 1920 || image.naturalHeight !== 1080)) {
      throw new Error(image.dataset.app + ' covers must be 1920 × 1080');
    }
    return image.currentSrc;
  });
}

async function nextCover(page, key, previous) {
  await page.waitForFunction(({key, previous}) => {
    const current = document.querySelector('.app-cover.is-visible[data-app="' + key + '"]');
    return current && current.currentSrc !== previous;
  }, {key, previous});
  const url = await cover(page, key);
  assert.match(url, artwork[key]);
  return url;
}

async function checkCycle(page, key, ...cycle) {
  for (let i = cycle.length; i < 5; i++) {
    if (i % 2) await orbit(page, key);
    else await choose(page, key);
    cycle.push(await nextCover(page, key, cycle.at(-1)));
  }
  assert.equal(new Set(cycle).size, 5, key + ' shows all five covers before repeating');
  return cycle;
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
    assert.ok(![...requests].some(url => Object.values(artwork).some(pattern => pattern.test(url))), 'Wait for a choice before downloading any cover');

    if (mobile) await choose(page, 'kino');
    else await orbit(page, 'kino');
    const kino = await nextCover(page, 'kino', '');
    assert.equal([...requests].filter(url => kinoArtwork.test(url)).length, 1, 'Load the chosen image only');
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
    const kinoCycle = await checkCycle(page, 'kino', kino);
    await choose(page, 'beer');
    const beer = await nextCover(page, 'beer', '');
    assert.equal([...requests].filter(url => beerArtwork.test(url)).length, 1, 'Load only the selected Beer Arcade image');
    await capture(page, 'beer', width);
    const beerCycle = await checkCycle(page, 'beer', beer);
    assert.notEqual(kino, beer);
    await choose(page, 'tanakh');
    const tanakh = await nextCover(page, 'tanakh', '');
    assert.equal([...requests].filter(url => tanakhArtwork.test(url)).length, 1, 'Load only the selected Tanakh image');
    await capture(page, 'tanakh', width);
    const tanakhCycle = await checkCycle(page, 'tanakh', tanakh);
    await choose(page, 'echo');
    const echo = await nextCover(page, 'echo', '');
    assert.equal([...requests].filter(url => blabflipArtwork.test(url)).length, 1, 'Load only the selected BlabFlip image');
    await capture(page, 'blabflip', width);
    const echoCycle = await checkCycle(page, 'echo', echo);
    assert.equal(new Set([kino, beer, tanakh, echo]).size, 4);
    for (const url of [kino, beer, tanakh, echo]) {
      assert.ok(requests.has(url), 'Selected cover is fetched');
      assert.ok(!initialRequests.has(url), 'The original homepage does not fetch cover art');
    }
    for (const noCover of ['half-life', 'dune', 'rap', 'feed']) {
      await choose(page, noCover);
      await cover(page, null);
    }
    // The next shuffle can start on any cover except the last one shown.
    for (const [key, cycle] of [['beer', beerCycle], ['echo', echoCycle]]) {
      assert.equal(await page.evaluate(k => window.KROCatalog.apps[k].shuffleCovers, key), true);
      await choose(page, key);
      const first = await nextCover(page, key, cycle.at(-1));
      await open(page, '?app=' + key + '&lang=en');
      const second = await nextCover(page, key, first);
      await checkCycle(page, key, first, second);
    }
    for (const [key, cycle] of [['kino', kinoCycle], ['tanakh', tanakhCycle]]) {
      await choose(page, key);
      assert.equal(await cover(page, key), cycle[0], key + ' restarts after five images');
      await open(page, '?app=' + key + '&lang=en');
      assert.equal(await cover(page, key), cycle[1], key + ' continues the sequence after navigation');
    }
    await open(page, '?app=unknown');
    await cover(page, null);
    assert.deepEqual(errors, []);
  } finally {
    await context.close();
  }
}

async function checkInterrupted(browser, switchApp) {
  const page = await browser.newPage({reducedMotion: 'reduce'});
  page.setDefaultTimeout(9000);
  try {
    await page.addInitScript(() => {
      Object.defineProperty(window, 'localStorage', {get() { throw new Error('Storage disabled'); }});
    });
    await open(page);
    let releaseCover;
    const resume = new Promise(resolve => { releaseCover = resolve; });
    await page.route(kinoArtwork, async route => {
      await resume;
      await route.continue();
    }, {times: 1});
    const requested = page.waitForRequest(kinoArtwork);
    await choose(page, 'kino');
    const slow = (await requested).url();
    const target = switchApp ? 'beer' : 'kino';
    await orbit(page, target);
    const fast = switchApp ? await cover(page, 'beer') : await nextCover(page, 'kino', slow);
    releaseCover();
    await page.waitForFunction(url => [...document.querySelectorAll('.app-cover')]
      .some(image => image.src === url && image.complete && image.naturalWidth), slow);
    assert.equal(await cover(page, target), fast, 'A late cover cannot replace the newer selection');
    if (switchApp) return;
    await choose(page, 'beer');
    const beer = await cover(page, 'beer');
    await page.route(kinoArtwork, route => route.abort('failed'), {times: 1});
    const failed = page.waitForEvent('requestfailed', request => kinoArtwork.test(request.url()));
    await choose(page, 'kino');
    const missing = (await failed).url();
    assert.notEqual(await cover(page, 'kino'), missing, 'Skip one unavailable image');
    await choose(page, 'beer');
    await nextCover(page, 'beer', beer);
    await page.route(kinoArtwork, route => route.abort('failed'));
    await open(page);
    await choose(page, 'kino');
    await page.waitForLoadState('networkidle');
    await cover(page, null);
    await choose(page, 'beer');
    // Without storage a new document starts a fresh shuffle.
    await nextCover(page, 'beer', '');
  } finally {
    await page.close();
  }
}

(async () => {
  if (evidence) fs.mkdirSync(evidence, {recursive: true});
  const executablePath = process.env.KRO_CHROME || (process.platform === 'darwin' ? '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome' : undefined);
  const browser = await chromium.launch({headless: true, executablePath});
  try {
    await checkLayout(browser, 1440);
    await checkLayout(browser, 390);
    await checkInterrupted(browser, true);
    await checkInterrupted(browser, false);
    console.log('Verified all four five-cover cycles, repeat selections, deep links, gestures, disabled storage and interrupted loads.');
  } finally {
    await browser.close();
  }
})().catch(error => {console.error(error); process.exitCode = 1;});

/* Run with node tests/verify_site_analytics.cjs. All page assets are served
   from this checkout and the Google tag is a local stub. */
'use strict';
const assert = require('node:assert/strict');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const bundled = path.join(os.homedir(), '.cache/codex-runtimes/codex-primary-runtime/dependencies/node/node_modules/playwright');
const { chromium } = require(process.env.KRO_PLAYWRIGHT || (fs.existsSync(bundled) ? bundled : 'playwright'));
const root = path.resolve(__dirname, '..');
const origin = 'https://krostudios.com';
const testId = 'G-KROTEST123';
const frameSelector = 'iframe[data-kro-analytics-frame]';
const consent = action => `[data-kro-analytics="${action}"]`;
const contentTypes = {'.html':'text/html', '.js':'application/javascript', '.css':'text/css', '.svg':'image/svg+xml', '.png':'image/png', '.webp':'image/webp', '.jpg':'image/jpeg', '.woff2':'font/woff2', '.json':'application/json', '.webmanifest':'application/manifest+json', '.mp4':'video/mp4'};

async function openSite(browser, measurementId, options = {}) {
  const context = await browser.newContext({ viewport:{width:1440,height:900}, reducedMotion:'reduce', serviceWorkers:'block', ...options });
  const tagRequests = [];
  const scriptErrors = [];
  context.on('weberror', error => scriptErrors.push(error.error().message));
  await context.route('**/*', async route => {
    const url = new URL(route.request().url());
    if (url.origin === origin) {
      let filename = path.resolve(root, '.' + decodeURIComponent(url.pathname));
      if (url.pathname.endsWith('/')) filename = path.join(filename, 'index.html');
      assert.ok(filename.startsWith(root + path.sep));
      let body;
      try { body = await fs.promises.readFile(filename); }
      catch (error) {
        if (!['ENOENT','EISDIR'].includes(error.code)) throw error;
        return route.fulfill({status:404, body:''});
      }
      if (url.pathname === '/studio/site-analytics.js') {
        const source = body.toString();
        const config = /const measurementId = ['"][^'"]*['"];/;
        assert.match(source, config, 'Test injection must replace the real stream configuration');
        body = source.replace(config, `const measurementId = '${measurementId}';`);
      }
      return route.fulfill({body, contentType:contentTypes[path.extname(filename)] || 'application/octet-stream'});
    }
    if (url.hostname === 'www.googletagmanager.com' && url.pathname === '/gtag/js') {
      assert.equal(url.searchParams.get('id'), testId);
      assert.ok(route.request().frame().parentFrame(), 'Only the analytics frame may load Google code');
      tagRequests.push(url.href);
      return route.fulfill({contentType:'application/javascript', body:'window.kroTestTagLoaded = true;'});
    }
    if (url.hostname.endsWith('.google-analytics.com') || url.hostname.endsWith('.googletagmanager.com')) {
      tagRequests.push(url.href);
    }
    // Store links open real popups, whose destination is fulfilled locally.
    if (route.request().isNavigationRequest()) return route.fulfill({contentType:'text/html', body:'<!doctype html><title>Store</title>'});
    return route.abort();
  });
  const page = await context.newPage();
  page.setDefaultTimeout(6000);
  return {page, context, tagRequests, scriptErrors};
}

async function waitForTag(page) {
  await page.waitForFunction(selector => document.querySelector(selector)?.contentWindow?.kroTestTagLoaded, frameSelector);
  assert.equal(await page.evaluate(() => !!window.kroTestTagLoaded || !!window.dataLayer), false,
    'No Google code or command queue is present in the page being measured');
}

const commands = page => page.evaluate(selector => {
  const frame = document.querySelector(selector);
  return Array.from(frame?.contentWindow?.dataLayer || [], command => Array.from(command));
}, frameSelector);
const events = async (page, name) => (await commands(page)).filter(c => c[0] === 'event' && c[1] === name).map(c => c[2]);
const appReady = (page, key) => page.waitForFunction(key => window.KROPrototype?.getState().key === key, key);

async function clickBadge(page, selector) {
  const popup = page.waitForEvent('popup');
  await page.locator(selector).click();
  await (await popup).close();
}

async function consentChecks(browser) {
  const dormant = await openSite(browser, '');
  await dormant.page.goto(origin);
  assert.equal(await dormant.page.locator(consent('allow')).count(), 0);
  assert.equal(await dormant.page.locator(frameSelector).count(), 0);
  assert.deepEqual(dormant.tagRequests, []);
  assert.deepEqual(await commands(dormant.page), []);
  await dormant.context.close();
  for (const lang of ['en','he','ru']) {
    const {page, context, tagRequests} = await openSite(browser, testId, {viewport:{width:320,height:568}, hasTouch:true, isMobile:true});
    await page.goto(origin + '/?lang=' + lang);
    await page.waitForFunction(lang => document.querySelector('.kro-analytics')?.lang === lang, lang);
    await appReady(page, 'kino');
    await page.evaluate(() => document.fonts.ready);
    // Check before any click can scroll a clipped button into view.
    for (const [width,height] of [[1366,768],[768,1024],[390,844],[375,667],[568,320],[320,568]]) {
      await page.setViewportSize({width,height});
      for (const selector of [consent('allow'),consent('deny'),'.lang-toggle','.store-web','.store-ios','.store-play']) {
        const visible = await page.locator(selector).evaluate(el => {
          const box = el.getBoundingClientRect();
          return box.width >= 44 && box.height >= 44 && box.left >= 0 && box.right <= innerWidth &&
            box.top >= 0 && box.bottom <= innerHeight &&
            el.contains(document.elementFromPoint(box.x + box.width / 2, box.y + box.height / 2));
        });
        assert.ok(visible, `${lang} ${width}×${height}: ${selector} must be usable with the consent prompt open`);
      }
      const phone = await page.locator('.phone-host').boundingBox();
      assert.ok(phone?.width > 0 && phone.height > 0, 'The phone must retain space in the scene');
    }
    assert.deepEqual(tagRequests, []);
    assert.equal(await page.locator(frameSelector).count(), 0);
    await page.locator(consent('deny')).tap();
    await page.reload();
    await appReady(page, 'kino');
    assert.equal(await page.locator(consent('allow')).isVisible(), false);
    assert.deepEqual(await commands(page), []);
    assert.deepEqual(tagRequests, []);
    await context.close();
  }
}

async function reportingChecks(browser) {
  const {page, context, tagRequests, scriptErrors} = await openSite(browser, testId);
  await page.goto(origin + '/index.html?private=secret-test#private', {referer:'https://example.com/source?private=secret-test'});
  await page.locator(consent('allow')).click();
  await waitForTag(page);
  const init = (await commands(page)).find(c => c[0] === 'config' && c[1] === testId);
  assert.equal(init?.[2]?.send_page_view, false, 'Manual pageview is the sole initial pageview');
  const [first] = await events(page, 'page_view');
  assert.equal(first.page_location, origin + '/');
  assert.equal(first.page_referrer, 'https://example.com');
  assert.ok(!JSON.stringify(await commands(page)).includes('secret-test'));
  assert.ok(!await page.locator(frameSelector).evaluate(frame =>
    [frame.contentWindow.location.href, frame.contentDocument.referrer].some(value => value.includes('secret-test'))),
    'The Google tag document has no access to query strings through its location or referrer');
  await page.locator('button[data-world="dune"]').click();
  await appReady(page, 'dune');
  await page.locator('.choose').click();
  await page.locator('.pick-option[data-app="tanakh"]').click();
  await appReady(page, 'tanakh');
  await page.locator('.signal-device-rotator').focus();
  await page.keyboard.press('Enter');
  await page.evaluate(() => history.replaceState(null,'','/?app=tanakh&shot=2&lang=he'));
  assert.equal(await page.locator(frameSelector).evaluate(frame => frame.contentWindow.location.search + frame.contentWindow.location.hash), '',
    'Parent app and screenshot updates never reach the Google tag document URL');
  assert.deepEqual((await events(page, 'app_select')).map(e => [e.app_id, e.app_name, e.selection_source]), [
    ['dune','Dune 2 Tanks','orbit'], ['tanakh','Tanakh Quiz','picker']
  ]);
  await clickBadge(page, '.store-play');
  await clickBadge(page, '.store-ios');
  await page.locator('.choose').click();
  await clickBadge(page, '.publisher-play');
  await clickBadge(page, '.publisher-ios');
  assert.deepEqual((await events(page,'store_click')).map(e => [e.app_id,e.store,e.link_scope]), [
    ['tanakh','google_play','app'], ['tanakh','app_store','app'], ['studio','google_play','publisher'], ['studio','app_store','publisher']
  ]);
  assert.equal((await events(page,'page_view')).length, 1, 'Home interactions do not create additional document views');
  const content = [
    '/sovietkino/', '/tanakh-quiz/', '/blabflip.html', '/chidon-hatanach.html', '/psukim-mefursamim.html',
    '/privacy.html', '/blabflip-privacy.html', '/blabflip-support.html', '/sovietkino-delete-account.html',
    '/sovietkino-privacy.html', '/skein-finch/privacy.html', '/skein-finch/support.html', '/concepts/', '/prague/', '/shishi-bashvilim-site/'
  ];
  for (const pathname of content) {
    await page.goto(origin + pathname + '?private=secret-test');
    await waitForTag(page);
    assert.deepEqual((await events(page,'page_view')).map(e => e.page_location), [origin + pathname]);
  }
  const otherTab = await context.newPage();
  await otherTab.goto(origin);
  await waitForTag(otherTab);
  await page.locator(consent('settings')).click();
  await page.locator(consent('deny')).click();
  await page.locator(frameSelector).waitFor({state:'detached'});
  await otherTab.locator(frameSelector).waitFor({state:'detached'});
  await otherTab.locator('button[data-world="echo"]').click();
  await appReady(otherTab, 'echo');
  assert.deepEqual(await events(otherTab,'app_select'), []);
  const beforeReload = tagRequests.length;
  await otherTab.reload();
  assert.deepEqual(await commands(otherTab), []);
  assert.equal(tagRequests.length, beforeReload);
  await otherTab.locator(consent('settings')).click();
  await otherTab.locator(consent('allow')).click();
  await waitForTag(otherTab);
  await waitForTag(page);
  assert.deepEqual(await events(page, 'page_view'), [], 'A previously counted document stays counted once after regrant');
  assert.deepEqual((await events(otherTab, 'page_view')).map(e => e.page_location), [origin + '/']);
  assert.deepEqual(await events(otherTab, 'app_select'), [], 'Regrant starts a fresh frame with no denied clicks');
  assert.deepEqual(scriptErrors, []);
  await context.close();
}

(async () => {
  const executablePath = process.env.KRO_CHROME || (process.platform === 'darwin' ? '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome' : undefined);
  const browser = await chromium.launch({headless:true, executablePath, args:['--disable-background-networking','--host-resolver-rules=MAP * ~NOTFOUND']});
  try {
    await consentChecks(browser);
    await reportingChecks(browser);
    console.log('Verified consent, 16 canonical page views, homepage selections, store clicks and withdrawal using an isolated test tag.');
  } finally { await browser.close(); }
})().catch(error => { console.error(error); process.exitCode = 1; });

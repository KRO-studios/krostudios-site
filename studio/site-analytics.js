/* One consented page view per real document, including the studio homepage. */
(() => {
  'use strict';
  // The public Web stream ID belongs to the KRO Studios Analytics account.
  const measurementId = 'G-M5V0BHDEQW';
  if (!/^G-[A-Z0-9]+$/.test(measurementId) ||
      !['https://krostudios.com', 'https://www.krostudios.com'].includes(location.origin)) return;

  const preferenceKey = 'kro-site-analytics-v1';
  const disableKey = 'ga-disable-' + measurementId;
  const cookiePrefix = 'krostudio';
  const messages = {
    en: {text: 'May KRO Studios use Google Analytics cookies to count page visits, app selections and store clicks?', allow: 'Allow', deny: 'Decline', settings: 'Analytics settings'},
    he: {text: 'האם לאפשר ל־KRO Studios להשתמש בקובצי Cookie של Google Analytics כדי לספור ביקורים בדפים, בחירת אפליקציות ולחיצות על קישורים לחנויות?', allow: 'אישור', deny: 'סירוב', settings: 'הגדרות ניתוח שימוש'},
    ru: {text: 'Разрешить KRO Studios использовать файлы cookie Google Аналитики для подсчёта посещений страниц, выбора приложений и переходов в магазины?', allow: 'Разрешить', deny: 'Отклонить', settings: 'Настройки аналитики'}
  };
  const appNames = {kino:'SovietKino', echo:'BlabFlip', tanakh:'Tanakh Quiz', 'half-life':'Half Life Monsters', dune:'Dune 2 Tanks', rap:'Rap Quiz', beer:'Guess The Beer', feed:'Накорми Кирюшу', studio:'KRO Studios'};
  const listings = new Map([
    ['6812753192','kino'], ['6797598421','tanakh'],
    ['com.krostudios.sovietkino','kino'], ['com.krostudios.blabflip','echo'],
    ['com.krostudios.tanakh_quiz','tanakh'], ['com.halflife.halflifequizvalvetrivia','half-life'],
    ['com.dunetanks.dunetanks','dune'], ['com.hiphoprap.guessrapperhiphop','rap'],
    ['com.beer.beergameguessthebeer','beer'], ['com.krostudios.feedkirusha','feed']
  ]);

  function readPreference() {
    try { return localStorage.getItem(preferenceKey); }
    catch { return null; }
  }
  function pageURL(url) {
    return url.origin + url.pathname.replace(/\/index\.html$/, '/');
  }
  function referrer() {
    if (!document.referrer) return '';
    const source = new URL(document.referrer);
    if (!['https:', 'http:'].includes(source.protocol)) return '';
    return source.origin === location.origin ? pageURL(source) : source.origin;
  }
  const pageDetails = {
    page_location: pageURL(new URL(location.href)),
    page_referrer: referrer(),
    page_title: document.title
  };
  let preference = readPreference();
  let frame = null;
  let ready = false;
  const pending = [];
  let pageCounted = false;

  function send(name, fields = {}) {
    if (preference !== 'allow') return;
    const event = {name, fields};
    if (ready) frame.contentWindow.postMessage({type:'kro.analytics.event', event}, location.origin);
    else pending.push(event);
  }
  function applyPreference() {
    const allowed = preference === 'allow';
    window[disableKey] = !allowed;
    if (!allowed) {
      if (frame) {
        frame.contentWindow[disableKey] = true;
        frame.remove();
        frame = null;
      }
      ready = false;
      pending.length = 0;
      return;
    }
    if (frame) return;
    // Google observes this empty document. Only the chosen events cross over
    // from the actual page, where galleries, forms and private links live.
    const child = document.createElement('iframe');
    child.width = '1';
    child.height = '1';
    child.tabIndex = -1;
    child.title = 'Website analytics';
    child.setAttribute('aria-hidden', 'true');
    child.setAttribute('data-kro-analytics-frame', '');
    child.referrerPolicy = 'no-referrer';
    child.src = '/studio/analytics-frame.html';
    child.addEventListener('load', () => {
      if (frame !== child || preference !== 'allow') return;
      if (!pageCounted) pending.unshift({name:'page_view', fields:{}});
      child.contentWindow.postMessage({
        type:'kro.analytics.start', measurementId, pageDetails, cookiePrefix, events:pending.splice(0)
      }, location.origin);
      ready = true;
      pageCounted = true;
    }, {once:true});
    frame = child;
    document.body.append(child);
  }
  function forgetCookies() {
    for (const cookie of document.cookie.split(';')) {
      const name = cookie.split('=')[0].trim();
      if (!name.startsWith(cookiePrefix + '_')) continue;
      for (const domain of ['', '; Domain=krostudios.com']) {
        document.cookie = name + '=; Max-Age=0; Path=/; SameSite=Lax; Secure' + domain;
      }
    }
  }

  const sheet = document.createElement('link');
  sheet.rel = 'stylesheet';
  sheet.href = '/studio/site-analytics.css';
  document.head.append(sheet);
  const aside = document.createElement('aside');
  aside.className = 'kro-analytics';
  aside.innerHTML = '<div class="kro-analytics-panel"><p></p><div class="kro-analytics-actions"><button type="button" data-kro-analytics="allow"></button><button type="button" data-kro-analytics="deny"></button></div></div><button type="button" data-kro-analytics="settings"></button>';
  const panel = aside.firstElementChild;
  const settings = aside.lastElementChild;
  function translate() {
    const lang = document.documentElement.lang.split('-')[0];
    const copy = Object.hasOwn(messages, lang) ? messages[lang] : messages.en;
    aside.lang = Object.hasOwn(messages, lang) ? lang : 'en';
    aside.dir = lang === 'he' ? 'rtl' : 'ltr';
    aside.setAttribute('aria-label', copy.settings);
    panel.querySelector('p').textContent = copy.text;
    for (const button of aside.querySelectorAll('button')) button.textContent = copy[button.dataset.kroAnalytics];
  }
  function showChoices(open) {
    panel.hidden = !open;
    settings.hidden = open;
    if (open && aside.isConnected) return;
    if (open) document.body.prepend(aside);
    else document.body.append(aside);
  }
  function restoreChoice(value, focus = false) {
    const withdrawing = preference === 'allow' && value !== 'allow';
    preference = value;
    applyPreference();
    if (withdrawing) forgetCookies();
    showChoices(value !== 'allow' && value !== 'deny');
    if (focus) settings.focus({preventScroll:true});
  }
  aside.addEventListener('click', event => {
    const action = event.target.closest('button')?.dataset.kroAnalytics;
    if (action === 'settings') {
      showChoices(true);
      panel.querySelector('button').focus();
    } else if (action === 'allow' || action === 'deny') {
      try { localStorage.setItem(preferenceKey, action); } catch { /* Use this choice for the current document. */ }
      restoreChoice(action, true);
    }
  });
  window.addEventListener('storage', event => {
    if (event.key === preferenceKey || event.key === null) restoreChoice(readPreference());
  });
  window.addEventListener('pageshow', event => {
    if (event.persisted) restoreChoice(readPreference());
  });
  new MutationObserver(translate).observe(document.documentElement, {attributes:true, attributeFilter:['lang']});
  translate();
  restoreChoice(preference);

  function storeDestination(url) {
    if (url.protocol !== 'https:') return;
    const apple = url.hostname === 'apps.apple.com';
    if (!apple && url.hostname !== 'play.google.com') return;
    const store = apple ? 'app_store' : 'google_play';
    let app;
    const publisher = apple
      ? /\/developer\/[^/]+\/id6797598423\/?$/.test(url.pathname)
      : url.pathname === '/store/apps/dev' && url.searchParams.get('id') === '5253822086520008985';
    if (publisher) {
      app = 'studio';
    } else if (apple && /\/app\//.test(url.pathname)) {
      app = listings.get(/\/id(\d+)\/?$/.exec(url.pathname)?.[1]);
    } else if (!apple && url.pathname === '/store/apps/details') {
      app = listings.get(url.searchParams.get('id'));
    }
    if (app) return {store, app_id:app, app_name:appNames[app], link_scope:app === 'studio' ? 'publisher' : 'app'};
  }
  function recordActivation(event) {
    if (preference !== 'allow' || !(event.target instanceof Element)) return;
    const link = event.target.closest('a[href]');
    if (link) {
      let url;
      try { url = new URL(link.getAttribute('href'), document.baseURI); }
      catch { return; }
      const destination = storeDestination(url);
      if (destination) send('store_click', destination);
      return;
    }
    const button = event.target.closest('#studio-home .world-index button[data-world], #studio-home .pick-option[data-app]');
    if (!button) return;
    const app = button.dataset.world || button.dataset.app;
    if (Object.hasOwn(appNames, app)) send('app_select', {
      app_id:app, app_name:appNames[app], selection_source:button.dataset.world ? 'orbit' : 'picker'
    });
  }
  document.addEventListener('click', recordActivation, true);
  document.addEventListener('auxclick', event => {
    if (event.button === 1 && event.target.closest?.('a[href]')) recordActivation(event);
  }, true);
})();

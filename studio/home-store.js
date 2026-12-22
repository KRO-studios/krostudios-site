/* Connect the studio's app picker and store badges to the interactive phone. */
(() => {
  'use strict';
  const home = document.getElementById('studio-home');
  const catalog = window.KROCatalog, preview = window.KROPrototype, i18n = window.KROHomeI18n;
  if (!home || !catalog || !preview || !i18n) return;
  const get = selector => home.querySelector(selector);
  const stage = get('.prototype'), chooser = get('.choose'), picker = get('.picker');
  const languages = get('.studio-language-switch'), langButton = get('.lang-toggle');
  const phone = get('.phone-host'), orbit = get('.world-index'), dock = get('.store-dock'), scrim = get('.scrim');
  const tip = get('.gesture-tip'), website = get('.store-web'), apple = get('.store-ios'), play = get('.store-play');
  const publisherApple = get('.publisher-ios'), publisherPlay = get('.publisher-play');
  const options = new Map();
  const coverLayer = get('.app-covers');
  const nextCover = new Map();
  const coverHistory = new Map();
  let selectedCover = null;

  function shuffledCover(key, urls) {
    const storageKey = 'kro-studio-cover-history-' + key;
    if (!coverHistory.has(key)) {
      let saved;
      try { saved = JSON.parse(localStorage.getItem(storageKey)); } catch { /* Storage is optional. */ }
      coverHistory.set(key, Array.isArray(saved) ? saved.filter(url => urls.includes(url)) : []);
    }
    const seen = coverHistory.get(key);
    const previous = seen.at(-1);
    // Start a new round only after every cover has appeared. Keep the last one out of its first draw.
    if (seen.length >= urls.length) seen.length = 0;
    const choices = urls.filter(url => url !== previous && !seen.includes(url));
    const url = choices[Math.floor(Math.random() * choices.length)];
    seen.push(url);
    try { localStorage.setItem(storageKey, JSON.stringify(seen)); } catch { /* Continue in this tab. */ }
    return url;
  }

  function coverForChoice(key, urls) {
    if (urls.length < 2) return urls[0];
    if (catalog.apps[key].shuffleCovers) return shuffledCover(key, urls);
    const storageKey = 'kro-studio-next-cover-' + key;
    if (!nextCover.has(key)) {
      let saved;
      try { saved = localStorage.getItem(storageKey); } catch { /* Storage is optional. */ }
      const index = urls.indexOf(saved);
      nextCover.set(key, index < 0 ? Math.floor(Math.random() * urls.length) : index);
    }
    const index = nextCover.get(key);
    const next = (index + 1) % urls.length;
    nextCover.set(key, next);
    try { localStorage.setItem(storageKey, urls[next]); } catch { /* Keep cycling in this tab. */ }
    return urls[index];
  }

  function revealCover(target) {
    for (const image of coverLayer.children) {
      image.classList.toggle('is-visible', image === target);
    }
  }

  function showCover(key, attempts = 0) {
    if (!coverLayer) return;
    const urls = Object.hasOwn(catalog.apps, key) ? catalog.apps[key].coverUrls : [];
    if (!urls.length || attempts >= urls.length) {
      selectedCover = null;
      revealCover(null);
      return;
    }
    const url = coverForChoice(key, urls);
    // Keep the previous photo visible while another one for this app loads.
    if (selectedCover?.dataset.app !== key) revealCover(null);
    const existing = Array.from(coverLayer.children).find(image => image.getAttribute('src') === url);
    if (existing) {
      selectedCover = existing;
      if (existing.complete && existing.naturalWidth) revealCover(existing);
      return;
    }
    const image = new Image();
    selectedCover = image;
    image.className = 'app-cover';
    image.dataset.app = key;
    image.alt = '';
    image.decoding = 'async';
    image.draggable = false;
    image.onload = () => {
      if (selectedCover === image) revealCover(image);
    };
    image.onerror = () => {
      image.remove();
      if (selectedCover === image) showCover(key, attempts + 1);
    };
    coverLayer.append(image);
    image.src = url;
  }
  // Keep studio colors until an explicit choice, including on the first phone tap.
  function showScene(key, instant = false) {
    preview.field?.setPalette?.(key, instant);
    showCover(key);
  }
  const restoreScene = () => showScene(new URLSearchParams(location.search).get('app'), true);
  stage.addEventListener('kro:appchoice',event => showScene(event.detail.key));
  window.addEventListener('popstate',restoreScene);
  restoreScene();

  const words = {
    en: {
      choose: 'Choose an app', close: 'Close', language: 'Language', code: 'ENG', hint: 'Drag to turn · Tap for next screen',
      apple: 'Download on the App Store', play: 'Get it on Google Play', site: 'Visit app website',
      more: 'More from KRO Studios', browse: 'Browse all KRO Studios apps', download: 'Download', screen: 'Screenshot',
      kinoDemo: 'Try 3 film clues',
      kinds: {kino: 'Soviet film clues, Russian word answers', echo: 'Reverse-voice game · 18+', tanakh: 'Hebrew Bible trivia', 'half-life': 'Creature quiz', dune: 'Strategy trivia', rap: 'Hip-hop trivia', beer: 'Beer label quiz', feed: 'Arcade game'}
    },
    he: {
      choose: 'בחרו אפליקציה', close: 'סגירה', language: 'שפה', code: 'HEB', hint: 'גררו לסיבוב · הקישו למסך הבא',
      apple: 'הורדה מה-App Store', play: 'הורדה מ-Google Play', site: 'לאתר האפליקציה',
      more: 'עוד מ־KRO Studios', browse: 'כל האפליקציות של KRO Studios', download: 'הורדה', screen: 'צילום מסך',
      kinoDemo: 'נסו 3 חידות קולנוע',
      kinds: {kino: 'קולנוע סובייטי בחידות מילים ברוסית', echo: 'משחק קול הפוך · 18+', tanakh: 'חידון תנ״ך בעברית', 'half-life': 'חידון יצורים', dune: 'טריוויה על משחק אסטרטגיה', rap: 'טריוויה על היפ הופ', beer: 'חידון תוויות בירה', feed: 'משחק ארקייד'}
    },
    ru: {
      choose: 'Выбрать приложение', close: 'Закрыть', language: 'Язык', code: 'RUS', hint: 'Тяните для поворота · Касание сменит экран',
      apple: 'Загрузить в App Store', play: 'Скачать в Google Play', site: 'Сайт приложения',
      more: 'Другие приложения KRO Studios', browse: 'Все приложения KRO Studios', download: 'Скачать', screen: 'Скриншот',
      kinoDemo: 'Сыграть 3 вопроса',
      kinds: {kino: 'Угадайте слово по советскому кино · На русском', echo: 'Игра с голосом · 18+', tanakh: 'Викторина о Танахе', 'half-life': 'Викторина о существах', dune: 'Викторина о стратегии', rap: 'Хип-хоп-викторина', beer: 'Викторина о пиве', feed: 'Аркада'}
    }
  };
  for (const key of catalog.order) {
    const app = catalog.apps[key], option = document.createElement('button');
    option.type = 'button';
    option.className = 'pick-option';
    option.dataset.app = key;
    const image = document.createElement('img');
    image.alt = '';
    image.src = app.icon;
    image.draggable = false;
    const label = document.createElement('span');
    label.lang = key === 'feed' ? 'ru' : 'en';
    label.dir = 'ltr';
    label.textContent = app.title;
    option.append(image,label);
    get('.pick-grid').append(option);
    options.set(key,option);
  }
  function bind(link, url, label) {
    link.hidden = !url;
    if (url) { link.href = url; link.setAttribute('aria-label',label); }
    else { link.removeAttribute('href'); link.removeAttribute('aria-label'); }
  }
  function setBadgeArtwork(links, file, alt) {
    const path = 'studio/assets/store-badges/' + file;
    for (const link of links) {
      const image = link.firstElementChild;
      if (image.getAttribute('src') !== path) image.src = path;
      image.alt = alt;
    }
  }
  function updateAvailability() {
    orbit.inert = phone.inert = !picker.hidden;
    dock.inert = !picker.hidden || Boolean(stage.dataset.pendingApp);
  }
  function render() {
    const lang = i18n.getLanguage(), t = words[lang], {key,shot} = preview.getState();
    const app = catalog.apps[key];
    for (const [id,option] of options) option.setAttribute('aria-pressed',String(id === (stage.dataset.pendingApp || key)));
    const title = get('.current-name');
    if (key === 'kino') {
      if (!title.firstElementChild) {
        const link = document.createElement('a');
        link.href = app.websiteUrl;
        link.textContent = app.title;
        title.replaceChildren(link);
      }
      title.firstElementChild.setAttribute('aria-label', app.title + ' · ' + t.site);
    } else {
      title.textContent = app.title;
    }
    get('.current-name').lang = key === 'feed' ? 'ru' : 'en';
    get('.current-kind').textContent = t.kinds[key] || app.category;
    get('.caption-icon img').src = app.icon;
    const dockAction = app.appStoreUrl || app.googlePlayUrl ? t.download : t.site;
    dock.setAttribute('aria-label',dockAction + ' · ' + app.title);
    const siteLabel = key === 'kino' ? t.kinoDemo : t.site;
    const siteUrl = key === 'kino' ? app.websiteUrl + '#try' : app.websiteUrl;
    bind(website,siteUrl,app.title + ' · ' + siteLabel);
    bind(apple,app.appStoreUrl,app.title + ' · ' + t.apple);
    bind(play,app.googlePlayUrl,app.title + ' · ' + t.play);
    website.firstElementChild.textContent = siteLabel;
    setBadgeArtwork([apple,publisherApple], 'apple-'+lang+'.svg', t.apple);
    setBadgeArtwork([play,publisherPlay], 'play-'+lang+'.webp', t.play);
    chooser.querySelector('span').textContent = get('.picker h2').textContent = t.choose;
    get('.close-picker').setAttribute('aria-label',t.close);
    get('.publishers strong').textContent = t.more;
    publisherApple.setAttribute('aria-label', t.browse+' · App Store');
    publisherPlay.setAttribute('aria-label', t.browse+' · Google Play');
    langButton.querySelector('span').textContent = t.code;
    langButton.setAttribute('aria-label',t.language+' · '+t.code);
    tip.textContent = t.hint;
    const count = get('.shot-count');
    count.textContent = (shot+1)+' / '+app.shots.length;
    count.setAttribute('aria-label',t.screen+' '+count.textContent);
    updateAvailability();
  }
  function fitPicker() {
    if (!picker.hidden) picker.style.maxHeight = (stage.getBoundingClientRect().bottom - chooser.getBoundingClientRect().bottom - 16) + 'px';
  }
  const layout = new ResizeObserver(fitPicker);
  layout.observe(stage);
  layout.observe(get('.hero-copy'));
  function setPicker(open, restoreFocus = false) {
    picker.hidden = !open;
    scrim.hidden = !open;
    chooser.setAttribute('aria-expanded',String(open));
    updateAvailability();
    if (open) {
      fitPicker();
      setLanguageMenu(false);
      options.get(stage.dataset.pendingApp || preview.getState().key).focus({preventScroll:true});
    } else if (restoreFocus) chooser.focus({preventScroll:true});
  }
  function setLanguageMenu(open, restoreFocus = false) {
    languages.hidden = !open;
    langButton.setAttribute('aria-expanded',String(open));
    if (open) {
      setPicker(false);
      languages.querySelector('[aria-pressed="true"]').focus({preventScroll:true});
    } else if (restoreFocus) langButton.focus({preventScroll:true});
  }
  function center(element) {
    const rect = element.getBoundingClientRect();
    return {clientX:rect.left+rect.width/2,clientY:rect.top+rect.height/2};
  }
  chooser.addEventListener('click',()=>setPicker(picker.hidden));
  get('.close-picker').addEventListener('click',()=>setPicker(false,true));
  scrim.addEventListener('click',()=>setPicker(false,true));
  get('.pick-grid').addEventListener('click',event=>{
    const option = event.target.closest('.pick-option');
    if (!option) return;
    let origin = center(option.querySelector('img'));
    const target = phone.getBoundingClientRect();
    if (origin.clientX >= target.left && origin.clientX <= target.right && origin.clientY >= target.top && origin.clientY <= target.bottom) origin = center(chooser);
    setPicker(false,true);
    preview.previewFrom(option.dataset.app,origin);
  });
  langButton.addEventListener('click',()=>setLanguageMenu(languages.hidden));
  languages.addEventListener('click',event=>{
    if (event.target.closest('[data-language]')) setLanguageMenu(false,true);
  });
  document.addEventListener('keydown',event=>{
    if (event.key !== 'Escape') return;
    if (!picker.hidden) setPicker(false,true);
    else if (!languages.hidden) setLanguageMenu(false,true);
  });
  const pickerWrap = get('.choose-wrap'), languageWrap = get('.language');
  function dismissOutside(target) {
    if (!picker.hidden && !pickerWrap.contains(target) && target !== scrim) setPicker(false);
    if (!languages.hidden && !languageWrap.contains(target)) setLanguageMenu(false);
  }
  document.addEventListener('pointerdown',event=>dismissOutside(event.target));
  document.addEventListener('focusin',event=>dismissOutside(event.target));
  for (const event of ['kro:languagechange','kro:previewrequest','kro:appchange']) stage.addEventListener(event,render);
  stage.addEventListener('kro:screenadvance',()=>{tip.hidden = true;});
  render();
  get('.tip-row').hidden = false;
  pickerWrap.hidden = langButton.hidden = false;
})();

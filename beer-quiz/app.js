'use strict';
(() => {
  const base = document.body.dataset.base || './';
  const catalog = JSON.parse(document.getElementById('catalog-data').textContent).beers;
  const byId = new Map(catalog.map(beer => [beer.id, beer]));
  const dialog = document.getElementById('beer-dialog');
  const esc = value => String(value).replace(/[&<>"']/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
  const abv = beer => beer.abvPercent == null ? 'Not verified' : `${beer.abvPercent.toFixed(1)}%`;
  const storeButtons = [...document.querySelectorAll('[data-store="hero"],[data-store="hero-ios"],[data-store="beer-profile"],[data-store="beer-profile-ios"]')];

  function popupGameLinks(beer) {
    const links = document.createElement('div');
    links.className = 'actions';
    for (const original of storeButtons) {
      const link = original.cloneNode(true);
      const ios = original.dataset.store.endsWith('-ios');
      link.dataset.store = ios ? 'beer-popup-ios' : 'beer-popup';
      link.dataset.beer = beer.id;
      if (!ios) {
        const url = new URL(original.href);
        const campaign = new URLSearchParams(url.searchParams.get('referrer'));
        campaign.set('utm_content', beer.id);
        url.searchParams.set('referrer', campaign);
        link.href = url.href;
        link.textContent = 'Get it on Google Play ↗';
      }
      links.append(link);
    }
    if (!links.children.length) {
      const link = document.createElement('a');
      link.className = 'btn';
      link.href = base + '#sample-quiz';
      link.textContent = 'Play the three-bottle quiz →';
      link.addEventListener('click', () => dialog.close());
      links.append(link);
    }
    return links;
  }

  document.querySelectorAll('[data-quick]').forEach(button => button.addEventListener('click', () => {
    const beer = byId.get(button.dataset.quick);
    dialog.querySelector('[data-detail]').innerHTML = `<div class="detail-head"><img src="${base}media/${beer.id}.webp" alt="${esc(beer.name)} bottle"><div><div class="eyebrow">Behind the bottle</div><h2 id="dialog-title">${esc(beer.name)}</h2><p class="small">${esc(beer.style)}</p></div></div><p>${esc(beer.fact)}</p><dl class="detail-facts"><div><dt>Brand origin</dt><dd>${esc(beer.country)}</dd></div><div><dt>Alcohol by volume</dt><dd>${abv(beer)}</dd></div></dl><p class="small">${beer.abvPercent == null ? 'We have not verified an exact product ABV yet.' : esc(beer.abvMarket) + '. Strength can vary by market and variant; check the bottle label.'}</p><div class="sources"><a href="${esc(beer.sourceUrl)}" target="_blank" rel="noopener">Fact source ↗</a>${beer.abvSourceUrl ? `<a href="${esc(beer.abvSourceUrl)}" target="_blank" rel="noopener">ABV source ↗</a>` : ''}</div><div class="actions"><a class="btn" href="${base}beers/${beer.id}/">Full beer page →</a><button class="btn secondary" type="button" data-share="${beer.id}">Share beer</button></div>`;
    dialog.querySelector('[data-detail]').append(popupGameLinks(beer));
    dialog.showModal();
  }));
  if (dialog) {
    dialog.querySelector('[data-close]').addEventListener('click', () => dialog.close());
    dialog.addEventListener('click', event => { if (event.target === dialog) { const rect = dialog.getBoundingClientRect(); if(event.clientX < rect.left || event.clientX > rect.right || event.clientY < rect.top || event.clientY > rect.bottom) dialog.close(); } });
  }
  document.addEventListener('click', async event => {
    const share = event.target.closest('[data-share]');
    if (!share) return;
    const beer = byId.get(share.dataset.share);
    const url = `https://krostudios.com/beer-quiz/beers/${beer.id}/`;
    if (navigator.share) {
      try {
        await navigator.share({title: `${beer.name} · Beer Quiz`, text: beer.fact, url});
        return;
      } catch (error) {
        if (error.name === 'AbortError') return;
      }
    }
    try {
      await navigator.clipboard.writeText(url);
      share.textContent = 'Link copied!';
    } catch {
      let input = share.parentElement.querySelector('.beer-share-url input');
      if (!input) {
        const label = document.createElement('label');
        label.className = 'beer-share-url';
        label.textContent = 'Copy this beer link';
        input = document.createElement('input');
        input.readOnly = true;
        input.value = url;
        label.append(input);
        share.after(label);
      }
      input.focus();
      input.select();
    }
  });
  const search = document.getElementById('search'), origin = document.getElementById('origin'), style = document.getElementById('style');
  if (search) {
    const normalize = text => text.normalize('NFKD').replace(/[\u0300-\u036f]/g, '').toLowerCase();
    const cards = [...document.querySelectorAll('.beer-card')];
    const more = document.getElementById('more-beers');
    const pageSize = 12;
    let limit = pageSize;
    const filter = () => {
      const term = normalize(search.value.trim());
      let count = 0;
      for (const card of cards) {
        const beer = byId.get(card.dataset.id);
        const match = normalize([beer.name, beer.country, beer.style, ...beer.aliases].join(' ')).includes(term)
          && (!origin.value || beer.country === origin.value) && (!style.value || beer.style === style.value);
        if (match) count++;
        card.hidden = !match || Boolean(more && count > limit);
      }
      const paged = more && count > limit;
      if (more) more.hidden = !paged;
      document.getElementById('result-count').textContent = paged
        ? `Showing ${limit} of ${count} beers` : `${count} ${count === 1 ? 'beer' : 'beers'} on the shelf`;
      document.getElementById('empty').hidden = count !== 0;
    };
    const reset = () => { limit = pageSize; filter(); };
    search.addEventListener('input', reset); origin.addEventListener('change', reset); style.addEventListener('change', reset);
    if (more) more.addEventListener('click', event => {
      const firstNewIndex = limit;
      limit += pageSize;
      filter();
      if (event.detail === 0 || more.hidden) {
        cards.filter(card => !card.hidden)[firstNewIndex]?.querySelector('a')?.focus();
      }
    });
    filter();
  }
  const quiz = document.getElementById('sample-quiz');
  const roundData = quiz?.querySelector('#sample-rounds');
  if (roundData) {
    const rounds = JSON.parse(roundData.textContent);
    const choices = [...quiz.querySelectorAll('[data-answer]')];
    const image = quiz.querySelector('[data-quiz-image]');
    const visual = quiz.querySelector('.mystery');
    const caption = quiz.querySelector('[data-quiz-caption]');
    const feedback = quiz.querySelector('[data-quiz-feedback]');
    const outcome = quiz.querySelector('[data-quiz-result]');
    const next = quiz.querySelector('[data-quiz-next]');
    const guide = quiz.querySelector('[data-quiz-link]');
    let index = 0;
    let score = 0;
    for (const choice of choices) choice.addEventListener('click', event => {
      if (choices[0].disabled) return;
      const beer = byId.get(rounds[index].beer);
      const right = choice.dataset.answer === beer.id;
      if (right) score++;
      for (const button of choices) {
        button.disabled = true;
        const correct = button.dataset.answer === beer.id;
        if (!correct && button !== choice) continue;
        button.classList.add(correct ? 'correct' : 'incorrect');
        const mark = document.createElement('span');
        mark.className = 'answer-mark';
        mark.setAttribute('aria-hidden', 'true');
        mark.textContent = correct ? '✓' : '×';
        button.prepend(mark);
      }
      visual.classList.add('revealed');
      image.src = `${base}media/${beer.id}.webp`;
      image.alt = `${beer.name} bottle`;
      caption.textContent = beer.name;
      const final = index + 1 === rounds.length;
      const answer = right ? `You cracked it! ${beer.name}.` : `It’s ${beer.name}.`;
      outcome.textContent = final ? `${answer} You got ${score} of ${rounds.length}.` : answer;
      quiz.querySelector('[data-quiz-fact]').textContent = beer.fact;
      guide.href = `${base}beers/${beer.id}/`;
      guide.textContent = `${beer.name} in the guide →`;
      next.textContent = final ? 'Play again ↻' : 'Next clue →';
      feedback.hidden = false;
      if (event.detail === 0) outcome.focus({preventScroll: true});
    });
    next.addEventListener('click', () => {
      index = (index + 1) % rounds.length;
      if (index === 0) score = 0;
      const round = rounds[index];
      quiz.dataset.beer = round.beer;
      feedback.hidden = true;
      outcome.textContent = '';
      visual.classList.remove('revealed');
      image.src = base + round.image;
      image.alt = round.caption;
      caption.textContent = round.caption;
      quiz.querySelector('[data-quiz-stage]').textContent = `Clue ${index + 1} of ${rounds.length}`;
      quiz.querySelectorAll('.sample-dots i').forEach((dot, i) => dot.classList.toggle('visited', i <= index));
      choices.forEach((button, i) => {
        button.disabled = false;
        button.classList.remove('correct', 'incorrect');
        button.dataset.answer = round.choices[i];
        button.textContent = byId.get(round.choices[i]).name;
      });
      quiz.querySelector('#sample-title').focus({preventScroll: true});
      if (quiz.getBoundingClientRect().top < 0) quiz.scrollIntoView({block: 'start'});
    });
  }
  document.addEventListener('click', event => {
    const link = event.target.closest('[data-store]');
    if (link) document.dispatchEvent(new CustomEvent('beer-quiz:store-click', {
      detail: {placement: link.dataset.store, beer: link.dataset.beer || document.body.dataset.beer || null}
    }));
  });
})();

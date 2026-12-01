'use strict';
(() => {
  const base = document.body.dataset.base || './';
  const catalog = JSON.parse(document.getElementById('catalog-data').textContent).beers;
  const byId = new Map(catalog.map(beer => [beer.id, beer]));
  const dialog = document.getElementById('beer-dialog');
  const esc = value => String(value).replace(/[&<>"']/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
  const abv = beer => beer.abvPercent == null ? 'Not verified' : `${beer.abvPercent.toFixed(1)}%`;
  document.querySelectorAll('[data-quick]').forEach(button => button.addEventListener('click', () => {
    const beer = byId.get(button.dataset.quick);
    dialog.querySelector('[data-detail]').innerHTML = `<div class="detail-head"><img src="${base}media/${beer.id}.webp" alt="${esc(beer.name)} bottle"><div><div class="eyebrow">Behind the bottle</div><h2 id="dialog-title">${esc(beer.name)}</h2><p class="small">${esc(beer.style)}</p></div></div><p>${esc(beer.fact)}</p><dl class="detail-facts"><div><dt>Brand origin</dt><dd>${esc(beer.country)}</dd></div><div><dt>Alcohol by volume</dt><dd>${abv(beer)}</dd></div></dl><p class="small">${beer.abvPercent == null ? 'We have not verified an exact product ABV yet.' : esc(beer.abvMarket) + '. Strength can vary by market and variant; check the bottle label.'}</p><div class="sources"><a href="${esc(beer.sourceUrl)}" target="_blank" rel="noopener">Fact source ↗</a>${beer.abvSourceUrl ? `<a href="${esc(beer.abvSourceUrl)}" target="_blank" rel="noopener">ABV source ↗</a>` : ''}</div><div class="actions"><a class="btn" href="${base}beers/${beer.id}/">Full beer page →</a><button class="btn secondary" type="button" data-share="${beer.id}">Share beer</button></div>`;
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
    try {
      if (navigator.share) await navigator.share({title: `${beer.name} · Beer Quiz`, text: beer.fact, url});
      else { await navigator.clipboard.writeText(url); share.textContent = 'Link copied!'; }
    } catch (error) { if(error.name !== 'AbortError') share.textContent = 'Copy the page address to share'; }
  });
  const search = document.getElementById('search'), origin = document.getElementById('origin'), style = document.getElementById('style');
  if (search) {
    const normalize = text => text.normalize('NFKD').replace(/[\u0300-\u036f]/g, '').toLowerCase();
    const cards = [...document.querySelectorAll('.beer-card')];
    const filter = () => {
      let count = 0;
      cards.forEach(card => { const beer = byId.get(card.dataset.id); const match = normalize([beer.name, beer.country, beer.style, ...beer.aliases].join(' ')).includes(normalize(search.value.trim())) && (!origin.value || beer.country === origin.value) && (!style.value || beer.style === style.value); card.hidden = !match; if(match) count++; });
      document.getElementById('result-count').textContent = `${count} ${count === 1 ? 'beer' : 'beers'} on the shelf`;
      document.getElementById('empty').hidden = count !== 0;
    };
    search.addEventListener('input', filter); origin.addEventListener('change', filter); style.addEventListener('change', filter);
  }
  const quiz = document.getElementById('sample-quiz');
  if (quiz) quiz.querySelectorAll('[data-answer]').forEach(button => button.addEventListener('click', () => {
    const beer = byId.get(quiz.dataset.beer);
    quiz.querySelectorAll('[data-answer]').forEach(choice => { choice.disabled = true; if(choice.dataset.answer === beer.id) choice.classList.add('correct'); });
    quiz.querySelector('.mystery').classList.add('revealed');
    quiz.querySelector('[data-quiz-result]').textContent = button.dataset.answer === beer.id ? `You cracked it! ${beer.name}.` : `A new discovery: ${beer.name}.`;
    quiz.querySelector('[data-quiz-fact]').textContent = beer.fact;
    quiz.querySelector('[data-quiz-link]').hidden = false;
  }));
  document.querySelectorAll('[data-store]').forEach(link => link.addEventListener('click', () => document.dispatchEvent(new CustomEvent('beer-quiz:store-click', {detail:{placement:link.dataset.store, beer:document.body.dataset.beer || null}}))));
})();

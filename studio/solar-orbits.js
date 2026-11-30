/* Each preview button and its destination travel together, around the real handset. */
(() => {
  'use strict';
  const stage = document.querySelector('.prototype');
  const nav = stage?.querySelector('.world-index');
  const phone = stage?.querySelector('.phone-host');
  const hero = stage?.querySelector('.hero-copy');
  const picker = stage?.querySelector('.picker');
  if (!nav || !phone || !hero || !picker) return;

  const planets = Array.from(nav.querySelectorAll('button[data-world]'), button => {
    const link = nav.querySelector('a[data-destination="' + button.dataset.world + '"]');
    const holder = document.createElement('div');
    holder.className = 'solar-planet';
    holder.dataset.worldId = button.dataset.world;
    return {button, link, holder};
  });
  if (!planets.length || planets.some(planet => !planet.link)) return;

  const tracks = ['outer', 'inner'].map(name => {
    const element = document.createElement('div');
    element.className = 'solar-track';
    element.dataset.lane = name;
    element.setAttribute('aria-hidden', 'true');
    return {element, rx: 0, ry: 0, cos: 1, sin: 0};
  });
  const reduced = matchMedia('(prefers-reduced-motion: reduce)');
  const compact = matchMedia('(max-width: 900px)');
  const turn = Math.PI * 2;
  const period = 120000;
  const departureTime = 320;
  let phase = Math.PI * 1.065, startPhase = phase, startTime = 0;
  let frame = 0, width = 0, height = 0, centerX = 0, centerY = 0, captionTop = 0;
  let running = false, inView = true, pageActive = true;
  let hovering = false, touching = false, keyboard = false;

  function positionPlanets() {
    planets.forEach((planet, index) => {
      const {holder} = planet;
      const orbit = tracks[index % tracks.length];
      // The inner moons gain and lose a few degrees through their turn.
      // Their bounded lead keeps adjoining targets apart on narrow screens.
      const lead = index % tracks.length ? 0.1 * Math.sin(phase * 2 - 0.4) : 0;
      const angle = phase + turn * index / planets.length + lead;
      const across = Math.cos(angle) * orbit.rx;
      const depth = Math.sin(angle);
      const down = depth * orbit.ry;
      const x = centerX + across * orbit.cos - down * orbit.sin;
      const y = centerY + across * orbit.sin + down * orbit.cos;
      planet.x = x;
      planet.y = y;
      holder.style.transform = 'translate3d(' + x.toFixed(2) + 'px,' + y.toFixed(2) + 'px,0)';
      const scale = (0.97 + 0.055 * depth).toFixed(3);
      if (planet.scale !== scale) {
        planet.scale = scale;
        holder.style.setProperty('--planet-scale', scale);
      }
      // A name can be wider than the icon, especially at the side of a phone.
      const labelX = Math.max(69, Math.min(width - 69, x));
      const shift = (labelX - x).toFixed(1) + 'px';
      if (planet.labelShift !== shift) {
        planet.labelShift = shift;
        holder.style.setProperty('--planet-label-shift', shift);
      }
      planet.labelX = labelX;
    });
    for (const planet of planets) {
      const below = captionClearance(planet, false);
      const threshold = planet.holder.dataset.caption === 'above' ? 9 : 4;
      const above = below < threshold && captionClearance(planet, true) > below;
      const side = above ? 'above' : 'below';
      if (planet.holder.dataset.caption !== side) planet.holder.dataset.caption = side;
    }
  }

  function captionClearance(planet, above) {
    // Reserve room for the destination as well, so focusing a moving planet
    // reveals its link on the clear side without changing the pointer target.
    const top = above ? planet.y - planet.radius - planet.captionHeight : planet.y + planet.radius;
    const bottom = above ? planet.y - planet.radius : planet.y + planet.radius + planet.captionHeight;
    let clearance = Math.min(top - captionTop, height - bottom);
    for (const other of planets) {
      if (other === planet) continue;
      const across = Math.abs(planet.labelX - other.x) - planet.halfCaption - other.radius;
      const down = Math.max(top - other.y - other.radius, other.y - other.radius - bottom);
      clearance = Math.min(clearance, Math.max(across, down));
    }
    return clearance;
  }

  function layout() {
    const copy = hero.getBoundingClientRect();
    const small = compact.matches;
    if (small) {
      const headingSpace = Math.max(156, Math.ceil(copy.bottom - stage.getBoundingClientRect().top + 12)) + 'px';
      if (stage.style.getPropertyValue('--solar-heading-space') !== headingSpace) {
        stage.style.setProperty('--solar-heading-space', headingSpace);
      }
    }
    const scene = stage.getBoundingClientRect();
    const device = phone.getBoundingClientRect();
    width = scene.width;
    height = scene.height;
    centerX = device.left - scene.left + device.width / 2;
    centerY = device.top - scene.top + device.height / 2;
    captionTop = small ? copy.bottom - scene.top : 0;
    // Measure the artwork at this breakpoint and give the remaining space to its path.
    const radius = planets[0].button.offsetWidth / 2;
    const edge = radius + (small ? 7 : 16);
    let left = edge, right = width - edge;
    const top = small ? captionTop + radius + 5 : radius + 12;
    if (!small) {
      if (copy.right < device.left) left = Math.max(left, copy.right - scene.left + edge);
      if (copy.left > device.right) right = Math.min(right, copy.left - scene.left - edge);
    }
    const maxX = Math.max(1, Math.min(centerX - left, right - centerX));
    const bottom = scene.height - radius - (small ? 21 : 27);
    const maxY = Math.max(1, Math.min(centerY - top, bottom - centerY));
    for (const planet of planets) {
      planet.radius = planet.button.offsetWidth / 2;
      const title = planet.button.querySelector('.app-title');
      planet.halfCaption = Math.max(title.offsetWidth, planet.link.offsetWidth) / 2;
      planet.captionHeight = small ? 3 + title.offsetHeight : Math.max(5 + title.offsetHeight, 22 + planet.link.offsetHeight);
    }
    tracks.forEach((orbit, index) => {
      // Limit vertical convergence near the ends of a wide landscape orbit.
      const compactTilt = Math.min(4, Math.atan2(maxY * .08, maxX) * 180 / Math.PI);
      const tilt = small ? (index ? -compactTilt : compactTilt) : (index ? -8 : 7);
      const radians = tilt * Math.PI / 180;
      orbit.cos = Math.cos(radians);
      orbit.sin = Math.sin(radians);
      // When the screen barely clears the handset, bring the inner path
      // closer to the outer one. The opposite inclinations keep them distinct.
      const extraSpace = maxY - device.height / 2;
      const spaciousness = Math.max(0, Math.min(1, (extraSpace - 45) / 48));
      orbit.rx = maxX * (index ? 0.995 - (small ? 0.085 : 0.205) * spaciousness : 1);
      orbit.ry = maxY * (index ? 0.999 - (small ? 0.009 : 0.059) * spaciousness : 1);
      // Fit the *rotated* ellipse at every phase, including its true extrema.
      const scale = Math.min(1,
        maxX / Math.hypot(orbit.rx * orbit.cos, orbit.ry * orbit.sin),
        maxY / Math.hypot(orbit.rx * orbit.sin, orbit.ry * orbit.cos));
      orbit.rx *= scale;
      orbit.ry *= scale;
      const style = orbit.element.style;
      style.left = centerX + 'px';
      style.top = centerY + 'px';
      style.width = orbit.rx * 2 + 'px';
      style.height = orbit.ry * 2 + 'px';
      style.setProperty('--orbit-tilt', tilt + 'deg');
    });
    positionPlanets();
    window.KROPrototype?.field?.refresh();
  }

  function animate(timestamp) {
    // Ease back into the orbit after a pointer or keyboard releases a target.
    const elapsed = Math.max(0, timestamp - startTime);
    const ramp = Math.min(elapsed, departureTime);
    const travelTime = elapsed - ramp + ramp * ramp / (2 * departureTime);
    phase = (startPhase + turn * travelTime / period) % turn;
    positionPlanets();
    frame = requestAnimationFrame(animate);
  }
  function syncMotion() {
    const focused = document.activeElement;
    const keyFocus = nav.contains(focused) && (keyboard || focused.matches(':focus-visible'));
    const shouldRun = pageActive && inView && !document.hidden && !reduced.matches &&
      document.body.dataset.motion !== 'paused' && !hovering && !touching && !keyFocus &&
      picker.hidden && !stage.dataset.pendingApp;
    if (shouldRun === running) return;
    running = shouldRun;
    cancelAnimationFrame(frame);
    if (running) {
      startTime = performance.now();
      startPhase = phase;
      frame = requestAnimationFrame(animate);
    }
  }

  for (const track of tracks) nav.before(track.element);
  for (const {button, link, holder} of planets) {
    holder.append(button, link);
    nav.append(holder);
  }
  const motionObserver = new MutationObserver(syncMotion);
  motionObserver.observe(stage, {attributes: true, attributeFilter: ['data-pending-app']});
  motionObserver.observe(document.body, {attributes: true, attributeFilter: ['data-motion']});
  motionObserver.observe(picker, {attributes: true, attributeFilter: ['hidden']});

  const sizes = new ResizeObserver(layout);
  for (const element of [stage, phone, hero]) sizes.observe(element);
  const viewport = new IntersectionObserver(entries => {
    inView = entries[0].isIntersecting;
    syncMotion();
  });
  viewport.observe(stage);
  document.fonts.ready.then(layout);
  stage.addEventListener('kro:languagechange', layout);
  compact.addEventListener('change', layout);
  reduced.addEventListener('change', syncMotion);
  document.addEventListener('visibilitychange', syncMotion);
  window.addEventListener('pagehide', () => { pageActive = false; syncMotion(); });
  window.addEventListener('pageshow', () => { pageActive = true; layout(); syncMotion(); });

  function inPlanet(target) {
    return target instanceof Element && Boolean(target.closest('.solar-planet'));
  }
  nav.addEventListener('pointerover', event => {
    if (event.pointerType !== 'touch' && inPlanet(event.target)) { hovering = true; syncMotion(); }
  });
  nav.addEventListener('pointerout', event => {
    if (event.pointerType !== 'touch' && !inPlanet(event.relatedTarget)) { hovering = false; syncMotion(); }
  });
  document.addEventListener('pointerdown', event => {
    keyboard = false;
    touching = inPlanet(event.target);
    syncMotion();
  }, true);
  const release = () => { touching = false; syncMotion(); };
  window.addEventListener('pointerup', release, true);
  window.addEventListener('pointercancel', release, true);
  document.addEventListener('keydown', () => { keyboard = true; syncMotion(); }, true);
  nav.addEventListener('focusin', syncMotion);
  nav.addEventListener('focusout', () => queueMicrotask(syncMotion));
  layout();
  syncMotion();
})();

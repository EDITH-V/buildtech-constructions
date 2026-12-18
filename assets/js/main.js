/* ==========================================================================
   BuildTech Constructions — interaction and motion
   Principles (Apple, "Designing Fluid Interfaces"):
   - respond on press, never lock input during a transition
   - springs animate from the current on-screen value and carry velocity
   - flicks project momentum; edges rubber-band instead of stopping hard
   - reduced motion swaps travel for short cross-fades
   ========================================================================== */
(() => {
  'use strict';

  const root = document.documentElement;
  const $ = (s, c = document) => c.querySelector(s);
  const $$ = (s, c = document) => Array.from(c.querySelectorAll(s));
  const reduceMQ = window.matchMedia('(prefers-reduced-motion: reduce)');
  let reduced = reduceMQ.matches;
  const hasGSAP = typeof window.gsap !== 'undefined' && typeof window.ScrollTrigger !== 'undefined';
  if (hasGSAP) gsap.registerPlugin(ScrollTrigger);

  clearTimeout(window.__btFailsafe);
  root.classList.add('motion');

  /* ------------------------------------------------------------------------
     Spring — damping ratio + response (seconds), as Apple specifies them.
     Interruptible: .to() retargets from the live value and keeps velocity.
     ------------------------------------------------------------------------ */
  class Spring {
    constructor(value, { damping = 1, response = 0.4 } = {}, onUpdate = () => {}) {
      this.x = value; this.v = 0; this.target = value; this.onUpdate = onUpdate; this.raf = 0;
      this.params(damping, response);
    }
    params(damping, response) {
      this.k = Math.pow((2 * Math.PI) / response, 2);
      this.c = (4 * Math.PI * damping) / response;
      return this;
    }
    to(target, opts = {}) {
      this.target = target;
      if (opts.velocity !== undefined) this.v = opts.velocity;
      if (opts.damping !== undefined) this.params(opts.damping, opts.response ?? 0.4);
      if (reduced) return this.set(target);
      this.start();
      return this;
    }
    set(value) { this.stop(); this.x = this.target = value; this.v = 0; this.onUpdate(this.x); return this; }
    stop() { cancelAnimationFrame(this.raf); this.raf = 0; }
    start() {
      if (this.raf) return;
      let last = performance.now();
      const tick = (now) => {
        const dt = Math.min(0.064, (now - last) / 1000); last = now;
        const n = Math.max(1, Math.ceil(dt * 240)); const h = dt / n;
        for (let i = 0; i < n; i++) {
          const a = -this.k * (this.x - this.target) - this.c * this.v;
          this.v += a * h; this.x += this.v * h;
        }
        this.onUpdate(this.x);
        if (Math.abs(this.v) < 0.02 && Math.abs(this.x - this.target) < 0.02) {
          this.x = this.target; this.v = 0; this.onUpdate(this.x); this.raf = 0; return;
        }
        this.raf = requestAnimationFrame(tick);
      };
      this.raf = requestAnimationFrame(tick);
    }
  }

  // Apple's momentum projection (Designing Fluid Interfaces sample code)
  const project = (velocity, rate = 0.998) => ((velocity / 1000) * rate) / (1 - rate);
  // Progressive resistance past a boundary
  const rubberband = (over, dim, c = 0.55) => (over * dim * c) / (dim + c * Math.abs(over));

  /* ------------------------------------------------------------------------
     Loader → wordmark flies into the navigation
     ------------------------------------------------------------------------ */
  const loader = $('.loader');
  const markLoader = $('[data-loader-mark]');
  const markNav = $('[data-nav-mark]');
  const countEl = $('[data-loader-count]');
  const isReturn = root.classList.contains('is-return');

  function finishLoader() {
    root.classList.add('is-ready');
    root.classList.add('is-done');
    try { sessionStorage.setItem('bt-seen', '1'); } catch (e) {}
    if (hasGSAP) ScrollTrigger.refresh();
  }

  function heroIntro(delay = 0, { withMark = true } = {}) {
    const lines = $$('[data-hero-line]');
    const items = $$('[data-hero-item]');
    const chrome = $$(withMark ? '.nav__links, .nav__actions, .nav__mark' : '.nav__links, .nav__actions');
    if (!hasGSAP || reduced) {
      [...lines, ...items, ...chrome].forEach((el) => { el.style.transform = 'none'; el.style.opacity = '1'; });
      return;
    }
    const tl = gsap.timeline({ delay, defaults: { ease: 'expo.out' } });
    tl.fromTo('[data-hero-media]', { scale: 1.14 }, { scale: 1, duration: 2.2 }, 0)
      .fromTo(lines, { y: 0, yPercent: 110 }, { y: 0, yPercent: 0, duration: 1.3, stagger: 0.1 }, 0.1)
      .fromTo(items, { opacity: 0, y: 18 }, { opacity: 1, y: 0, duration: 1.1, stagger: 0.08 }, 0.45)
      .fromTo(chrome, { opacity: 0 }, { opacity: 1, duration: 0.8 }, 0.5);
  }

  function waitForHero() {
    const img = $('.hero__media img');
    const imgReady = img && !img.complete ? new Promise((r) => { img.addEventListener('load', r, { once: true }); img.addEventListener('error', r, { once: true }); }) : Promise.resolve();
    const fontsReady = document.fonts ? document.fonts.ready : Promise.resolve();
    return Promise.all([imgReady, fontsReady]);
  }

  function runLoader() {
    if (isReturn || !loader || !hasGSAP) {
      root.classList.add('is-ready');
      finishLoader();
      heroIntro(0.05);
      return;
    }

    if (reduced) {
      waitForHero().then(() => {
        gsap.set('.loader__letters, .loader__sub', { y: 0, yPercent: 0 });
        gsap.to(loader, { opacity: 0, duration: 0.4, delay: 0.4, onComplete: () => { root.classList.add('is-ready'); finishLoader(); heroIntro(); } });
      });
      return;
    }

    const state = { p: 0 };
    let loaded = false;
    const minTime = new Promise((r) => setTimeout(r, 1500));
    Promise.all([waitForHero(), minTime]).then(() => { loaded = true; });

    const render = () => {
      loader.style.setProperty('--progress', state.p.toFixed(3));
      countEl.textContent = Math.round(state.p * 100);
    };

    const intro = gsap.timeline({ defaults: { ease: 'expo.out' } });
    gsap.set(loader, { '--wipe': 0 });
    gsap.set(markNav, { opacity: 0 });
    intro.fromTo('.loader__letters', { y: 0, yPercent: 110 }, { y: 0, yPercent: 0, duration: 1.1 }, 0.1)
      .fromTo('.loader__sub', { y: 0, yPercent: 110 }, { y: 0, yPercent: 0, duration: 1.1 }, 0.28)
      .fromTo('.loader__meta', { opacity: 0 }, { opacity: 1, duration: 0.8 }, 0.3);

    // Progress creeps to 85% while loading, then completes once assets are in.
    gsap.to(state, { p: 0.85, duration: 1.4, ease: 'power2.out', onUpdate: render });
    const finishWhenLoaded = () => {
      if (!loaded) { requestAnimationFrame(finishWhenLoaded); return; }
      gsap.to(state, { p: 1, duration: 0.5, ease: 'power2.inOut', onUpdate: render, onComplete: exit });
    };
    setTimeout(finishWhenLoaded, 1400);

    function exit() {
      // FLIP: measure both wordmarks, then move the loader's onto the nav's.
      const a = markLoader.getBoundingClientRect();
      const b = markNav.getBoundingClientRect();
      const scale = b.width / a.width;
      const tl = gsap.timeline({
        defaults: { ease: 'expo.inOut' },
        onComplete: finishLoader,
      });
      tl.to('.loader__level, .loader__meta', { opacity: 0, duration: 0.4, ease: 'power2.out' }, 0)
        .to(markLoader, { x: b.left - a.left, y: b.top - a.top, scale, duration: 1.1 }, 0.15)
        .to(loader, { '--wipe': 1, duration: 1.1 }, 0.2)
        .add(() => { root.classList.add('is-ready'); heroIntro(0, { withMark: false }); }, 0.55)
        .set(markNav, { opacity: 1 }, 1.25)
        .set(markLoader, { opacity: 0 }, 1.25);
    }
  }

  /* ------------------------------------------------------------------------
     Navigation: tone follows the section beneath, hides on scroll down
     ------------------------------------------------------------------------ */
  const nav = $('[data-nav]');
  const toneSections = $$('main > section, footer');
  const navLinks = $$('.nav__links a');
  const linkTargets = navLinks.map((a) => $(a.getAttribute('href')));
  const dock = $('[data-dock]');
  const hero = $('.hero');
  const contact = $('#contact');
  let lastY = window.scrollY;
  let ticking = false;
  let menuOpen = false;

  function onScroll() {
    const y = window.scrollY;
    const navH = nav.offsetHeight;
    const probe = navH / 2;

    // Tone: whichever section sits under the middle of the nav bar
    let tone = 'light';
    for (const s of toneSections) {
      const r = s.getBoundingClientRect();
      if (r.top <= probe && r.bottom > probe) { tone = s.dataset.tone === 'dark' ? 'dark' : 'light'; break; }
    }
    nav.dataset.tone = tone;
    nav.classList.toggle('is-scrolled', y > 8);

    // Hide on the way down, return on the way up
    const delta = y - lastY;
    if (!menuOpen && Math.abs(delta) > 4) {
      nav.classList.toggle('is-hidden', delta > 0 && y > window.innerHeight * 0.6 && !nav.contains(document.activeElement));
    }
    lastY = y;

    // Current section for the nav links
    const mid = window.innerHeight * 0.4;
    let current = -1;
    linkTargets.forEach((t, i) => {
      if (!t) return;
      const r = t.getBoundingClientRect();
      if (r.top <= mid && r.bottom > mid) current = i;
    });
    navLinks.forEach((a, i) => { if (i === current) a.setAttribute('aria-current', 'true'); else a.removeAttribute('aria-current'); });

    // Mobile dock: after the hero, out of the way at the contact form
    if (dock && hero && contact) {
      const pastHero = hero.getBoundingClientRect().bottom < 0;
      const atContact = contact.getBoundingClientRect().top < window.innerHeight * 0.9;
      dock.classList.toggle('is-visible', pastHero && !atContact && !menuOpen);
    }
    ticking = false;
  }
  window.addEventListener('scroll', () => { if (!ticking) { ticking = true; requestAnimationFrame(onScroll); } }, { passive: true });
  window.addEventListener('resize', onScroll);
  nav.addEventListener('focusin', () => nav.classList.remove('is-hidden'));   // never hide what has focus
  onScroll();

  /* ------------------------------------------------------------------------
     Mobile menu — grows from the toggle, returns the same way
     ------------------------------------------------------------------------ */
  const toggle = $('[data-menu-toggle]');
  const menu = $('[data-menu]');
  let closeTimer = 0;

  function openMenu() {
    clearTimeout(closeTimer);
    menuOpen = true;
    menu.hidden = false;
    menu.classList.remove('is-closing');
    toggle.setAttribute('aria-expanded', 'true');
    nav.classList.remove('is-hidden');
    document.body.style.overflow = 'hidden';
    $$('main, footer, [data-dock]').forEach((el) => { el.inert = true; });
    requestAnimationFrame(() => menu.classList.add('is-open'));
    setTimeout(() => { const first = $('a', menu); first && first.focus({ preventScroll: true }); }, 60);
    onScroll();
  }
  function closeMenu({ restoreFocus = true } = {}) {
    if (!menuOpen) return;
    menuOpen = false;
    toggle.setAttribute('aria-expanded', 'false');
    menu.classList.add('is-closing');
    menu.classList.remove('is-open');
    document.body.style.overflow = '';
    $$('main, footer, [data-dock]').forEach((el) => { el.inert = false; });
    closeTimer = setTimeout(() => { menu.hidden = true; menu.classList.remove('is-closing'); }, 260);
    if (restoreFocus) toggle.focus({ preventScroll: true });
  }
  toggle.addEventListener('click', () => (menuOpen ? closeMenu() : openMenu()));
  menu.addEventListener('click', (e) => {
    if (e.target === menu) closeMenu();
    if (e.target.closest('[data-menu-link]')) closeMenu({ restoreFocus: false });
  });
  document.addEventListener('keydown', (e) => {
    if (!menuOpen) return;
    if (e.key === 'Escape') closeMenu();
    if (e.key === 'Tab') {   // keep focus inside the open menu
      const f = [toggle].concat($$('a, button', menu));   // visual order: toggle sits above the sheet
      const i = f.indexOf(document.activeElement);
      if (e.shiftKey && i <= 0) { e.preventDefault(); f[f.length - 1].focus(); }
      else if (!e.shiftKey && (i === f.length - 1 || i === -1)) { e.preventDefault(); f[0].focus(); }
    }
  });
  window.matchMedia('(min-width: 72em)').addEventListener('change', (e) => { if (e.matches) closeMenu({ restoreFocus: false }); });

  /* ------------------------------------------------------------------------
     Scroll reveals
     ------------------------------------------------------------------------ */
  $$('[data-reveal-group]').forEach((g) => Array.from(g.children).forEach((c, i) => c.style.setProperty('--i', i)));
  const io = new IntersectionObserver((entries) => {
    entries.forEach((en) => { if (en.isIntersecting) { en.target.classList.add('is-in'); io.unobserve(en.target); } });
  }, { rootMargin: '0px 0px -12% 0px', threshold: 0.05 });
  $$('[data-reveal], [data-reveal-group]').forEach((el) => io.observe(el));

  /* ------------------------------------------------------------------------
     Construction types: the image follows the copy being read
     ------------------------------------------------------------------------ */
  const types = $$('[data-type]');
  const typeImgs = $$('[data-type-img]');
  const typeFrame = $('.types__frame');
  const typeProgress = $('[data-type-progress]');
  let activeType = 0;

  function setType(i) {
    if (i === activeType) return;
    typeFrame.dataset.dir = i > activeType ? 'down' : 'up';
    typeImgs.forEach((img) => img.classList.remove('was-active'));
    typeImgs[activeType].classList.add('was-active');
    typeImgs[activeType].classList.remove('is-active');
    // Force the entering image to start from its hidden edge for this direction
    const next = typeImgs[i];
    next.style.transition = 'none';
    void next.offsetWidth;
    next.style.transition = '';
    next.classList.add('is-active');
    types.forEach((t, j) => t.classList.toggle('is-active', j === i));
    typeProgress.style.setProperty('--p', (i + 1) / types.length);
    activeType = i;
  }
  if (types.length) {
    types[0].classList.add('is-active');
    typeProgress.style.setProperty('--p', 1 / types.length);
    const tio = new IntersectionObserver((entries) => {
      entries.forEach((en) => { if (en.isIntersecting) setType(Number(en.target.dataset.type)); });
    }, { rootMargin: '-48% 0px -48% 0px' });
    types.forEach((t) => tio.observe(t));
  }

  /* ------------------------------------------------------------------------
     Vasthu compass — needle springs to the chosen direction
     ------------------------------------------------------------------------ */
  const ZONES = {
    nw: ['North-west · Vayavya', 'The zone of air and movement. Suited to guest rooms, a storeroom, the garage or the toilet block.'],
    n:  ['North · Kubera', 'Associated with prosperity. A good place for the living room, the main entrance and a locker room.'],
    ne: ['North-east · Eesanya', 'Kept light and open. Suited to the pooja room, a water source or sump, and windows that catch the morning sun.'],
    w:  ['West · Varuna', 'A steady zone for the dining room, children’s bedrooms or a study.'],
    c:  ['Centre · Brahmasthanam', 'The heart of the plan. Best kept open and uncluttered, traditionally as a courtyard or a light-filled hall.'],
    e:  ['East · Indra', 'The direction of the rising sun. Ideal for the main entrance, the living room and generous windows.'],
    sw: ['South-west · Nairuthi', 'The most stable corner. Suited to the master bedroom, heavy storage and the overhead water tank.'],
    s:  ['South · Yama', 'Best for bedrooms and solid, heavier walls, with fewer and smaller openings.'],
    se: ['South-east · Agneya', 'The fire corner. The traditional place for the kitchen, the electrical panel and the generator.'],
  };
  const compass = $('[data-compass]');
  if (compass) {
    const needle = $('[data-needle]', compass);
    const title = $('[data-compass-title]', compass);
    const text = $('[data-compass-text]', compass);
    const readout = $('.compass__readout', compass);
    const zones = $$('.zone', compass);
    const needleSpring = new Spring(45, { damping: 0.8, response: 0.5 }, (v) => needle.style.setProperty('--angle', v + 'deg'));
    let current = 'ne';

    const select = (btn) => {
      const key = btn.dataset.zone;
      if (key === current) return;
      current = key;
      zones.forEach((z) => z.setAttribute('aria-pressed', String(z === btn)));
      title.textContent = ZONES[key][0];
      text.textContent = ZONES[key][1];
      readout.classList.remove('is-changing'); void readout.offsetWidth; readout.classList.add('is-changing');
      // Shortest way round, from wherever the needle is right now
      const target = Number(btn.dataset.angle);
      const from = needleSpring.x;
      const delta = ((((target - from) % 360) + 540) % 360) - 180;
      needleSpring.to(from + delta);
    };
    // Respond on press, not on release
    zones.forEach((z) => {
      z.addEventListener('pointerdown', (e) => { if (e.button === 0) select(z); });
      z.addEventListener('click', () => select(z));
    });
  }

  /* ------------------------------------------------------------------------
     Gallery rail — 1:1 drag, velocity handoff, projection, rubber-band
     ------------------------------------------------------------------------ */
  const rail = $('[data-rail]');
  if (rail) {
    const track = $('[data-rail-track]', rail);
    const shots = $$('.shot', track);
    const prev = $('[data-gallery-prev]');
    const next = $('[data-gallery-next]');
    rail.classList.add('is-enhanced');
    rail.scrollLeft = 0;

    let minX = 0; let snaps = [0];
    const spring = new Spring(0, { damping: 1, response: 0.45 }, (x) => {
      track.style.transform = `translate3d(${x}px,0,0)`;
      updateButtons(x);
    });

    function measure() {
      const cs = getComputedStyle(rail);
      const inner = rail.clientWidth - parseFloat(cs.paddingLeft) - parseFloat(cs.paddingRight);
      minX = Math.min(0, -(track.scrollWidth - inner));
      // Distance of each photo from the track's own start (transform-independent)
      const t0 = track.getBoundingClientRect().left;
      snaps = shots.map((s) => Math.min(0, Math.max(minX, -(s.getBoundingClientRect().left - t0))));
      snaps = snaps.filter((v, i) => i === 0 || Math.abs(v - snaps[i - 1]) > 1);
      spring.set(clamp(spring.x));
    }
    const clamp = (x) => Math.min(0, Math.max(minX, x));
    const nearest = (x) => snaps.reduce((best, s) => (Math.abs(s - x) < Math.abs(best - x) ? s : best), snaps[0]);
    const indexOf = (x) => snaps.indexOf(nearest(x));
    function updateButtons(x) {
      if (!prev) return;
      prev.disabled = x > -2;
      next.disabled = x < minX + 2;
    }
    function go(step) {
      const i = Math.max(0, Math.min(snaps.length - 1, indexOf(spring.target) + step));
      spring.to(snaps[i], { damping: 1, response: 0.5 });
    }
    prev && prev.addEventListener('click', () => go(-1));
    next && next.addEventListener('click', () => go(1));
    rail.addEventListener('keydown', (e) => {
      if (e.key === 'ArrowRight') { e.preventDefault(); go(1); }
      if (e.key === 'ArrowLeft') { e.preventDefault(); go(-1); }
    });

    // Drag
    let startX = 0; let startY = 0; let origin = 0; let dragging = false; let pointerId = null; let history = [];
    const dimension = () => rail.clientWidth;

    rail.addEventListener('pointerdown', (e) => {
      if (e.pointerType === 'mouse' && e.button !== 0) return;
      pointerId = e.pointerId; startX = e.clientX; startY = e.clientY;
      spring.stop();
      origin = spring.x;                       // grab from the live position
      dragging = false; history = [{ t: e.timeStamp, x: origin }];
    });
    rail.addEventListener('pointermove', (e) => {
      if (e.pointerId !== pointerId) return;
      const dx = e.clientX - startX; const dy = e.clientY - startY;
      if (!dragging) {
        if (Math.abs(dx) < 8 || Math.abs(dx) < Math.abs(dy)) return;   // hysteresis, then commit to horizontal
        dragging = true; rail.classList.add('is-dragging');
        rail.setPointerCapture(e.pointerId);
        startX = e.clientX; origin = spring.x;
      }
      let x = origin + (e.clientX - startX);
      if (x > 0) x = rubberband(x, dimension());
      else if (x < minX) x = minX + rubberband(x - minX, dimension());
      spring.set(x);
      history.push({ t: e.timeStamp, x });
      if (history.length > 6) history.shift();
    });
    const release = (e) => {
      if (e.pointerId !== pointerId) return;
      pointerId = null;
      if (!dragging) { spring.to(nearest(spring.x)); return; }
      dragging = false; rail.classList.remove('is-dragging');
      const a = history[0]; const b = history[history.length - 1];
      const dt = (b.t - a.t) / 1000;
      const v = dt > 0 ? (b.x - a.x) / dt : 0;
      const target = nearest(clamp(spring.x + project(v)));
      // A flick earns a touch of bounce; a slow drag settles without one
      spring.to(target, { velocity: v, damping: Math.abs(v) > 400 ? 0.85 : 1, response: 0.45 });
    };
    rail.addEventListener('pointerup', release);
    rail.addEventListener('pointercancel', release);

    // Horizontal trackpad / shift-wheel
    let wheelTimer = 0;
    rail.addEventListener('wheel', (e) => {
      const dx = Math.abs(e.deltaX) > Math.abs(e.deltaY) ? e.deltaX : (e.shiftKey ? e.deltaY : 0);
      if (!dx) return;
      e.preventDefault();
      let x = spring.x - dx;
      if (x > 0) x = rubberband(x, dimension());
      else if (x < minX) x = minX + rubberband(x - minX, dimension());
      spring.set(x);
      clearTimeout(wheelTimer);
      wheelTimer = setTimeout(() => spring.to(nearest(clamp(spring.x)), { damping: 1, response: 0.4 }), 140);
    }, { passive: false });

    measure();
    window.addEventListener('resize', measure);
    window.addEventListener('load', measure);
  }

  /* ------------------------------------------------------------------------
     Enquiry form — inline validation, then WhatsApp with the details
     ------------------------------------------------------------------------ */
  const form = $('[data-form]');
  if (form) {
    const WHATSAPP = '919876543210';
    const status = $('[data-form-status]', form);
    const rules = {
      name: (v) => (v.trim().length >= 2 ? '' : 'Please enter your name.'),
      phone: (v) => {
        const d = v.replace(/\D/g, '').replace(/^(91|0)(?=\d{10}$)/, '');
        return /^[6-9]\d{9}$/.test(d) ? '' : 'Enter a 10-digit mobile number.';
      },
      service: (v) => (v ? '' : 'Choose the service you need.'),
    };
    const check = (field) => {
      const rule = rules[field.name];
      if (!rule) return true;
      const msg = rule(field.value);
      const wrap = field.closest('.field');
      wrap.classList.toggle('is-invalid', !!msg);
      field.setAttribute('aria-invalid', msg ? 'true' : 'false');
      $('.field__error', wrap).textContent = msg;
      return !msg;
    };
    Object.keys(rules).forEach((name) => {
      const f = form.elements[name];
      f.addEventListener('blur', () => { if (f.value) check(f); });
      f.addEventListener('input', () => { if (f.closest('.field').classList.contains('is-invalid')) check(f); });
      f.addEventListener('change', () => check(f));
    });
    form.addEventListener('submit', (e) => {
      e.preventDefault();
      const fields = Object.keys(rules).map((n) => form.elements[n]);
      const ok = fields.map(check);
      const firstBad = fields[ok.indexOf(false)];
      if (firstBad) { firstBad.focus(); return; }
      const d = Object.fromEntries(new FormData(form));
      const lines = [
        'Hello BuildTech Constructions,',
        '',
        `Name: ${d.name.trim()}`,
        `Phone: ${d.phone.trim()}`,
        `Service: ${d.service}`,
        d.place && d.place.trim() ? `Site location: ${d.place.trim()}` : '',
        d.message && d.message.trim() ? `Details: ${d.message.trim()}` : '',
      ].filter((l, i) => l !== '' || i === 1);
      const a = document.createElement('a');
      a.href = `https://wa.me/${WHATSAPP}?text=${encodeURIComponent(lines.join('\n'))}`;
      a.target = '_blank'; a.rel = 'noopener';
      a.click();
      status.textContent = `Thank you, ${d.name.trim().split(' ')[0]}. WhatsApp has opened with your enquiry. Tap send and we will reply within one working day.`;
    });
  }

  /* ------------------------------------------------------------------------
     Scroll-linked scenes (GSAP ScrollTrigger)
     ------------------------------------------------------------------------ */
  function scenes() {
    if (!hasGSAP) return;
    const mm = gsap.matchMedia();

    mm.add('(prefers-reduced-motion: no-preference)', () => {
      // Hero: image drifts slower than the page, copy lifts away
      gsap.to('[data-hero-media]', { yPercent: 14, ease: 'none', scrollTrigger: { trigger: '.hero', start: 'top top', end: 'bottom top', scrub: true } });
      gsap.to('.hero__content', { y: -60, opacity: 0.2, ease: 'none', scrollTrigger: { trigger: '.hero', start: '30% top', end: 'bottom top', scrub: true } });

      // Statement: words light up as they are read
      const stmt = $('[data-words]');
      if (stmt) {
        stmt.innerHTML = stmt.textContent.trim().split(/\s+/).map((w) => `<span class="w">${w}</span>`).join(' ');
        gsap.fromTo($$('.w', stmt), { opacity: 0.16 }, {
          opacity: 1, ease: 'none', stagger: 0.1,
          scrollTrigger: { trigger: stmt, start: 'top 82%', end: 'bottom 45%', scrub: true },
        });
      }

      // Interiors: photo moves inside its frame
      $$('[data-parallax]').forEach((img) => {
        gsap.fromTo(img, { yPercent: -5 }, { yPercent: 5, ease: 'none', scrollTrigger: { trigger: img.parentElement, start: 'top bottom', end: 'bottom top', scrub: true } });
      });

      // Renovation: the photo opens up like a hoarding coming down
      $$('[data-clip-reveal]').forEach((fig) => {
        gsap.fromTo(fig, { clipPath: 'inset(10% 8% 10% 8% round 28px)' }, {
          clipPath: 'inset(0% 0% 0% 0% round 28px)', ease: 'none',
          scrollTrigger: { trigger: fig, start: 'top 90%', end: 'center 55%', scrub: true },
        });
        gsap.fromTo($('img', fig), { scale: 1.18 }, { scale: 1, ease: 'none', scrollTrigger: { trigger: fig, start: 'top bottom', end: 'bottom top', scrub: true } });
      });

      // Footer wordmark rises from the floor
      gsap.fromTo('[data-footer-mark] span', { yPercent: 60 }, {
        yPercent: 0, ease: 'none',
        scrollTrigger: { trigger: '.footer', start: 'top bottom', end: 'bottom bottom', scrub: true },
      });
    });

    // Approval steps: the line draws as you read (also with reduced motion — it carries meaning)
    const steps = $('[data-steps]');
    if (steps) {
      const items = $$('.step', steps);
      ScrollTrigger.create({
        trigger: steps, start: 'top 75%', end: 'bottom 55%', scrub: reduced ? false : 0.4,
        onUpdate: (self) => {
          const p = self.progress;
          steps.style.setProperty('--p', p.toFixed(3));
          items.forEach((it, i) => it.classList.toggle('is-done', p >= (i / (items.length - 1)) - 0.001));
        },
      });
    }
  }

  reduceMQ.addEventListener('change', (e) => { reduced = e.matches; });

  /* ------------------------------------------------------------------------
     Footer wordmark spans the container exactly
     ------------------------------------------------------------------------ */
  const footMark = $('[data-footer-mark]');
  function fitFooter() {
    if (!footMark) return;
    const span = footMark.firstElementChild;
    footMark.style.fontSize = '100px';
    const w = span.getBoundingClientRect().width;
    if (w) footMark.style.fontSize = (100 * footMark.clientWidth / w).toFixed(2) + 'px';
  }
  fitFooter();
  window.addEventListener('resize', fitFooter);
  if (document.fonts) document.fonts.ready.then(fitFooter);

  /* ------------------------------------------------------------------------
     Boot
     ------------------------------------------------------------------------ */
  $$('[data-year]').forEach((el) => { el.textContent = new Date().getFullYear(); });
  scenes();
  runLoader();
})();

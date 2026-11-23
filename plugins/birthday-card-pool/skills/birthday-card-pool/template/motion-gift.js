// motion-gift: motion for the gift half of the page (#finder, #experiences,
// #most-loved, .good-to-know). Hooks in from outside: app.js and pool.js re-render these lists,
// so every entrance is keyed and plays once per key, not once per DOM node.
// No imports/exports, so `node --check` parses it as a plain script.
(() => {
  if (typeof window === 'undefined' || !('IntersectionObserver' in window) || !Element.prototype.animate) return;

  const html = document.documentElement;
  const mq = window.matchMedia('(prefers-reduced-motion: reduce)');
  let reduced = mq.matches;
  const running = new Set();
  const onReduceChange = (event) => {
    reduced = event.matches;
    if (reduced) running.forEach((anim) => { try { anim.finish(); } catch (e) { anim.cancel(); } });
  };
  if (mq.addEventListener) mq.addEventListener('change', onReduceChange);
  else if (mq.addListener) mq.addListener(onReduceChange);

  const EASE = 'cubic-bezier(0.23, 1, 0.32, 1)';
  const EASE_IO = 'cubic-bezier(0.77, 0, 0.175, 1)';
  const SPRING_CURVE = 'linear(0, 0.009, 0.035 2.1%, 0.141 4.4%, 0.723 12.9%, 0.938 16.7%, 1.017 19.4%, 1.067, 1.099 24.3%, 1.108 26%, 1.1, 1.078 30.1%, 1.049 32.5%, 0.994 37.3%, 0.981 40.2%, 0.979 43.4%, 0.997 53.3%, 1.002 60.2%, 1 100%)';
  const SPRING = (window.CSS && CSS.supports && CSS.supports('animation-timing-function', SPRING_CURVE))
    ? SPRING_CURVE : 'cubic-bezier(0.34, 1.56, 0.64, 1)';

  const $ = (sel, root = document) => root.querySelector(sel);
  const $$ = (sel, root = document) => Array.from(root.querySelectorAll(sel));

  function play(el, keyframes, timing) {
    const anim = el.animate(keyframes, timing);
    running.add(anim);
    const done = () => running.delete(anim);
    anim.onfinish = done;
    anim.oncancel = done;
    return anim;
  }
  const unpend = (el) => el.classList.remove('mg-pending');
  const fade = (el, delay = 0) => play(el, [{ opacity: 0 }, { opacity: 1 }], { duration: 240, delay, easing: 'ease-out', fill: 'backwards' });
  const byDomOrder = (a, b) => (a.compareDocumentPosition(b) & Node.DOCUMENT_POSITION_FOLLOWING ? -1 : 1);

  html.classList.add('mg-ready');

  /* ---------- Registry: what each watched element is, and which keys have played ---------- */
  const played = new Map();  // key -> { t, params } (params let a mid-stagger re-render continue)
  const meta = new WeakMap(); // element -> { kind, key }
  const CARD_GRIDS = ['more-recommendations', 'possible-recommendations', 'experience-grid', 'more-experience-grid'];
  const CARD_TOTAL = 1500; // longest card entrance incl. image wipe, ms

  const cardKey = (el) => el.classList.contains('experience-card') ? (el.dataset.id ? 'exp:' + el.dataset.id : null)
    : el.dataset.recommendation ? 'rec:' + el.dataset.recommendation : null;
  const textKey = (el) => (el.textContent || '').replace(/\s+/g, ' ').trim();

  const revealIO = new IntersectionObserver(onReveal, { threshold: 0.12 });
  let heldKey = null;
  let sweepTimer = 0; // safety-net interval id (declared early: watch() runs before the sweep code below)
  let anyHeld = false; // skip the DOM query on every mouse move unless a card is actually held
  document.addEventListener('pointermove', () => {
    if (!anyHeld) return;
    anyHeld = false;
    $$('.mg-held').forEach((el) => el.classList.remove('mg-held'));
  }, { passive: true });

  function watch(el, kind, key) {
    meta.set(el, { kind, key });
    el.classList.add('mg-pending');
    revealIO.observe(el);
    ensureSweep();
  }

  /* ---------- 1. Spiral: cards swirl into place ---------- */
  function swirlParams(card, index) {
    const grid = card.parentElement;
    const r = card.getBoundingClientRect();
    const c = grid.getBoundingClientRect();
    const narrow = Math.max(0.4, Math.min(1, window.innerWidth / 1000));
    // Vector from the card toward the grid centre; the card starts part-way along it and swirls out.
    let vx = (c.left + c.width / 2) - (r.left + r.width / 2);
    let vy = (c.top + c.height / 2) - (r.top + r.height / 2);
    const len = Math.hypot(vx, vy) || 1;
    const reach = Math.min(len * 0.38, 140 * narrow);
    vx = vx / len * reach; vy = vy / len * reach;
    const side = (r.left + r.width / 2) < (c.left + c.width / 2) ? -1 : 1;
    const dir = (index % 2 ? -1 : 1) * side || 1;
    const turn = dir * 28 * Math.PI / 180; // the arc: start vector rotated around the card's home
    const sx = vx * Math.cos(turn) - vy * Math.sin(turn);
    const sy = vx * Math.sin(turn) + vy * Math.cos(turn) + 26;
    const mx = vx * 0.12, my = vy * 0.12;
    let rot = (8 + (index * 3) % 7) * narrow;
    // Keep the rotated, offset card inside the viewport so no frame adds a horizontal scrollbar.
    const slack = Math.max(0, Math.min(r.left, window.innerWidth - r.right) - 4);
    let dx = Math.max(-slack * 0.5, Math.min(slack * 0.5, sx));
    const extra = (deg, scale) => {
      const a = (Math.abs(deg) + 1.2) * Math.PI / 180;
      return 0.5 * scale * (r.width * Math.cos(a) + r.height * Math.sin(a)) - r.width / 2;
    };
    while (rot > 1 && extra(rot, 0.9) + Math.abs(dx) > slack) rot -= 0.5;
    if (extra(rot, 0.9) + Math.abs(dx) > slack) dx = 0;
    rot *= dir;
    return { sx: Math.round(dx), sy: Math.round(sy), mx: Math.round(mx), my: Math.round(my), rot: +rot.toFixed(2), delay: index * 60 };
  }

  function runSwirl(card, p, elapsed = 0) {
    unpend(card);
    if (reduced) { fade(card, p.delay); return; }
    const anims = [];
    anims.push(play(card, [
      { transform: `translate(${p.sx}px, ${p.sy}px) rotate(${p.rot}deg) scale(0.9)`, opacity: 0, filter: 'blur(8px)' },
      { offset: 0.55, transform: `translate(${p.mx}px, ${p.my}px) rotate(${(-p.rot * 0.16).toFixed(2)}deg) scale(1.01)`, opacity: 1, filter: 'blur(0px)' },
      { transform: 'translate(0px, 0px) rotate(0deg) scale(1)', opacity: 1, filter: 'blur(0px)' },
    ], { duration: 950, delay: p.delay, easing: EASE, fill: 'backwards' }));
    $$('.experience-image, .pick-item img', card).forEach((img, i) => {
      anims.push(play(img, [
        { clipPath: 'inset(0% 0% 100% 0%)' },
        { clipPath: 'inset(0% 0% 0% 0%)' },
      ], { duration: 720, delay: p.delay + 200 + i * 70, easing: EASE_IO, fill: 'backwards' }));
    });
    if (elapsed > 0) anims.forEach((a) => { a.currentTime = Math.min(elapsed, 1400); });
  }

  /* ---------- 6. Headings rise into focus ---------- */
  function runHeading(el, index) {
    unpend(el);
    const delay = index * 70;
    if (reduced) { fade(el, delay); return; }
    play(el, [
      { transform: 'translateY(22px)', opacity: 0, filter: 'blur(6px)' },
      { transform: 'translateY(0px)', opacity: 1, filter: 'blur(0px)' },
    ], { duration: 820, delay, easing: EASE, fill: 'backwards' });
  }

  /* ---------- Small pops: milestones, roster chips, loved items ---------- */
  function runPop(el, delay, from) {
    unpend(el);
    if (reduced) { fade(el, delay); return; }
    play(el, [
      { transform: from, opacity: 0 },
      { transform: 'none', opacity: 1, offset: 0.35 },
      { transform: 'none', opacity: 1 },
    ], { duration: 640, delay, easing: SPRING, fill: 'backwards' });
  }

  /* ---------- Reveal dispatcher ---------- */
  let lovedSeen = false;
  function onReveal(entries) {
    const groups = new Map();
    entries.forEach((entry) => {
      if (!entry.isIntersecting) return;
      const el = entry.target;
      revealIO.unobserve(el);
      const m = meta.get(el);
      if (!m) { unpend(el); return; }
      const g = m.kind + '|' + (m.kind === 'heading' ? 'h' : el.parentElement && el.parentElement.id);
      if (!groups.has(g)) groups.set(g, []);
      groups.get(g).push(el);
    });
    groups.forEach((els) => {
      els.sort(byDomOrder).forEach((el, i) => reveal(el, i));
    });
  }

  function reveal(el, i) {
    const m = meta.get(el);
    if (!m || !el.classList.contains('mg-pending')) return;
    if (!el.isConnected || !el.parentElement) return; // re-rendered away while waiting to reveal
    if (m.kind === 'card') {
      const p = swirlParams(el, i);
      played.set(m.key, { t: performance.now(), params: p });
      runSwirl(el, p);
    } else if (m.kind === 'heading') {
      runHeading(el, i);
    } else if (m.kind === 'loved') {
      lovedSeen = true;
      played.set(m.key, { t: performance.now() });
      runPop(el, i * 60, 'translateY(18px) scale(0.97)');
    } else {
      unpend(el);
    }
  }

  /* ---------- Scan: mark new, unplayed nodes after any re-render ---------- */
  function scanCards() {
    CARD_GRIDS.forEach((id) => {
      const grid = document.getElementById(id);
      if (!grid) return;
      $$(':scope > .recommendation, :scope > .experience-card', grid).forEach((card) => {
        if (meta.has(card)) return;
        const key = cardKey(card);
        if (!key) return;
        if (heldKey && key === heldKey) { card.classList.add('mg-held'); anyHeld = true; }
        const info = played.get(key);
        if (info) {
          meta.set(card, { kind: 'card', key });
          const elapsed = performance.now() - info.t;
          if (info.params && elapsed < CARD_TOTAL && !reduced) runSwirl(card, info.params, elapsed);
          return;
        }
        watch(card, 'card', key);
      });
    });
  }

  /* ---------- 3. Pool numbers, progress bar, milestones, roster chips, vote bars ---------- */
  const finder = document.getElementById('finder');
  let finderSeen = false;
  let poolCounted = false;

  function countUp(el) {
    const target = el.textContent;
    const m = target.match(/^(\D*?)(\d[\d,]*(?:\.\d+)?)(.*)$/);
    if (!m) return false;
    const value = parseFloat(m[2].replace(/,/g, ''));
    if (!value || reduced) return true;
    const decimals = (m[2].split('.')[1] || '').length;
    const fmt = (v) => m[1] + v.toLocaleString('en-GB', { minimumFractionDigits: decimals, maximumFractionDigits: decimals }) + m[3];
    const start = performance.now();
    const duration = 900;
    let last = null;
    const frame = (now) => {
      if (last !== null && el.textContent !== last) return; // pool.js wrote a new value: let it win
      const p = Math.min(1, (now - start) / duration);
      if (p >= 1) { el.textContent = target; last = target; return; }
      const eased = 1 - Math.pow(1 - p, 3);
      last = fmt(decimals ? value * eased : Math.round(value * eased));
      el.textContent = last;
      requestAnimationFrame(frame);
    };
    last = fmt(0);
    el.textContent = last;
    requestAnimationFrame(frame);
    // Fallback: if rAF is throttled (hidden tab) never leave a mid-count number behind.
    setTimeout(() => { if (el.textContent === last && last !== target) el.textContent = target; }, duration + 600);
    return true;
  }

  function tryPoolCount() {
    if (poolCounted || !finderSeen) return;
    const min = document.getElementById('pool-min');
    const max = document.getElementById('pool-max');
    if (!min || !max) return;
    if (!/\d/.test(min.textContent) || !/\d/.test(max.textContent)) return; // still "—": wait for pool.js
    poolCounted = true;
    countUp(min);
    countUp(max);
  }

  function fillProgress() {
    if (reduced) return;
    ['pool-progress-possible', 'pool-progress-comfortable'].forEach((id, i) => {
      const bar = document.getElementById(id);
      if (!bar) return;
      play(bar, [{ transform: 'scaleX(0)' }, { transform: 'scaleX(1)' }],
        { duration: 1100, delay: 120 + i * 110, easing: SPRING, fill: 'backwards' });
    });
  }

  function fillVotes() {
    if (reduced) return;
    $$('.vote-bar > span').forEach((bar, i) => {
      const to = bar.style.transform || '';
      const m = to.match(/scaleX\(\s*([\d.]+)/);
      if (!m || !(parseFloat(m[1]) > 0)) return; // nothing to fill yet
      play(bar, [{ transform: 'scaleX(0)' }, { transform: to }],
        { duration: 900, delay: 260 + i * 80, easing: SPRING });
    });
  }

  // Each finder block starts its own piece when it enters view (on a phone the finder is
  // several screens tall, so one trigger for the whole section would play most of it off-screen).
  const seen = { amounts: false, milestones: false, chips: false };
  function scanFinderBits(initialKind) {
    const fresh = [];
    $$('#pool-milestones > .pool-milestone').forEach((el) => {
      if (meta.has(el)) return;
      const key = 'ms:' + textKey(el.querySelector('strong') || el) + '|' + textKey(el.querySelector('span > span') || el);
      meta.set(el, { kind: 'milestone', key });
      if (!played.has(key)) fresh.push([el, key, 'milestones']);
    });
    $$('#pool-roster li').forEach((el) => {
      if (meta.has(el)) return;
      const key = 'chip:' + (el.dataset.key || textKey(el)); // gift icons have no text, so they carry a key
      meta.set(el, { kind: 'chip', key });
      if (!played.has(key)) fresh.push([el, key, 'chips']);
    });
    const counters = { milestones: 0, chips: 0 };
    fresh.forEach(([el, key, kind]) => {
      if (!seen[kind]) { el.classList.add('mg-pending'); ensureSweep(); return; }
      // After the first view, a newcomer (someone joins the pool) pops in on its own.
      played.set(key, { t: performance.now() });
      const i = counters[kind]++;
      const lead = initialKind === kind ? 160 : 0;
      if (kind === 'milestones') runPop(el, lead + i * 70, 'translateY(10px) scale(0.92)');
      else runPop(el, lead + i * 45, 'translateY(6px) scale(0.86)');
    });
  }
  function releaseFinder(kind) {
    if (seen[kind]) return;
    seen[kind] = true;
    const sel = kind === 'milestones' ? '#pool-milestones > .pool-milestone' : '#pool-roster li';
    $$(sel).forEach((el) => { const m = meta.get(el); if (m) played.delete(m.key); meta.delete(el); });
    scanFinderBits(kind);
  }
  function onceInView(el, fn) {
    if (!el) return;
    const io = new IntersectionObserver((entries) => {
      if (!entries.some((e) => e.isIntersecting)) return;
      io.disconnect();
      fn();
    }, { threshold: 0.35 });
    io.observe(el);
  }
  if (finder) {
    onceInView($('.pool-estimated-total', finder), () => { finderSeen = true; tryPoolCount(); });
    onceInView(document.getElementById('pool-progress-panel'), () => { fillProgress(); releaseFinder('milestones'); });
    onceInView(document.getElementById('pool-roster'), () => releaseFinder('chips'));
    onceInView($('.vote-options', finder), fillVotes);
  }

  /* ---------- 5. Most loved: FLIP on re-render ---------- */
  const lovedList = document.getElementById('loved-list');
  const lovedTops = new Map();
  const lovedKey = (li) => {
    const b = li.querySelector('[data-loved-open]');
    return b ? 'loved:' + b.dataset.lovedOpen : null;
  };
  const relTop = (li) => (li.offsetParent === lovedList ? li.offsetTop : li.offsetTop - lovedList.offsetTop);
  function measureLoved() {
    lovedTops.clear();
    if (!lovedList) return;
    $$(':scope > li', lovedList).forEach((li) => { const k = lovedKey(li); if (k) lovedTops.set(k, relTop(li)); });
  }
  function onLovedChange() {
    if (!lovedList) return;
    let fresh = 0;
    $$(':scope > li', lovedList).forEach((li) => {
      if (meta.has(li)) return;
      const key = lovedKey(li);
      if (!key) return;
      if (!lovedSeen) {
        if (!played.has(key)) watch(li, 'loved', key);
        else meta.set(li, { kind: 'loved', key });
        return;
      }
      meta.set(li, { kind: 'loved', key });
      const before = lovedTops.get(key);
      if (before !== undefined) {
        const delta = before - relTop(li);
        if (Math.abs(delta) > 1 && !reduced) {
          // The item climbing the ranking passes over the one it overtakes.
          if (delta > 0) {
            li.style.position = 'relative';
            li.style.zIndex = '1';
            setTimeout(() => { li.style.position = ''; li.style.zIndex = ''; }, 700);
          }
          play(li,[{ transform: `translateY(${delta}px)` }, { transform: 'translateY(0px)' }], { duration: 620, easing: SPRING });
        }
      } else if (!played.has(key) || !lovedTops.size) {
        played.set(key, { t: performance.now() });
        runPop(li, (fresh++) * 55, 'translateY(14px) scale(0.97)');
      }
    });
    measureLoved();
  }

  /* ---------- Headings (static nodes) ---------- */
  const headingSel = ['#finder-title',
    '#experiences .section-heading .eyebrow', '#experiences-title', '#loved-title', '.good-to-know h2'];
  headingSel.forEach((sel) => $$(sel).forEach((el) => watch(el, 'heading', null)));

  /* ---------- 4. Hearts: pop + floating +1 and tiny hearts ---------- */
  let layer = null;
  const HEART_PATH = 'M20.8 4.6a5.5 5.5 0 0 0-7.8 0L12 5.7l-1.1-1.1a5.5 5.5 0 0 0-7.8 7.8L12 21l8.8-8.6a5.5 5.5 0 0 0 0-7.8Z';
  function getLayer() {
    if (layer && layer.isConnected) return layer;
    layer = document.createElement('div');
    layer.className = 'mg-float-layer';
    layer.setAttribute('aria-hidden', 'true');
    document.body.appendChild(layer);
    return layer;
  }
  function floatBit(node, keyframes, timing) {
    getLayer().appendChild(node);
    const anim = play(node, keyframes, timing);
    const remove = () => node.remove();
    anim.addEventListener('finish', remove);
    anim.addEventListener('cancel', remove);
    setTimeout(remove, (timing.duration || 0) + (timing.delay || 0) + 400);
  }
  function burst(rect, on) {
    const cx = rect.left + rect.width / 2;
    const cy = rect.top + rect.height / 2;
    const plus = document.createElement('span');
    plus.className = 'mg-plus' + (on ? '' : ' is-minus');
    plus.textContent = on ? '+1' : '−1';
    plus.style.left = (cx - 9) + 'px';
    plus.style.top = (rect.top - 6) + 'px';
    if (reduced) {
      floatBit(plus, [{ opacity: 0 }, { opacity: 1, offset: 0.3 }, { opacity: 0 }], { duration: 700, easing: 'ease-out' });
      return;
    }
    floatBit(plus, [
      { transform: 'translateY(6px) scale(0.8)', opacity: 0 },
      { transform: 'translateY(-10px) scale(1.08)', opacity: 1, offset: 0.25 },
      { transform: 'translateY(-38px) scale(1)', opacity: 0 },
    ], { duration: 950, easing: EASE });
    const count = on ? 6 : 4;
    for (let i = 0; i < count; i++) {
      const h = document.createElement('span');
      h.className = 'mg-mini-heart';
      h.style.left = (cx - 6) + 'px';
      h.style.top = (cy - 6) + 'px';
      if (!on) h.style.color = '#9c614b';
      h.innerHTML = '<svg viewBox="0 0 24 24"><path d="' + HEART_PATH + '"/></svg>';
      const spread = (i / (count - 1) - 0.5) * (on ? 120 : 80) + (Math.random() * 16 - 8);
      const dist = (on ? 34 : 22) + Math.random() * 22;
      const rad = (spread - 90) * Math.PI / 180;
      const dx = Math.cos(rad) * dist;
      const dy = on ? Math.sin(rad) * dist : Math.abs(Math.sin(rad)) * dist * 0.6;
      const spin = (Math.random() * 50 - 25).toFixed(1);
      floatBit(h, [
        { transform: 'translate(0px, 0px) scale(0.5) rotate(0deg)', opacity: 0 },
        { transform: `translate(${(dx * 0.5).toFixed(1)}px, ${(dy * 0.5).toFixed(1)}px) scale(1) rotate(${spin / 2}deg)`, opacity: 1, offset: 0.3 },
        { transform: `translate(${dx.toFixed(1)}px, ${(dy - (on ? 14 : -6)).toFixed(1)}px) scale(0.7) rotate(${spin}deg)`, opacity: 0 },
      ], { duration: 760 + Math.random() * 260, delay: i * 35, easing: EASE });
    }
  }
  function popHeart(button, on) {
    if (!button || reduced) return;
    const icon = button.querySelector('.icon') || button.querySelector('svg');
    if (icon) {
      play(icon, on
        ? [{ transform: 'scale(1)' }, { transform: 'scale(1.45)', offset: 0.28 }, { transform: 'scale(0.92)', offset: 0.6 }, { transform: 'scale(1)' }]
        : [{ transform: 'scale(1)' }, { transform: 'scale(0.78)', offset: 0.35 }, { transform: 'scale(1)' }],
      { duration: on ? 560 : 360, easing: EASE });
    }
    const count = button.querySelector('.heart-count');
    if (count) {
      play(count, [{ transform: `translateY(${on ? 6 : -6}px)`, opacity: 0.2 }, { transform: 'translateY(0px)', opacity: 1 }],
        { duration: 320, easing: EASE });
    }
  }
  document.addEventListener('click', (event) => {
    const button = event.target && event.target.closest ? event.target.closest('.heart-button[data-save]') : null;
    if (!button) return;
    const key = button.dataset.save;
    const rect = button.getBoundingClientRect();
    // The hovered card is about to be replaced: keep its replacement lifted instead of dipping.
    const hostCard = button.closest('.recommendation, .experience-card');
    if (hostCard && hostCard.matches(':hover')) {
      heldKey = cardKey(hostCard);
      requestAnimationFrame(() => { heldKey = null; });
    }
    const was = button.getAttribute('aria-pressed');
    // app.js re-renders every grid synchronously on a heart; find the replacement on the next frame.
    requestAnimationFrame(() => {
      let best = button.isConnected ? button : null;
      let bestDist = Infinity;
      if (!best) {
        $$('.heart-button[data-save]').forEach((b) => {
          if (b.dataset.save !== key) return;
          const r = b.getBoundingClientRect();
          if (!r.width) return;
          const d = Math.hypot(r.left - rect.left, r.top - rect.top);
          if (d < bestDist) { bestDist = d; best = b; }
        });
      }
      if (!best) return;
      const now = best.getAttribute('aria-pressed');
      if (now === was) return; // e.g. the heart cap: nothing changed, so no +1
      const r = best.getBoundingClientRect();
      popHeart(best, now === 'true');
      burst(r.width ? r : rect, now === 'true');
    });
  }, true);

  /* ---------- Mutation observer: one for all re-rendered containers ---------- */
  const mo = new MutationObserver((records) => {
    let cards = false, finderBits = false, loved = false, pool = false;
    records.forEach((rec) => {
      const t = rec.target.nodeType === 1 ? rec.target : rec.target.parentElement;
      if (!t) return;
      if (lovedList && (t === lovedList || lovedList.contains(t))) loved = true;
      else if (t.closest('#pool-min, #pool-max')) pool = true;
      else if (t.closest('#pool-milestones, #pool-roster')) finderBits = true;
      else cards = true;
    });
    if (cards) scanCards();
    if (finderBits) scanFinderBits(false);
    if (loved) onLovedChange();
    if (pool) tryPoolCount();
  });
  CARD_GRIDS.forEach((id) => { const el = document.getElementById(id); if (el) mo.observe(el, { childList: true }); });
  ['pool-milestones', 'pool-roster'].forEach((id) => { const el = document.getElementById(id); if (el) mo.observe(el, { childList: true, subtree: true }); });
  if (lovedList) mo.observe(lovedList, { childList: true });
  ['pool-min', 'pool-max'].forEach((id) => { const el = document.getElementById(id); if (el) mo.observe(el, { childList: true, characterData: true, subtree: true }); });

  scanCards();
  scanFinderBits(false);
  onLovedChange();
  window.addEventListener('resize', measureLoved, { passive: true });

  /* ---------- Safety net: anything pending that is on screen gets revealed ---------- */
  // Runs only while something is pending; watch() restarts it when app.js adds new cards.
  function ensureSweep() { if (!sweepTimer) sweepTimer = setInterval(sweep, 1500); }
  function sweep() {
    if (document.hidden) return;
    const pending = $$('.mg-pending');
    if (!pending.length) { clearInterval(sweepTimer); sweepTimer = 0; return; }
    const vh = window.innerHeight;
    const visible = pending.filter((el) => {
      const r = el.getBoundingClientRect();
      return r.width > 0 && r.bottom > 0 && r.top < vh;
    });
    if (!visible.length) return;
    visible.forEach((el, i) => {
      const m = meta.get(el);
      if (m && m.kind === 'milestone') { releaseFinder('milestones'); return; }
      if (m && m.kind === 'chip') { releaseFinder('chips'); return; }
      revealIO.unobserve(el);
      if (m && (m.kind === 'card' || m.kind === 'heading' || m.kind === 'loved')) reveal(el, i);
      else unpend(el);
    });
  }
  ensureSweep();
})();

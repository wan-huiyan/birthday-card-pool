// motion-card: the card section's motion (Card Story tumble, the signing stamp-down, wand pops, section entrance).
// Hooks in from the outside only: pool.js re-renders #signatures and #stamps with innerHTML on every keystroke and
// snapshot, so every entrance is kept in a registry keyed by note id / stamp key and re-attached, at the same start
// time, to the replacement element. Nothing is ever hidden by CSS alone: notes and stamps are hidden only by a
// WAAPI animation's backwards fill, so a replaced element without an animation simply shows its end state.
(() => {
  const $ = (id) => document.getElementById(id);
  const section = $('card');
  const stage = $('card-stage');
  const sigs = $('signatures');
  const stampsEl = $('stamps');
  const signedState = $('signed-state');
  if (!section || !stage || !sigs || !('animate' in Element.prototype)) return;

  const mq = window.matchMedia('(prefers-reduced-motion: reduce)');
  let reduced = mq.matches;
  const onMq = (e) => { reduced = e.matches; };
  if (mq.addEventListener) mq.addEventListener('change', onMq); else if (mq.addListener) mq.addListener(onMq);

  const OUT = 'cubic-bezier(0.23, 1, 0.32, 1)';
  const INOUT = 'cubic-bezier(0.77, 0, 0.175, 1)';
  const SOFT = 'cubic-bezier(0.45, 0, 0.55, 1)';
  const now = () => (document.timeline && document.timeline.currentTime) || performance.now();
  const hash = (s) => { let h = 2166136261; for (let i = 0; i < s.length; i++) { h ^= s.charCodeAt(i); h = Math.imul(h, 16777619); } return h >>> 0; };
  const rotOf = (el) => parseFloat(getComputedStyle(el).getPropertyValue('--rot')) || 0;

  /* ---------- registry: entrances that survive pool.js re-renders ---------- */
  const live = new Map(); // key -> { make(el) -> [keyframes, duration], start, end }
  function run(el, key, make, start) {
    const [kf, duration] = make(el);
    const anim = el.animate(kf, { duration, easing: 'linear', fill: 'backwards', id: 'mc' });
    anim.startTime = start;
    live.set(key, { make, start, end: start + duration });
    return anim;
  }
  function reattach(el, key) {
    const r = live.get(key);
    if (!r) return false;
    if (now() >= r.end) { live.delete(key); return false; }
    if (!el.getAnimations().some((a) => a.id === 'mc')) {
      const [kf, duration] = r.make(el);
      el.animate(kf, { duration, easing: 'linear', fill: 'backwards', id: 'mc' }).startTime = r.start;
    }
    return true;
  }

  /* ---------- keyframes ---------- */
  const fade = (ms) => () => [[{ opacity: 0 }, { opacity: 1 }], ms];
  // Card Story: a note tumbles in from above the card in 3D and settles exactly on its own tilt, with a small overshoot.
  function tumble(seed) {
    return (el) => {
      if (reduced) return fade(220)();
      const R = rotOf(el);
      const side = seed % 2 ? 1 : -1;
      const spin = side * (16 + (seed % 14));
      const tf = (x, y, rx, rz) => 'perspective(700px) translate3d(' + x + 'px,' + y + 'px,0) rotateX(' + rx + 'deg) rotateZ(' + rz + 'deg)';
      return [[
        { offset: 0, opacity: 0, transform: tf(side * -18, -120, 64, R + spin), filter: 'blur(6px)', easing: 'cubic-bezier(0.33, 1, 0.68, 1)' },
        { offset: 0.55, opacity: 1, transform: tf(0, 7, -10, R - side * 2.5), filter: 'blur(0px)', easing: SOFT },
        { offset: 0.8, opacity: 1, transform: tf(0, -2, 4, R + side * 0.8), filter: 'blur(0px)', easing: SOFT },
        { offset: 1, opacity: 1, transform: tf(0, 0, 0, R), filter: 'blur(0px)' },
      ], 1000];
    };
  }
  function titleDrop(el) {
    if (reduced) return fade(220)();
    const tf = (y, rx) => 'perspective(700px) translate3d(0,' + y + 'px,0) rotateX(' + rx + 'deg)';
    return [[
      { offset: 0, opacity: 0, transform: tf(-46, 58), filter: 'blur(6px)', easing: 'cubic-bezier(0.33, 1, 0.68, 1)' },
      { offset: 0.6, opacity: 1, transform: tf(4, -8), filter: 'blur(0px)', easing: SOFT },
      { offset: 1, opacity: 1, transform: tf(0, 0), filter: 'blur(0px)' },
    ], 900];
  }
  // Signing: lift, press down, settle (scale 1.08 -> 0.97 -> 1) with a drop-shadow that squashes on the press.
  function stampDown(el) {
    if (reduced) return [[{ opacity: 0.4 }, { opacity: 1 }], 200];
    const R = rotOf(el);
    const tf = (y, s) => 'rotate(' + R + 'deg) translateY(' + y + 'px) scale(' + s + ')';
    const sh = (y, b, a) => 'drop-shadow(0 ' + y + 'px ' + b + 'px rgba(106, 84, 62, ' + a + '))';
    return [[
      { offset: 0, transform: tf(0, 1), filter: sh(0, 0, 0), easing: OUT },
      { offset: 0.3, transform: tf(-6, 1.08), filter: sh(14, 14, 0.34), easing: 'cubic-bezier(0.55, 0, 0.75, 0.2)' },
      { offset: 0.5, transform: tf(1, 0.97), filter: sh(1, 1, 0.32), easing: OUT },
      { offset: 0.75, transform: tf(0, 1.01), filter: sh(2, 3, 0.12), easing: SOFT },
      { offset: 1, transform: tf(0, 1), filter: sh(0, 0, 0) },
    ], 680];
  }
  function stampPop(el) {
    if (reduced) return fade(200)();
    const R = rotOf(el);
    return [[
      { offset: 0, opacity: 0, transform: 'rotate(' + (R - 80) + 'deg) scale(0.3)', easing: OUT },
      { offset: 0.6, opacity: 1, transform: 'rotate(' + (R + 12) + 'deg) scale(1.22)', easing: SOFT },
      { offset: 1, opacity: 1, transform: 'rotate(' + R + 'deg) scale(1)' },
    ], 620];
  }

  /* ---------- state ---------- */
  let opened = false;
  let openAt = 0;
  let firstBatch = true;     // the first non-empty batch after the first open gets the staggered tumble
  const doneNotes = new Set();
  const seenStamps = new Set();
  let signPending = 0;       // timeline time of the last submit, 0 when none
  let signedHidden = signedState ? signedState.hidden : true;

  const stampKey = (n) => 's:' + n.className.replace(/\s*is-fresh/, '') + '|' + (n.getAttribute('style') || '');
  const notePos = (n) => [parseFloat(n.style.top) || 0, parseFloat(n.style.left) || 0];

  function scanNotes(signing) {
    const t = now();
    const fresh = [];
    sigs.querySelectorAll('.signature').forEach((n) => {
      if (n.classList.contains('is-draft')) return; // the tilt slider and dragging drive the draft's transform
      const id = n.dataset.id;
      if (!id) return;
      const key = 'n:' + id;
      if (signing && n.classList.contains('is-own')) {
        doneNotes.add(id);
        if (!reattach(n, key) || !live.get(key).signing) signMoment(n, key);
        return;
      }
      if (reattach(n, key)) return;
      if (doneNotes.has(id) || !opened) return;
      fresh.push(n);
    });
    if (!fresh.length) return;
    fresh.sort((a, b) => { const [at, al] = notePos(a), [bt, bl] = notePos(b); return at - bt || al - bl; });
    const base = firstBatch ? Math.max(0, openAt + 380 - t) : 0;
    firstBatch = false;
    const step = reduced ? 30 : Math.min(70, 1200 / fresh.length);
    fresh.forEach((n, i) => {
      doneNotes.add(n.dataset.id);
      run(n, 'n:' + n.dataset.id, tumble(hash(n.dataset.id)), t + base + i * step);
    });
    return t + base + fresh.length * step;
  }

  function scanStamps(cascadeFrom) {
    if (!stampsEl) return;
    const t = now();
    let i = 0;
    stampsEl.querySelectorAll('.stamp').forEach((n) => {
      const key = stampKey(n);
      if (reattach(n, key)) return;
      if (seenStamps.has(key)) return;
      seenStamps.add(key);
      if (!opened) return; // stamps already on the card at load stay put until the doors open
      const start = cascadeFrom ? cascadeFrom + Math.min(i++ * 28, 600) : t;
      run(n, key, stampPop, start);
    });
  }

  /* ---------- doors open: title first, then the notes, then the sparkles ---------- */
  function onOpen() {
    opened = true;
    openAt = now();
    const title = stage.querySelector('.card-inside-title');
    if (title) run(title, 'title', titleDrop, openAt + 260);
    const notesEnd = scanNotes(false) || openAt + 380;
    // The stamps seen while closed join the cascade once the notes have landed.
    seenStamps.clear();
    scanStamps(notesEnd + (reduced ? 0 : 500));
  }

  /* ---------- signing moment ---------- */
  function signMoment(n, key) {
    run(n, key, stampDown, now());
    live.get(key).signing = true;
    const ink = getComputedStyle(n).getPropertyValue('--ink').trim() || '#344c3c';
    if (!reduced) setTimeout(() => burstFrom(n.isConnected ? n : sigs.querySelector('.signature.is-own'), ink), 330);
    pulseCount();
  }

  let burstLayer = null;
  const HEART = '<svg viewBox="0 0 24 24"><path d="M12 21s-7.5-4.6-9.6-9.2C.9 8.4 3 4.5 6.7 4.5c2.2 0 3.6 1.3 5.3 3.3 1.7-2 3.1-3.3 5.3-3.3 3.7 0 5.8 3.9 4.3 7.3C19.5 16.4 12 21 12 21Z"/></svg>';
  const SPARK = '<svg viewBox="0 0 24 24"><path d="M12 1c.9 5.6 2.4 7.1 8 8-5.6.9-7.1 2.4-8 8-.9-5.6-2.4-7.1-8-8 5.6-.9 7.1-2.4 8-8Z"/></svg>';
  function burstFrom(note, ink) {
    if (reduced) return;
    let r = note && note.getBoundingClientRect();
    const vw = window.innerWidth, vh = window.innerHeight;
    const visible = r && r.width && r.bottom > 40 && r.top < vh - 40 && r.right > 20 && r.left < vw - 20;
    if (!visible) { const alt = $('sign-title'); r = alt && alt.getBoundingClientRect(); }
    if (!r || !r.width) return;
    const cx = Math.min(vw - 10, Math.max(10, r.left + r.width / 2));
    const cy = Math.min(vh - 10, Math.max(10, r.top + r.height / 2));
    if (!burstLayer || !burstLayer.isConnected) {
      burstLayer = document.createElement('div');
      burstLayer.className = 'mc-burst';
      burstLayer.setAttribute('aria-hidden', 'true');
      document.body.appendChild(burstLayer);
    }
    const count = 14;
    const reach = Math.max(70, Math.min(150, r.width * 0.6));
    for (let i = 0; i < count; i++) {
      const p = document.createElement('span');
      const kind = i % 4;
      p.className = 'mc-p mc-p' + kind;
      if (kind === 0) p.innerHTML = HEART;
      else if (kind === 1) p.innerHTML = SPARK;
      p.style.left = cx + 'px';
      p.style.top = cy + 'px';
      p.style.color = i % 3 === 2 ? 'color-mix(in srgb, ' + ink + ' 55%, #fffcf6)' : ink;
      burstLayer.appendChild(p);
      const a = (i / count) * Math.PI * 2 + (Math.random() - 0.5) * 0.5;
      const d = reach * (0.7 + Math.random() * 0.45);
      const dx = Math.cos(a) * d, dy = Math.sin(a) * d;
      const spin = (Math.random() - 0.5) * 300;
      const anim = p.animate([
        { transform: 'translate(-50%,-50%) translate(0,0) rotate(0deg) scale(0.4)', opacity: 1, easing: 'cubic-bezier(0.16, 1, 0.3, 1)' },
        { offset: 0.7, transform: 'translate(-50%,-50%) translate(' + dx + 'px,' + dy + 'px) rotate(' + spin * 0.8 + 'deg) scale(1)', opacity: 1, easing: SOFT },
        { transform: 'translate(-50%,-50%) translate(' + dx * 1.08 + 'px,' + (dy * 1.08 + 18) + 'px) rotate(' + spin + 'deg) scale(0.7)', opacity: 0 },
      ], { duration: 820 + Math.random() * 260, delay: Math.random() * 40, easing: 'linear', fill: 'both' });
      anim.onfinish = () => p.remove();
      anim.oncancel = () => p.remove();
    }
  }

  function pulseCount() {
    const c = $('card-count');
    if (!c || reduced) return;
    const note = c.parentElement;
    const end = note && getComputedStyle(note).alignItems.indexOf('end') !== -1;
    c.style.transformOrigin = end ? 'right center' : 'left center';
    c.animate([
      { transform: 'translateY(0) scale(1)', easing: OUT },
      { offset: 0.35, transform: 'translateY(-2px) scale(1.14)', easing: SOFT },
      { transform: 'translateY(0) scale(1)' },
    ], { duration: 560, delay: 380 });
  }

  /* ---------- observers ---------- */
  new MutationObserver(() => {
    if (!opened && stage.classList.contains('is-open')) onOpen();
  }).observe(stage, { attributes: true, attributeFilter: ['class'] });

  const contentObs = new MutationObserver(() => {
    let signing = false;
    if (signedState) {
      const hidden = signedState.hidden;
      if (signedHidden && !hidden && signPending && now() - signPending < 10000) { signing = true; signPending = 0; }
      signedHidden = hidden;
    }
    scanNotes(signing);
    scanStamps(0);
  });
  contentObs.observe(sigs, { childList: true });
  if (stampsEl) contentObs.observe(stampsEl, { childList: true });
  if (signedState) contentObs.observe(signedState, { attributes: true, attributeFilter: ['hidden'] });

  document.addEventListener('submit', (e) => { if (e.target && e.target.id === 'sign-form') signPending = now(); }, true);
  document.addEventListener('click', (e) => { if (e.target.closest && e.target.closest('#pool-cancel')) signPending = 0; }, true);

  // Anything already on the card before the doors open is recorded, so it waits for the open instead of popping.
  scanStamps(0);
  if (stage.classList.contains('is-open')) onOpen();

  /* ---------- section entrance: heading words and the sign panel rise into focus, once ---------- */
  const h2 = section.querySelector('.card-heading h2');
  const panel = $('sign-panel');
  if (h2 && !h2.querySelector('.mc-word')) {
    // Wrap words (not letters) so line breaks and screen-reader text stay the same.
    const text = h2.textContent;
    h2.setAttribute('aria-label', text);
    h2.innerHTML = text.split(/(\s+)/).map((w) => (/^\s+$/.test(w) || !w ? w : '<span class="mc-word" aria-hidden="true">' + w.replace(/[&<>]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;' }[c])) + '</span>')).join('');
  }
  let revealed = false;
  function reveal() {
    if (revealed) return;
    revealed = true;
    section.classList.add('mc-in');
    const words = h2 ? h2.querySelectorAll('.mc-word') : [];
    words.forEach((w, i) => {
      const kf = reduced ? [{ opacity: 0 }, { opacity: 1 }] : [
        { opacity: 0, transform: 'translateY(0.55em) rotate(' + (i % 2 ? 6 : -6) + 'deg)', filter: 'blur(6px)', easing: OUT },
        { offset: 0.65, opacity: 1, transform: 'translateY(-0.06em) rotate(' + (i % 2 ? -1 : 1) + 'deg)', filter: 'blur(0px)', easing: SOFT },
        { opacity: 1, transform: 'translateY(0) rotate(0deg)', filter: 'blur(0px)' },
      ];
      w.animate(kf, { duration: reduced ? 260 : 820, delay: i * (reduced ? 0 : 70), fill: 'backwards' });
    });
    if (panel) {
      const kf = reduced ? [{ opacity: 0 }, { opacity: 1 }] : [
        { opacity: 0, transform: 'translateY(36px) scale(0.98)', filter: 'blur(8px)' },
        { opacity: 1, transform: 'translateY(0) scale(1)', filter: 'blur(0px)' },
      ];
      panel.animate(kf, { duration: reduced ? 260 : 900, delay: reduced ? 0 : 140 + words.length * 50, easing: OUT, fill: 'backwards' });
    }
  }
  const inView = () => { const r = section.getBoundingClientRect(); return r.top < window.innerHeight * 0.85 && r.bottom > 0; };
  if ('IntersectionObserver' in window) {
    const io = new IntersectionObserver((list) => {
      if (list.some((e) => e.isIntersecting)) { io.disconnect(); reveal(); }
    }, { rootMargin: '0px 0px -15% 0px' });
    io.observe(section);
    // Fallbacks: keyboard focus inside the section, and a slow position check in case the observer misses.
    section.addEventListener('focusin', reveal, { once: true });
    const timer = setInterval(() => { if (revealed) clearInterval(timer); else if (inView()) { reveal(); clearInterval(timer); } }, 1500);
    document.documentElement.classList.add('motion-card-ready');
  } else {
    reveal();
  }
})();

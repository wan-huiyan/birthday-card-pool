// motion-hero.js: hero entrance, birthday-name sticker letters (h1 data-sticker-word), floating clay
// objects, sticky paper header and page heading reveals.
// Plain script semantics (no import/export) so `node --check` passes.
(function () {
  'use strict';
  if (typeof document === 'undefined') return;

  const root = document.documentElement;
  const hero = document.querySelector('.birthday-hero');
  const header = document.querySelector('.site-header');
  const mqReduce = matchMedia('(prefers-reduced-motion: reduce)');
  const mqFine = matchMedia('(hover: hover) and (pointer: fine)');
  const mqPhone = matchMedia('(max-width: 650px)');
  let reduce = mqReduce.matches;

  const EASE_OUT = 'cubic-bezier(0.23, 1, 0.32, 1)';
  const supportsLinear = typeof CSS !== 'undefined' && CSS.supports && CSS.supports('transition-timing-function', 'linear(0, 1)');

  // Damped spring sampled into a CSS linear() easing (overshoots past 1).
  function spring(stiffness, damping, samples) {
    if (!supportsLinear) return 'cubic-bezier(0.34, 1.56, 0.64, 1)';
    const n = samples || 40;
    const pts = [];
    let x = 0, v = 0;
    const dt = 1 / 60;
    const raw = [];
    for (let i = 0; i < 600; i++) {
      const a = stiffness * (1 - x) - damping * v;
      v += a * dt; x += v * dt;
      raw.push(x);
      if (i > 20 && Math.abs(1 - x) < 0.001 && Math.abs(v) < 0.01) break;
    }
    for (let i = 0; i <= n; i++) {
      const idx = Math.round((i / n) * (raw.length - 1));
      pts.push(i === n ? 1 : +raw[idx].toFixed(4));
    }
    pts[0] = 0;
    return 'linear(' + pts.join(', ') + ')';
  }
  const SPRING_POP = spring(170, 13);
  const SPRING_SOFT = spring(120, 15);
  root.style.setProperty('--mh-spring', SPRING_POP);

  const entrance = [];
  function anim(el, frames, opts) {
    if (!el || !el.animate) return null;
    const a = el.animate(frames, Object.assign({ fill: 'backwards', easing: EASE_OUT }, opts));
    entrance.push(a);
    return a;
  }

  /* ---------- clay art (inline SVG) ---------- */
  let uidN = 0;
  function rg(id, a, b, c) {
    return '<radialGradient id="' + id + '" cx="34%" cy="28%" r="78%"><stop offset="0" stop-color="' + a + '"/><stop offset=".55" stop-color="' + b + '"/><stop offset="1" stop-color="' + c + '"/></radialGradient>';
  }
  const ART = {
    cake(u) {
      return [rg(u + 'a', '#fff1f3', '#f4c3cf', '#d6889f') + rg(u + 'b', '#fffefa', '#fff3e2', '#e7cfb3') + rg(u + 'c', '#fff0b0', '#f4b942', '#d4831b'),
        '<rect x="12" y="30" width="40" height="24" rx="7" fill="url(#' + u + 'a)"/>' +
        '<path d="M12 37c0-5 4-9 8-9h24c4 0 8 4 8 9 0 3-3 4-5 2-2 3-5 3-7 0-2 3-6 3-8 0-2 3-6 3-8 0-2 3-5 3-7 0-2 2-5 1-5-2z" fill="url(#' + u + 'b)"/>' +
        '<rect x="29.5" y="14" width="5" height="15" rx="2.2" fill="#c4527a"/>' +
        '<path d="M32 4c3 4 4.5 6 4.5 8.5a4.5 4.5 0 0 1-9 0C27.5 10 29 8 32 4z" fill="url(#' + u + 'c)"/>' +
        '<circle cx="20" cy="46" r="1.8" fill="#c4527a"/><circle cx="31" cy="48" r="1.8" fill="#8fae7c"/><circle cx="42" cy="45" r="1.8" fill="#f2c14e"/>'];
    },
    hat(u) {
      return [rg(u + 'a', '#ffd9e4', '#e07fa0', '#b0426a') + rg(u + 'b', '#fff3c4', '#f2c14e', '#c98a1c'),
        '<path d="M32 8 50 50c-10 5.5-26 5.5-36 0z" fill="url(#' + u + 'a)"/>' +
        '<path class="ln" d="M25 27c4.5 1.8 9.5 1.8 14 0M19.5 39c8 3 17 3 25 0" fill="none" stroke="#fffcf6" stroke-width="3" stroke-linecap="round"/>' +
        '<circle cx="32" cy="8" r="6" fill="url(#' + u + 'b)"/>'];
    },
    heart(u) {
      return [rg(u + 'a', '#ffc6d6', '#d9668e', '#a3375e'),
        '<path d="M32 54C18 44 8 35 8 23c0-7 5-12 12-12 5 0 9 3 12 7 3-4 7-7 12-7 7 0 12 5 12 12 0 12-10 21-24 31z" fill="url(#' + u + 'a)"/>' +
        '<ellipse cx="20" cy="21" rx="5" ry="3" fill="#fff" opacity=".55" transform="rotate(-32 20 21)"/>'];
    },
    balloon(u) {
      return [rg(u + 'a', '#e3eed5', '#8fae7c', '#557650'),
        '<ellipse cx="32" cy="25" rx="16" ry="19" fill="url(#' + u + 'a)"/>' +
        '<path d="M29 43.5h6l-3 4.5z" fill="#557650"/>' +
        '<path class="ln" d="M32 48c-4 4 4 7 0 12" fill="none" stroke="#9c614b" stroke-width="1.8" stroke-linecap="round"/>' +
        '<ellipse cx="25" cy="17" rx="4" ry="6" fill="#fff" opacity=".45" transform="rotate(24 25 17)"/>'];
    },
    bowl(u) {
      return [rg(u + 'a', '#f3cbb2', '#c07a5c', '#844733'),
        '<path d="M8 28h48c0 14-10 24-24 24S8 42 8 28z" fill="url(#' + u + 'a)"/>' +
        '<ellipse cx="32" cy="28" rx="24" ry="6" fill="#ebbda1"/>' +
        '<ellipse cx="32" cy="28" rx="19" ry="3.6" fill="#844733" opacity=".5"/>' +
        '<path class="ln" d="M13 37c12 4 26 4 38 0" fill="none" stroke="#fffcf6" stroke-width="2.4" stroke-linecap="round" opacity=".8"/>' +
        '<rect x="24" y="50" width="16" height="5" rx="2.5" fill="#844733"/>'];
    },
    bottle(u) {
      return [rg(u + 'a', '#fff0f5', '#f0b6c9', '#c97896') + rg(u + 'b', '#fff3c4', '#e8c062', '#b98322'),
        '<rect x="27" y="16" width="10" height="9" rx="2" fill="#e8d3a4"/>' +
        '<rect x="14" y="24" width="36" height="32" rx="10" fill="url(#' + u + 'a)"/>' +
        '<rect x="23" y="5" width="18" height="12" rx="5" fill="url(#' + u + 'b)"/>' +
        '<rect x="22" y="35" width="20" height="11" rx="3" fill="#fffcf6"/>' +
        '<path d="M32 43.5c-3-2-4.5-3.4-4.5-5 0-1.3 1-2 2.1-2 1 0 1.8.6 2.4 1.4.6-.8 1.4-1.4 2.4-1.4 1.1 0 2.1.7 2.1 2 0 1.6-1.5 3-4.5 5z" fill="#c4527a"/>'];
    },
    star(u) {
      return [rg(u + 'a', '#fff3c0', '#f2c14e', '#c4841a'),
        '<path d="M32 6l7.6 15.6 17.2 2.5-12.4 12.1 2.9 17.1L32 45.2l-15.3 8.1 2.9-17.1L7.2 24.1l17.2-2.5z" fill="url(#' + u + 'a)" stroke-linejoin="round"/>' +
        '<ellipse cx="26" cy="22" rx="3.5" ry="2.2" fill="#fff" opacity=".6" transform="rotate(-30 26 22)"/>'];
    },
    sparkle(u) {
      return [rg(u + 'a', '#fff6d2', '#f2c14e', '#c98a1c'),
        '<path d="M32 4c2 14 6 18 20 20-14 2-18 6-20 20-2-14-6-18-20-20 14-2 18-6 20-20z" fill="url(#' + u + 'a)"/>'];
    },
    blobRose(u) {
      return [rg(u + 'a', '#ffd2df', '#e07fa0', '#b0426a'),
        '<path d="M14 32c0-10 9-18 19-16s15 11 11 20-15 13-22 9-8-7-8-13z" fill="url(#' + u + 'a)"/>'];
    },
    blobSage(u) {
      return [rg(u + 'a', '#e6efd9', '#9db58a', '#62805a'),
        '<path d="M16 30c2-9 12-14 21-11s12 12 7 19-15 10-21 6-8-8-7-14z" fill="url(#' + u + 'a)"/>'];
    },
    slice(u) {
      return [rg(u + 'a', '#fde3e8', '#f0b3c2', '#cf7f98') + rg(u + 'b', '#fffefa', '#fff2df', '#e3c9aa'),
        '<path d="M10 34 54 20v26L10 54z" fill="url(#' + u + 'a)"/>' +
        '<path d="M10 34 54 20 47 13 8 28z" fill="url(#' + u + 'b)"/>' +
        '<path class="ln" d="M10 44 54 33" fill="none" stroke="#fffcf6" stroke-width="3"/>' +
        '<circle cx="42" cy="14" r="5" fill="#c4527a"/>'];
    },
    // Generic clay pieces for gift categories (same recipe: radial-gradient shading + a soft highlight).
    gift(u) {
      return [rg(u + 'a', '#ffd9e4', '#e07fa0', '#b0426a') + rg(u + 'b', '#fff3c4', '#f2c14e', '#c98a1c'),
        '<rect x="10" y="28" width="44" height="28" rx="6" fill="url(#' + u + 'a)"/>' +
        '<rect x="7" y="20" width="50" height="11" rx="5" fill="url(#' + u + 'a)"/>' +
        '<rect x="28" y="20" width="8" height="36" fill="url(#' + u + 'b)"/>' +
        '<path d="M31 20c-5-9-15-11-16-6-1 4 7 6 16 6zm2 0c5-9 15-11 16-6 1 4-7 6-16 6z" fill="url(#' + u + 'b)"/>' +
        '<ellipse cx="17" cy="38" rx="2.6" ry="6" fill="#fff" opacity=".35" transform="rotate(-8 17 38)"/>'];
    },
    book(u) {
      return [rg(u + 'a', '#e3eed5', '#8fae7c', '#557650') + rg(u + 'b', '#fffefa', '#fff3e2', '#e7cfb3'),
        '<path d="M8 16c8-4 17-4 24 1v38c-7-5-16-5-24-1z" fill="url(#' + u + 'a)"/>' +
        '<path d="M56 16c-8-4-17-4-24 1v38c7-5 16-5 24-1z" fill="url(#' + u + 'a)"/>' +
        '<path d="M12 19c6-2 13-2 18 1v31c-5-3-12-3-18-1zM52 19c-6-2-13-2-18 1v31c5-3 12-3 18-1z" fill="url(#' + u + 'b)"/>' +
        '<path class="ln" d="M16 27c4-1 8-1 11 1M16 33c4-1 8-1 11 1M37 28c3-2 7-2 11-1" fill="none" stroke="#c9a98a" stroke-width="1.6" stroke-linecap="round"/>' +
        '<path d="M44 18v12l3-2 3 2V17" fill="#c4527a"/>'];
    },
    cup(u) {
      return [rg(u + 'a', '#fffefa', '#f2e3c9', '#cdb08a') + rg(u + 'b', '#f3cbb2', '#c07a5c', '#844733'),
        '<path d="M44 30h5a8 8 0 0 1 0 16h-5" fill="none" stroke="#cdb08a" stroke-width="5"/>' +
        '<path d="M10 24h36v14c0 10-8 17-18 17S10 48 10 38z" fill="url(#' + u + 'a)"/>' +
        '<ellipse cx="28" cy="24" rx="18" ry="5" fill="url(#' + u + 'b)"/>' +
        '<path class="ln" d="M22 8c-3 3 3 5 0 9m8-9c-3 3 3 5 0 9" fill="none" stroke="#e7cfb3" stroke-width="2.2" stroke-linecap="round"/>' +
        '<ellipse cx="17" cy="36" rx="2.6" ry="6" fill="#fff" opacity=".45" transform="rotate(-8 17 36)"/>'];
    },
    plant(u) {
      return [rg(u + 'a', '#e3eed5', '#8fae7c', '#557650') + rg(u + 'b', '#f3cbb2', '#c07a5c', '#844733'),
        '<path d="M32 36C20 34 13 26 14 16c10 1 17 8 18 20z" fill="url(#' + u + 'a)"/>' +
        '<path d="M32 36c12-2 19-10 18-20-10 1-17 8-18 20z" fill="url(#' + u + 'a)"/>' +
        '<path d="M32 36c-3-10 0-20 0-28 4 6 4 18 0 28z" fill="url(#' + u + 'a)"/>' +
        '<path d="M16 36h32l-4 20H20z" fill="url(#' + u + 'b)"/>' +
        '<rect x="13" y="34" width="38" height="7" rx="3.5" fill="#ebbda1"/>'];
    },
    pot(u) {
      return [rg(u + 'a', '#f3cbb2', '#c07a5c', '#844733'),
        '<path d="M22 15h20v6c8 4 12 11 12 19 0 10-9 16-22 16S10 50 10 40c0-8 4-15 12-19z" fill="url(#' + u + 'a)"/>' +
        '<rect x="19" y="10" width="26" height="7" rx="3.5" fill="#ebbda1"/>' +
        '<path class="ln" d="M14 38c11 4 25 4 36 0" fill="none" stroke="#fffcf6" stroke-width="2.4" stroke-linecap="round" opacity=".8"/>'];
    }
  };
  function svgArt(name, outlined) {
    const u = 'mh' + (++uidN);
    const pair = ART[name](u);
    return '<svg viewBox="0 0 64 64" aria-hidden="true" focusable="false"><defs>' + pair[0] + '</defs>' +
      (outlined ? '<g class="mh-ol">' + pair[1].replace(/ id="[^"]*"/g, '') + '</g>' : '') +
      '<g>' + pair[1] + '</g></svg>';
  }

  /* ---------- 1 + 2. split the h1 (words, and the sticker word into sticker letters) ---------- */
  const h1 = hero && hero.querySelector('#hero-title');
  const words = [];
  const letters = [];
  // The build writes the sticker word (the first word of the birthday name) and the sticker art list
  // onto the h1. Stickers and tilts cycle, so a name of any length gets one per letter.
  const STICKER_WORD = (h1 && h1.dataset.stickerWord) || '';
  const STICKERS = ((h1 && h1.dataset.stickers) || 'cake hat heart balloon star sparkle gift').split(/\s+/).filter(function (k) { return ART[k]; });
  if (!STICKERS.length) STICKERS.push('heart');
  const TILT = [-12, 9, -6, 11, -9, 7, -14];

  function splitHeading() {
    if (!h1 || h1.dataset.mhSplit) return;
    h1.dataset.mhSplit = '1';
    const sr = document.createElement('span');
    sr.className = 'sr-only';
    sr.textContent = h1.textContent.replace(/\.(?=\S)/g, '. ');
    const vis = document.createElement('span');
    vis.className = 'mh-h1-vis';
    vis.setAttribute('aria-hidden', 'true');

    function splitText(text, into) {
      text.split(/(\s+)/).forEach(function (part) {
        if (!part) return;
        if (/^\s+$/.test(part)) { into.appendChild(document.createTextNode(part)); return; }
        const w = document.createElement('span');
        w.className = 'mh-word';
        const m = STICKER_WORD && part.indexOf(STICKER_WORD) === 0 && !letters.length
          ? [part, STICKER_WORD, part.slice(STICKER_WORD.length)] : null;
        if (m) {
          w.classList.add('mh-name');
          Array.from(m[1]).forEach(function (ch, i) {
            const l = document.createElement('span');
            l.className = 'mh-letter';
            l.style.setProperty('--r', TILT[i % TILT.length] + 'deg');
            l.textContent = ch;
            const s = document.createElement('span');
            s.className = 'mh-sticker';
            s.innerHTML = svgArt(STICKERS[i % STICKERS.length], true);
            l.appendChild(s);
            w.appendChild(l);
            letters.push(l);
          });
          if (m[2]) w.appendChild(document.createTextNode(m[2]));
        } else {
          w.textContent = part;
        }
        into.appendChild(w);
        words.push(w);
      });
    }

    Array.from(h1.childNodes).forEach(function (node) {
      if (node.nodeType === 3) splitText(node.textContent, vis);
      else if (node.nodeName === 'BR') vis.appendChild(document.createElement('br'));
      else if (node.nodeType === 1) {
        const clone = node.cloneNode(false);
        splitText(node.textContent, clone);
        vis.appendChild(clone);
      }
    });
    h1.textContent = '';
    h1.appendChild(sr);
    h1.appendChild(vis);
  }

  // Description: wrap each <br>-separated line so lines can stagger.
  const lines = [];
  function splitLines() {
    const p = hero && hero.querySelector('.hero-description');
    if (!p || p.dataset.mhSplit) return;
    p.dataset.mhSplit = '1';
    const nodes = Array.from(p.childNodes);
    let cur = null;
    nodes.forEach(function (n) {
      if (n.nodeName === 'BR') { cur = null; return; }
      if (!cur) {
        cur = document.createElement('span');
        cur.className = 'mh-line';
        p.insertBefore(cur, n);
        lines.push(cur);
      }
      cur.appendChild(n);
    });
  }

  // Sticker taps on touch: pop, then tuck back after a moment.
  function bindStickers() {
    if (!letters.length) return;
    const timers = new WeakMap();
    function pop(l) {
      letters.forEach(function (o) { if (o !== l) o.classList.remove('is-pop'); });
      l.classList.add('is-pop');
      clearTimeout(timers.get(l));
      timers.set(l, setTimeout(function () { l.classList.remove('is-pop'); }, 1600));
    }
    h1.addEventListener('pointerdown', function (e) {
      if (e.pointerType === 'mouse') return;
      const l = e.target.closest && e.target.closest('.mh-letter');
      if (l) pop(l);
    });
  }

  /* ---------- 3. floating clay objects around the portrait ---------- */
  // x/y: % of .birthday-hero-visual; s: px; d: depth 1 near, 2 mid, 3 far; z: in front (1) / behind (0); p: phone keeps it
  // Two slots show the event's own category art (from data-floaters on .birthday-hero-visual).
  const FLOAT_ART = ((hero && hero.querySelector('.birthday-hero-visual') || {}).dataset || {}).floaters;
  const floatArt = (FLOAT_ART || 'gift star').split(/\s+/).filter(function (k) { return ART[k]; });
  const FLOATS = [
    { art: 'heart', x: 90, y: 9, s: 56, d: 1, z: 1, p: 1, t: 6.2 },
    { art: 'balloon', x: 97, y: 40, s: 58, d: 2, z: 1, p: 1, t: 7.4 },
    { art: 'slice', x: 1, y: 63, s: 62, d: 1, z: 1, p: 1, t: 5.6 },
    { art: floatArt[0] || 'gift', x: 15, y: 94, s: 48, d: 2, z: 1, p: 0, t: 6.8 },
    { art: 'sparkle', x: 52, y: -1, s: 26, d: 2, z: 1, p: 1, t: 4.8 },
    { art: floatArt[1] || floatArt[0] || 'star', x: 99, y: 70, s: 34, d: 3, z: 0, p: 0, t: 8.2 },
    { art: 'star', x: -1, y: 40, s: 26, d: 3, z: 0, p: 0, t: 7.0 },
    { art: 'blobRose', x: 33, y: 0, s: 22, d: 3, z: 0, p: 1, t: 9.0 },
    { art: 'blobSage', x: 74, y: 1, s: 20, d: 3, z: 0, p: 0, t: 8.6 }
  ];
  const DEPTH = { 1: { px: 26, sy: 0.22 }, 2: { px: 14, sy: 0.12 }, 3: { px: 6, sy: 0.05 } };
  const floats = [];
  let layer = null;

  function buildFloats() {
    const visual = hero && hero.querySelector('.birthday-hero-visual');
    if (!visual || visual.querySelector('.mh-floats')) return;
    layer = document.createElement('div');
    layer.className = 'mh-floats';
    layer.setAttribute('aria-hidden', 'true');
    FLOATS.forEach(function (f, i) {
      const outer = document.createElement('span');
      outer.className = 'mh-float mh-d' + f.d + (f.z ? ' mh-front' : ' mh-back') + (f.p ? '' : ' mh-desk-only');
      outer.style.setProperty('--x', String(f.x));
      outer.style.setProperty('--y', String(f.y));
      outer.style.setProperty('--s', f.s + 'px');
      const bob = document.createElement('span');
      bob.className = 'mh-bob';
      bob.style.setProperty('--t', f.t + 's');
      bob.style.setProperty('--delay', (-f.t * ((i * 0.37) % 1)).toFixed(2) + 's');
      bob.style.setProperty('--rot', (i % 2 ? 6 : -6) + 'deg');
      const inner = document.createElement('span');
      inner.className = 'mh-art';
      inner.innerHTML = svgArt(f.art, f.d !== 3);
      bob.appendChild(inner);
      outer.appendChild(bob);
      layer.appendChild(outer);
      floats.push({ el: outer, inner: inner, cfg: f, dep: DEPTH[f.d] });
    });
    visual.appendChild(layer);
  }

  // rAF loop: pointer drift (lerped) + scroll parallax. Runs only while needed.
  const ptr = { tx: 0, ty: 0, x: 0, y: 0 };
  let heroVisible = true;
  let rafId = 0;
  let lastScroll = -1;
  function canDrift() { return !reduce && mqFine.matches && !mqPhone.matches; }
  function canParallax() { return !reduce; }
  function active() { return heroVisible && !document.hidden; }

  function frame() {
    rafId = 0;
    if (!active()) return;
    const drift = canDrift();
    if (!drift) { ptr.tx = 0; ptr.ty = 0; }
    ptr.x += (ptr.tx - ptr.x) * 0.075;
    ptr.y += (ptr.ty - ptr.y) * 0.075;
    const sc = canParallax() ? Math.max(0, -hero.getBoundingClientRect().top) : 0;
    floats.forEach(function (f) {
      const x = ptr.x * f.dep.px;
      const y = ptr.y * f.dep.px - sc * f.dep.sy;
      f.el.style.transform = 'translate3d(' + x.toFixed(2) + 'px,' + y.toFixed(2) + 'px,0)';
    });
    const settled = Math.abs(ptr.tx - ptr.x) < 0.002 && Math.abs(ptr.ty - ptr.y) < 0.002 && sc === lastScroll;
    lastScroll = sc;
    if (!settled) rafId = requestAnimationFrame(frame);
  }
  function kick() { if (!rafId && floats.length && active()) rafId = requestAnimationFrame(frame); }

  function setPaused() {
    if (!hero) return;
    hero.classList.toggle('mh-paused', !active());
    if (active()) kick();
  }

  function bindFloats() {
    if (!floats.length) return;
    window.addEventListener('pointermove', function (e) {
      if (e.pointerType !== 'mouse' || !canDrift()) return;
      ptr.tx = (e.clientX / innerWidth - 0.5) * 2;
      ptr.ty = (e.clientY / innerHeight - 0.5) * 2;
      kick();
    }, { passive: true });
    document.addEventListener('pointerleave', function () { ptr.tx = 0; ptr.ty = 0; kick(); });
    window.addEventListener('scroll', kick, { passive: true });
    if ('IntersectionObserver' in window) {
      new IntersectionObserver(function (ents) {
        heroVisible = ents[0].isIntersecting;
        setPaused();
      }, { rootMargin: '80px 0px' }).observe(hero);
    }
    document.addEventListener('visibilitychange', setPaused);
  }

  /* ---------- entrance choreography (WAAPI, fill: backwards => no CSS hiding) ---------- */
  function runEntrance() {
    if (!hero) return;
    const q = function (s) { return hero.querySelector(s); };
    const eyebrow = q('.eyebrow');
    const actions = q('.birthday-hero-actions') ? Array.from(q('.birthday-hero-actions').children) : [];
    const caption = q('.hero-caption');
    const portrait = q('.birthday-portrait');
    const loveNote = q('.birthday-love-note');
    const portraitNote = q('.birthday-portrait-note');

    if (reduce) {
      // Short opacity fades only.
      [eyebrow].concat(words, lines, actions, [caption, portrait, loveNote, portraitNote]).forEach(function (el, i) {
        anim(el, [{ opacity: 0 }, { opacity: 1 }], { duration: 260, delay: Math.min(i * 20, 240), easing: 'linear' });
      });
      floats.forEach(function (f) { anim(f.inner, [{ opacity: 0 }, { opacity: 1 }], { duration: 260, delay: 200 }); });
      return;
    }

    anim(eyebrow, [{ opacity: 0, translate: '0 12px' }, { opacity: 1, translate: '0 0' }], { duration: 520 });
    words.forEach(function (w, i) {
      anim(w, [
        { opacity: 0, translate: '0 0.42em', filter: 'blur(10px)' },
        { opacity: 1, translate: '0 0', filter: 'blur(0px)' }
      ], { duration: 760, delay: 120 + i * 65 });
    });
    lines.forEach(function (l, i) {
      anim(l, [{ opacity: 0, translate: '0 14px', filter: 'blur(4px)' }, { opacity: 1, translate: '0 0', filter: 'blur(0px)' }],
        { duration: 620, delay: 460 + i * 70 });
    });
    actions.forEach(function (b, i) {
      anim(b, [{ opacity: 0, translate: '0 16px', scale: '0.94' }, { opacity: 1, translate: '0 0', scale: '1' }],
        { duration: 640, delay: 680 + i * 70, easing: SPRING_SOFT });
    });
    anim(caption, [{ opacity: 0, translate: '0 8px' }, { opacity: 1, translate: '0 0' }], { duration: 500, delay: 830 });

    // Portrait: drops in, squashes on landing, settles (transform-origin bottom in CSS).
    anim(portrait, [
      { opacity: 0, translate: '0 -46px', scale: '0.97 1.04', offset: 0, easing: 'cubic-bezier(0.55, 0, 0.75, 0.3)' },
      { opacity: 1, translate: '0 0', scale: '1 1', offset: 0.38, easing: 'cubic-bezier(0.23, 1, 0.32, 1)' },
      { translate: '0 0', scale: '1.045 0.92', offset: 0.52, easing: 'cubic-bezier(0.23, 1, 0.32, 1)' },
      { translate: '0 0', scale: '0.985 1.03', offset: 0.74, easing: 'cubic-bezier(0.45, 0, 0.55, 1)' },
      { translate: '0 0', scale: '1 1', offset: 1 }
    ], { duration: 1000, delay: 180, easing: 'linear' });

    // Notes pop last (individual scale/translate keep their CSS rotate tilt).
    anim(loveNote, [{ opacity: 0, scale: '0.6', translate: '-10px 8px' }, { opacity: 1, scale: '1', translate: '0 0' }],
      { duration: 620, delay: 960, easing: SPRING_POP });
    anim(portraitNote, [{ opacity: 0, scale: '0.6', translate: '10px 10px' }, { opacity: 1, scale: '1', translate: '0 0' }],
      { duration: 620, delay: 1040, easing: SPRING_POP });

    floats.forEach(function (f, i) {
      anim(f.inner, [{ opacity: 0, scale: '0.45' }, { opacity: 1, scale: '1' }],
        { duration: 640, delay: 720 + i * 45, easing: SPRING_POP });
    });
  }

  // Safety net: never leave anything mid-entrance (e.g. throttled timelines).
  function finishEntrance() {
    entrance.forEach(function (a) {
      try { if (a.playState !== 'finished') a.finish(); } catch (e) { /* ignore */ }
    });
  }

  /* ---------- 4. sticky header with a paper backdrop past the hero ---------- */
  function bindHeader() {
    if (!header || !hero) return;
    let ticking = false;
    let lastY = scrollY;
    function update() {
      ticking = false;
      const y = scrollY;
      const h = header.offsetHeight;
      const past = hero.getBoundingClientRect().bottom < h;
      // Fill the bar as soon as anything scrolls under it, so the brand and nav never print over the portrait.
      header.classList.toggle('mh-stuck', y > 2);
      // Phones: slide the bar away while reading down, back on any scroll up.
      const hide = past && mqPhone.matches && y > lastY + 4 && !header.contains(document.activeElement);
      if (hide) header.classList.add('mh-tuck');
      else if (y < lastY - 4 || !past || !mqPhone.matches) header.classList.remove('mh-tuck');
      lastY = y;
    }
    window.addEventListener('scroll', function () {
      if (!ticking) { ticking = true; requestAnimationFrame(update); }
    }, { passive: true });
    header.addEventListener('focusin', function () { header.classList.remove('mh-tuck'); });
    update();
  }

  /* ---------- page headings outside the other builders' sections ---------- */
  const EXCLUDE = '#card, #finder, #experiences, #most-loved, .good-to-know, dialog, .birthday-hero';
  function bindHeadings() {
    if (reduce || !('IntersectionObserver' in window)) return;
    const targets = Array.from(document.querySelectorAll('main h2, .site-footer .footer-brand'))
      .filter(function (el) {
        // Skip anything another motion file already claimed (motion-card / motion-gift prefixes).
        return !el.closest(EXCLUDE) && !/(^|\s)(mg|mc)-/.test(el.className) && !(el.parentElement && /(^|\s)(mg|mc)-/.test(el.parentElement.className));
      });
    if (!targets.length) return;
    const io = new IntersectionObserver(function (ents) {
      ents.forEach(function (e) {
        if (e.isIntersecting || e.boundingClientRect.top < 0) {
          e.target.classList.add('mh-in');
          io.unobserve(e.target);
        }
      });
    }, { threshold: 0, rootMargin: '0px 0px -4% 0px' });
    targets.forEach(function (el) {
      // Only hide what is still below the fold, so nothing visible blinks.
      if (el.getBoundingClientRect().top < innerHeight) return;
      el.classList.add('mh-reveal');
      io.observe(el);
    });
    // Fallback: anything an observer missed is revealed after a while.
    setTimeout(function () {
      targets.forEach(function (el) {
        if (el.classList.contains('mh-reveal') && el.getBoundingClientRect().top < innerHeight) el.classList.add('mh-in');
      });
    }, 4000);
  }

  /* ---------- reduced-motion changes at runtime ---------- */
  function onReduceChange() {
    reduce = mqReduce.matches;
    root.classList.toggle('mh-reduce', reduce);
    if (reduce) {
      finishEntrance();
      ptr.tx = ptr.ty = ptr.x = ptr.y = 0;
      floats.forEach(function (f) { f.el.style.transform = ''; });
      document.querySelectorAll('.mh-reveal').forEach(function (el) { el.classList.add('mh-in'); });
    } else {
      kick();
    }
  }

  /* ---------- go ---------- */
  try {
    splitHeading();
    splitLines();
    buildFloats();
    root.classList.add('mh-ready');
    root.classList.toggle('mh-reduce', reduce);
    runEntrance();
    bindStickers();
    bindFloats();
    bindHeader();
    setTimeout(bindHeadings, 0); // after the other motion modules have tagged their elements
    setTimeout(finishEntrance, 2400);
    if (mqReduce.addEventListener) mqReduce.addEventListener('change', onReduceChange);
    if (mqPhone.addEventListener) mqPhone.addEventListener('change', kick);
  } catch (err) {
    // Never leave the hero half-built or hidden.
    finishEntrance();
    root.classList.remove('mh-ready');
    if (window.console) console.warn('motion-hero:', err);
  }
})();

import { giftStackHTML } from './gift-stack.js';
import { EVENT } from './event.js';
/** The birthday card and the gift pool share one database entry per signed-in person:
 *  pool/<their id> = { name, message, inPool, font, ink, texture, sparkle, x, y, rot, createdAt, updatedAt }.
 *  x and y place the note inside the card, in percent of the card's width.
 *  The gift estimate comes from the headcount of people with inPool !== false. */
const el = (id) => document.getElementById(id);
const escaped = (value) => String(value ?? '').replace(/[&<>"']/g, (c) => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const pounds = (pence) => EVENT.currencySymbol + (pence / 100).toLocaleString(EVENT.locale, { maximumFractionDigits: 2 });
const read = (key, fallback) => { try { return JSON.parse(localStorage.getItem(key)) ?? fallback; } catch { return fallback; } };
const write = (key, value) => { try { localStorage.setItem(key, JSON.stringify(value)); return true; } catch { return false; } };
const DRAFT = EVENT.storagePrefix + '-card-draft-v2';
// The page's own claude.ai link. Empty until the first publish; then set it in the config and republish.
const SHARE_URL = EVENT.shareUrl || location.href;
const MIN = EVENT.budget.perPersonMinPence, MAX = EVENT.budget.perPersonMaxPence, MESSAGE_MAX = 280;
const CONTROL = /[\u0000-\u0009\u000b-\u001f\u007f-\u009f]/;

export const FONTS = {
  caveat: 'Handwritten',
  gaegu: 'Doodle',
  patrick: 'Neat',
  sniglet: 'Bubbly',
  pacifico: 'Loopy',
  gamja: 'Sweet',
  melody: 'Melody',
  story: 'Storybook',
  gochi: 'Felt tip',
  stack: 'Chunky',
};
export const INKS = {
  rose: ['Rose', '#c4527a'],
  coral: ['Coral', '#d8643f'],
  honey: ['Honey', '#b9800c'],
  sage: ['Sage', '#4c8547'],
  sky: ['Sky', '#2f7cb2'],
  plum: ['Plum', '#7a52a8'],
  forest: ['Forest', '#2c4a38'],
};
// A note saved with a texture that is not listed here falls back to pen (see the TEXTURES[...] checks).
export const TEXTURES = { pen: 'Pen', marker: 'Highlighter', cotton: 'Cotton', paper: 'Paper strips', doodle: 'Doodles' };
// Little hand-drawn things the Doodles texture tucks between words: heart, flower, star, cake, balloon, smiley, sun.
const DOODLES = [
  '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round"><path d="M12 20.5c-3-2-8.2-5.4-8.2-10 0-2.6 2-4.4 4.2-4.2 1.9.1 3.2 1.4 4 3 .9-1.8 2.3-3.1 4.3-3 2.3.2 4 2.2 3.7 4.6-.5 4.2-5.2 7.5-8 9.6Z"/></svg>',
  '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="12" r="2.6"/><path d="M12 9.3c-1.4-2.7-.6-5.5 0-6 .8.6 1.4 3.3 0 6Zm2.6 1.9c2.4-1.7 5.3-1.4 5.8-.7-.5.8-3.2 2-5.8.7Zm-1 3.1c1.1 2.8.1 5.5-.6 5.9-.7-.7-1-3.4.6-5.9Zm-3.2-.1c-2.5 1.5-5.4 1-5.8.3.6-.8 3.3-1.8 5.8-.3Zm-.9-3c-2.8-1-4.1-3.6-3.9-4.4.9-.1 3.3 1.4 3.9 4.4Z"/></svg>',
  '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round"><path d="M12 3.2l2.3 5 5.4.6-4 3.7 1.1 5.4L12 15.2l-4.8 2.7 1.1-5.4-4-3.7 5.4-.6Z"/></svg>',
  '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round"><path d="M4.5 20.5h15M5.5 20.3v-6.6h13v6.6M5.6 16.6c1.7 1 3.1-1 4.5 0 1.5 1 2.9-1 4.4 0 1.4 1 2.8-.9 4.1 0M12 13.6V9.5"/><path d="M12 9.3c-1.3-.8-.9-2.6 0-3.8.9 1.2 1.3 3 0 3.8Z"/></svg>',
  '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round"><path d="M12 15c-3.3 0-5.6-2.8-5.6-6s2.4-5.8 5.6-5.8 5.6 2.6 5.6 5.8-2.3 6-5.6 6Zm0 0-1 1.6h2L12 15m0 1.6c-.6 1.8 1.2 2.7.2 5"/></svg>',
  '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="12" r="8.6"/><path d="M8.6 14.3c1.8 2.2 5 2.2 6.8 0M9.2 9.6v.6M14.8 9.6v.6"/></svg>',
  '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="12" r="3.8"/><path d="M12 2.8v2.4M12 18.8v2.4M2.8 12h2.4M18.8 12h2.4M5.5 5.5l1.7 1.7M16.8 16.8l1.7 1.7M18.5 5.5l-1.7 1.7M7.2 16.8l-1.7 1.7"/></svg>',
];
const MAX_STAMPS = 60;
/** The words of a note as HTML, shaped by its texture. */
function inkText(text, texture, { doodles = true } = {}) {
  if (texture === 'paper') return text.split(/(\s+)/).map((part) => (/^\s+$/.test(part) || !part ? escaped(part) : '<span class="strip">' + escaped(part) + '</span>')).join('');
  if (texture !== 'doodle' || !doodles) return escaped(text);
  const parts = text.split(/(\s+)/);
  let word = 0;
  const seed = [...text].length;
  return parts.map((part, i) => {
    if (!part || /^\s+$/.test(part)) return escaped(part);
    word += 1;
    const last = !parts.slice(i + 1).some((p) => p && !/^\s+$/.test(p));
    return escaped(part) + (word % 3 === 0 || last ? ' <span class="doodle" aria-hidden="true">' + DOODLES[(word + seed) % DOODLES.length] + '</span>' : '');
  }).join('');
}

// Card geometry, in percent of the card's width.
const NOTE_W = 30, TOP_MIN = 13, MIN_H = 64, X_MAX = 100 - NOTE_W - 2;
const clamp = (v, lo, hi) => Math.min(hi, Math.max(lo, v));
const finite = (v) => typeof v === 'number' && Number.isFinite(v);
const SVG = (body) => '<svg viewBox="0 0 24 24">' + body + '</svg>';
export const SPARKLES = {
  none: ['None', ''],
  stars: ['Stars', SVG('<path d="M12 1c.7 5.6 2.8 7.8 9 9-6.2 1.2-8.3 3.4-9 9-.7-5.6-2.8-7.8-9-9 6.2-1.2 8.3-3.4 9-9Z"/>')],
  flowers: ['Flowers', SVG('<circle cx="12" cy="5.8" r="4.3"/><circle cx="18" cy="10.2" r="4.3"/><circle cx="15.7" cy="17.3" r="4.3"/><circle cx="8.3" cy="17.3" r="4.3"/><circle cx="6" cy="10.2" r="4.3"/><circle cx="12" cy="12.2" r="3.3" class="spark-centre"/>')],
  confetti: ['Confetti', SVG('<rect x="2" y="3" width="4" height="9" rx="1.2" transform="rotate(-25 4 7.5)" fill="#e98aa6"/><rect x="15" y="2" width="4" height="9" rx="1.2" transform="rotate(30 17 6.5)" fill="#7cb7e0"/><rect x="9" y="13" width="4" height="9" rx="1.2" transform="rotate(-10 11 17.5)" fill="#f0c24b"/><circle cx="19.5" cy="17" r="2.4" fill="#8fc98a"/><circle cx="5" cy="19" r="1.8" fill="#b79be0"/>')],
  bubbles: ['Bubbles', SVG('<circle cx="9" cy="10" r="7" fill="none" stroke="currentColor" stroke-width="1.8"/><circle cx="18.5" cy="18.5" r="3.6" fill="none" stroke="currentColor" stroke-width="1.6"/><path d="M5.5 8.2a4 4 0 0 1 3-2.6" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round"/>')],
  hearts: ['Hearts', SVG('<path d="M12 21s-7.5-4.6-9.6-9.2C.9 8.3 3 4.5 6.6 4.5c2.1 0 3.6 1.2 4.4 2.6.8-1.4 2.3-2.6 4.4-2.6 3.6 0 5.7 3.8 4.2 7.3C19.5 16.4 12 21 12 21Z"/>')],
  outlinehearts: ['Outline hearts', SVG('<path d="M12 21s-7.5-4.6-9.6-9.2C.9 8.3 3 4.5 6.6 4.5c2.1 0 3.6 1.2 4.4 2.6.8-1.4 2.3-2.6 4.4-2.6 3.6 0 5.7 3.8 4.2 7.3C19.5 16.4 12 21 12 21Z" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linejoin="round"/>')],
  rainbowhearts: ['Rainbow hearts', SVG('<path d="M12 21s-7.5-4.6-9.6-9.2C.9 8.3 3 4.5 6.6 4.5c2.1 0 3.6 1.2 4.4 2.6.8-1.4 2.3-2.6 4.4-2.6 3.6 0 5.7 3.8 4.2 7.3C19.5 16.4 12 21 12 21Z"/>')],
  twinklehearts: ['Twinkle hearts', SVG('<path d="M10 22s-6.4-3.9-8.2-7.8C.5 11.2 2.3 8 5.4 8c1.8 0 3.1 1 3.8 2.2.7-1.2 2-2.2 3.8-2.2 3.1 0 4.9 3.2 3.6 6.2C15.6 18.1 10 22 10 22Z"/><path class="spark-centre" d="M19 1c.4 2.9 1.4 3.9 4 4.3-2.6.4-3.6 1.4-4 4.3-.4-2.9-1.4-3.9-4-4.3 2.6-.4 3.6-1.4 4-4.3Z"/>')],
  heartballoons: ['Heart balloons', SVG('<path d="M12 15s-5.6-3.4-7.2-6.9C3.7 5.6 5.3 2.7 8 2.7c1.6 0 2.7.9 3.3 2 .6-1.1 1.7-2 3.3-2 2.7 0 4.3 2.9 3.1 5.4C16.2 11.6 12 15 12 15Z"/><path d="M12 15c-1.5 2.2 1.5 3.6 0 5.8" fill="none" stroke="#b9a58f" stroke-width="1.3" stroke-linecap="round"/>')],
};
const sparkleOf = (v) => (v === true ? 'stars' : SPARKLES[v] ? v : 'none');

export function initPool({ onChange, notify }) {
  let entries = [];
  let loaded = false;
  let inFlight = false;
  let editing = false;
  let fingerprint = '';
  let pool = null;
  let myId = null;
  let canWrite = false;
  let wandOn = false;
  let wandKind = 'stars';
  let stampsDirty = false;
  let stampTimer = null;
  let stampVersion = 0;
  let chain = Promise.resolve();
  // One write at a time to this person's document, in order.
  const queued = (fn) => { const p = chain.then(fn); chain = p.catch(() => {}); return p; };
  const saved = read(DRAFT, null) || {};
  const style = {
    font: FONTS[saved.font] ? saved.font : 'caveat',
    ink: INKS[saved.ink] ? saved.ink : 'rose',
    texture: TEXTURES[saved.texture] ? saved.texture : 'pen',
    sparkle: sparkleOf(saved.sparkle),
  };
  let pos = { x: null, y: null, rot: Math.round((Math.random() * 5 - 2.5) * 10) / 10, placed: false };
  if (typeof saved.name === 'string') el('contributor-name').value = saved.name;
  if (typeof saved.message === 'string') el('card-message').value = saved.message;
  let myStamps = Array.isArray(saved.stamps) ? saved.stamps.filter((s) => s && finite(s.x) && finite(s.y) && SPARKLES[s.kind] && s.kind !== 'none' && INKS[s.ink]).slice(0, MAX_STAMPS) : [];

  const sheet = el('card-sheet');
  const layer = el('signatures');
  const mine = () => entries.find((p) => p.id === myId);
  const inPool = () => entries.filter((p) => p.inPool);
  const drafting = () => canWrite && (!mine() || editing);

  /* ---------- pickers ---------- */
  function buildPickers() {
    el('font-options').innerHTML = Object.entries(FONTS).map(([key, label]) =>
      '<label class="font-option f-' + key + '"><input type="radio" name="font" value="' + key + '"><span class="font-sample">' + escaped(EVENT.copy.fontSample) + '</span><small>' + label + '</small></label>').join('');
    el('ink-options').innerHTML = Object.entries(INKS).map(([key, [label, hex]]) =>
      '<label class="ink-option" style="--ink:' + hex + '"><input type="radio" name="ink" value="' + key + '"><span class="ink-swatch" aria-hidden="true"></span><span class="sr-only">' + label + '</span></label>').join('');
    el('texture-options').innerHTML = Object.entries(TEXTURES).map(([key, label]) =>
      '<label class="texture-option t-' + key + '"><input type="radio" name="texture" value="' + key + '"><span class="texture-sample"><span class="ink">' + inkText('Aa', key) + '</span></span><small>' + label + '</small></label>').join('');
    el('sparkle-options').innerHTML = Object.entries(SPARKLES).map(([key, [label, svg]]) =>
      '<label class="sparkle-option sp-' + key + '"><input type="radio" name="sparkle" value="' + key + '"><span class="sparkle-sample" aria-hidden="true">' + (svg ? '<span class="spark s1">' + svg + '</span><span class="spark s2">' + svg + '</span><span class="spark s3">' + svg + '</span>' : '<span class="sparkle-none"></span>') + '</span><small>' + label + '</small></label>').join('');
    syncPickers();
  }
  function syncPickers() {
    document.querySelectorAll('#sign-form input[name=font]').forEach((i) => { i.checked = i.value === style.font; });
    document.querySelectorAll('#sign-form input[name=ink]').forEach((i) => { i.checked = i.value === style.ink; });
    document.querySelectorAll('#sign-form input[name=texture]').forEach((i) => { i.checked = i.value === style.texture; });
    document.querySelectorAll('#sign-form input[name=sparkle]').forEach((i) => { i.checked = i.value === style.sparkle; });
    el('sparkle-options').style.setProperty('--ink', INKS[style.ink][1]);
    el('texture-options').style.setProperty('--ink', INKS[style.ink][1]);
    el('font-options').style.setProperty('--ink', INKS[style.ink][1]);
  }

  /* ---------- notes ---------- */
  function noteHTML(entry, { draft = false } = {}) {
    const own = entry.id === myId;
    const cls = ['signature', 'f-' + entry.font, 't-' + entry.texture];
    if (entry.sparkle !== 'none') cls.push('has-sparkle', 'sp-' + entry.sparkle);
    if (own) cls.push('is-own');
    if (draft) cls.push('is-draft');
    const st = '--ink:' + INKS[entry.ink][1] + ';--rot:' + entry.rot + 'deg' + (finite(entry.x) ? ';left:' + entry.x + 'cqw;top:' + entry.y + 'cqw' : '');
    const message = entry.message || (draft ? 'Your message will appear here…' : '');
    return '<article class="' + cls.join(' ') + '" style="' + st + '" data-id="' + escaped(entry.id) + '"'
      + (draft ? ' tabindex="0" role="group" aria-label="Your note. Drag it, or use the arrow keys, to choose where you sign."' : '') + '>'
      + (entry.sparkle !== 'none' ? ['s1', 's2', 's3'].map((s) => '<span class="spark ' + s + '" aria-hidden="true">' + SPARKLES[entry.sparkle][1] + '</span>').join('') : '')
      + (message ? '<p class="signature-message' + (!entry.message ? ' is-placeholder' : '') + '"><span class="ink">' + inkText(message, entry.texture) + '</span></p>' : '')
      + '<p class="signature-name"><span class="ink">' + inkText(entry.name ? '— ' + entry.name : (draft ? '— your name' : ''), entry.texture, { doodles: false }) + '</span>' + (own && !draft ? '<span class="signature-you">you</span>' : '') + '</p>'
      + (draft ? '<span class="drag-tag" aria-hidden="true">Drag me</span>' : '')
      + '</article>';
  }
  function draftEntry() {
    return {
      id: myId || 'draft', name: el('contributor-name').value.trim(), message: el('card-message').value.trim(),
      ...style, x: pos.x, y: pos.y, rot: pos.rot,
    };
  }
  const widthOf = () => sheet.clientWidth || 1;
  function rectOf(node) {
    const w = widthOf();
    return { x: parseFloat(node.style.left), y: parseFloat(node.style.top), w: node.offsetWidth / w * 100, h: node.offsetHeight / w * 100 };
  }
  function findSpot(h, taken) {
    const bottom = taken.reduce((m, r) => Math.max(m, r.y + r.h), TOP_MIN);
    for (let y = TOP_MIN; y <= bottom + 4; y += 2.5) {
      for (let x = 3; x <= X_MAX; x += 4.5) {
        if (!taken.some((r) => x < r.x + r.w + 1.5 && x + NOTE_W + 1.5 > r.x && y < r.y + r.h + 1.5 && y + h + 1.5 > r.y)) return { x, y };
      }
    }
    return { x: 3, y: bottom + 2 };
  }
  function fitHeight() {
    let bottom = 0;
    layer.querySelectorAll('.signature').forEach((n) => { const r = rectOf(n); bottom = Math.max(bottom, r.y + r.h); });
    allStamps().forEach((s) => { bottom = Math.max(bottom, s.y + s.size); });
    const room = drafting() ? 22 : 5;
    sheet.style.aspectRatio = '100 / ' + Math.max(MIN_H, Math.ceil(bottom + room));
  }
  function renderSheet() {
    const own = mine();
    const shown = entries.filter((e) => !(drafting() && e.id === myId && own));
    let html = shown.map((e) => noteHTML(e)).join('');
    if (drafting()) html += noteHTML(draftEntry(), { draft: true });
    layer.innerHTML = html;
    renderStamps();
    el('signatures-empty').hidden = entries.length > 0 || drafting();
    if (!sheet.clientWidth) return;
    // Place notes that have no saved spot (older entries, a fresh draft) into free space, in order.
    const taken = [];
    layer.querySelectorAll('.signature:not(.is-draft)').forEach((n) => {
      const e = entries.find((x) => x.id === n.dataset.id);
      if (!finite(e?.x)) {
        n.style.left = '0cqw'; n.style.top = '0cqw';
        const spot = findSpot(rectOf(n).h, taken);
        n.style.left = spot.x + 'cqw'; n.style.top = spot.y + 'cqw';
      }
      taken.push(rectOf(n));
    });
    const d = layer.querySelector('.is-draft');
    if (d) {
      // Until the person drags it, keep the draft in the first free spot as notes load and it grows.
      if (!pos.placed || !finite(pos.x)) {
        d.style.left = '0cqw'; d.style.top = '0cqw';
        const spot = findSpot(rectOf(d).h, taken);
        pos.x = spot.x; pos.y = spot.y;
      }
      d.style.left = pos.x + 'cqw'; d.style.top = pos.y + 'cqw';
    }
    fitHeight();
  }

  /* ---------- dragging the draft note ---------- */
  let drag = null;
  layer.addEventListener('pointerdown', (event) => {
    const note = event.target.closest('.is-draft');
    if (!note || inFlight || wandOn) return;
    event.preventDefault();
    const box = note.getBoundingClientRect();
    drag = { id: event.pointerId, dx: event.clientX - box.left, dy: event.clientY - box.top, note };
    try { note.setPointerCapture(event.pointerId); } catch { /* synthetic or already released pointer */ }
    note.classList.add('is-dragging');
  });
  layer.addEventListener('pointermove', (event) => {
    if (!drag || event.pointerId !== drag.id) return;
    const s = sheet.getBoundingClientRect();
    const w = widthOf();
    const h = drag.note.offsetHeight / w * 100;
    const limit = s.height / w * 100 + 8;
    moveTo(((event.clientX - drag.dx - s.left) / w) * 100, ((event.clientY - drag.dy - s.top) / w) * 100, h, limit);
  });
  const endDrag = (event) => {
    if (!drag || event.pointerId !== drag.id) return;
    drag.note.classList.remove('is-dragging');
    drag = null;
    saveDraft();
  };
  layer.addEventListener('pointerup', endDrag);
  layer.addEventListener('pointercancel', endDrag);
  layer.addEventListener('keydown', (event) => {
    const note = event.target.closest('.is-draft');
    const step = event.shiftKey ? 5 : 1;
    const d = { ArrowLeft: [-step, 0], ArrowRight: [step, 0], ArrowUp: [0, -step], ArrowDown: [0, step] }[event.key];
    if (!note || !d) return;
    event.preventDefault();
    const w = widthOf();
    moveTo(pos.x + d[0], pos.y + d[1], note.offsetHeight / w * 100, sheet.clientHeight / w * 100 + 8);
    saveDraft();
  });
  function moveTo(x, y, h, limit) {
    pos.x = Math.round(clamp(x, 0, X_MAX + 2) * 10) / 10;
    pos.y = Math.round(clamp(y, TOP_MIN - 4, Math.max(TOP_MIN, limit - h)) * 10) / 10;
    pos.placed = true;
    const d = layer.querySelector('.is-draft');
    if (d) { d.style.left = pos.x + 'cqw'; d.style.top = pos.y + 'cqw'; }
    fitHeight();
  }

  /* ---------- panel, pool ---------- */
  function error(message = '') {
    el('pool-form-error').textContent = message;
    el('pool-form-error').hidden = !message;
  }
  function saveDraft() {
    if (mine() && !editing) return;
    write(DRAFT, { name: el('contributor-name').value, message: el('card-message').value, ...style, stamps: myStamps });
  }
  function updateCount() {
    const left = MESSAGE_MAX - [...el('card-message').value].length;
    el('message-count').textContent = left + (left === 1 ? ' character left' : ' characters left');
  }
  function setStatus(text, state = 'live') {
    el('pool-sync').textContent = text;
    el('pool-sync').dataset.state = state;
  }
  function setBusy(value) {
    inFlight = value;
    const off = value || !canWrite;
    el('pool-submit').disabled = off;
    el('sign-form').setAttribute('aria-busy', String(value));
    el('pool-submit').textContent = value ? 'Saving…' : editing ? 'Save my note' : 'Sign the card';
    el('sign-form').querySelectorAll('input, textarea').forEach((i) => { i.disabled = off; });
    el('pool-cancel').disabled = value;
    document.querySelectorAll('#signed-state button, #gift-side-cta button').forEach((b) => { b.disabled = value; });
  }
  function readOnly(message) {
    canWrite = false;
    setWand(false);
    setBusy(false);
    renderAll();
    el('sign-intro').textContent = message;
  }
  function renderPanel() {
    const own = mine();
    const showForm = !own || editing;
    el('sign-form').hidden = !showForm;
    el('signed-state').hidden = showForm;
    el('pool-cancel').hidden = !editing;
    el('wand-bar').hidden = !canWrite || !showForm;
    if (!showForm && wandOn) setWand(false);
    el('sheet-hint').textContent = drafting() ? 'Drag your note anywhere in the card. Messages are visible to everyone with this link.' : 'Messages are visible to everyone with this link.';
    if (showForm) {
      el('sign-title').textContent = editing ? 'Change your note.' : 'Add a few words.';
      if (canWrite) el('sign-intro').textContent = editing ? 'Change your words or style, or drag your note to a new spot.' : 'Write, pick your style, then drag your note to any spot in the card.';
      return;
    }
    el('sign-title').textContent = 'Thank you for signing.';
    el('sign-intro').textContent = 'Your note is in the card.';
    el('signed-line').innerHTML = 'Signed as <strong>' + escaped(own.name) + '</strong>' + (own.inPool ? ' · chipping in to the gift' : ' · not chipping in');
    el('toggle-pool').textContent = own.inPool ? 'Leave the gift pool' : 'Count me in for the gift';
    ['toggle-pool', 'edit-signature', 'remove-signature'].forEach((id) => { el(id).hidden = !canWrite; });
  }
  function renderPool() {
    const chipping = inPool();
    const count = chipping.length;
    el('card-count').textContent = entries.length === 0 ? 'Be the first to sign' : entries.length + (entries.length === 1 ? ' person has signed' : ' people have signed');
    el('pool-min').textContent = pounds(count * MIN);
    el('pool-max').textContent = pounds(count * MAX);
    el('pool-count').textContent = count === 0 ? 'No one has chipped in yet' : count + (count === 1 ? ' person is chipping in' : ' people are chipping in');
    el('pool-roster-count').textContent = count ? '· ' + count : '';
    el('pool-roster').innerHTML = count
      ? giftStackHTML(chipping.map((p) => p.name), chipping.findIndex((p) => p.id === myId))
      : '<p class="pool-roster-empty">Nobody yet. Tick “Count me in” when you sign the card.</p>';
    const own = mine();
    const cta = el('gift-side-cta');
    if (!canWrite || (own && own.inPool)) cta.innerHTML = '';
    else if (own) cta.innerHTML = '<button type="button" class="button secondary" data-join-pool>Count me in for the gift</button>';
    else cta.innerHTML = '<a class="text-button" href="#card">Sign the card to chip in</a>';
  }
  function renderAll() { renderPanel(); renderSheet(); renderPool(); }

  function apply(docs) {
    const next = docs
      .map((d) => ({ id: d.id, ...(d.data() || {}) }))
      .filter((p) => typeof p.name === 'string' && p.name.trim() && [...p.name.trim()].length <= 60)
      .map((p) => ({
        id: p.id,
        name: p.name.trim(),
        message: typeof p.message === 'string' ? [...p.message.trim()].slice(0, MESSAGE_MAX).join('') : '',
        inPool: p.inPool !== false,
        font: FONTS[p.font] ? p.font : 'caveat',
        ink: INKS[p.ink] ? p.ink : 'forest',
        texture: TEXTURES[p.texture] ? p.texture : 'pen',
        sparkle: sparkleOf(p.sparkle),
        x: finite(p.x) && finite(p.y) ? clamp(p.x, 0, X_MAX + 2) : null,
        y: finite(p.x) && finite(p.y) ? clamp(p.y, TOP_MIN - 4, 2000) : null,
        rot: finite(p.rot) ? clamp(p.rot, -10, 10) : 0,
        stamps: Array.isArray(p.stamps) ? p.stamps.slice(0, MAX_STAMPS).filter((s) => s && finite(s.x) && finite(s.y) && SPARKLES[s.kind] && s.kind !== 'none').map((s) => ({
          x: clamp(s.x, -2, 99), y: clamp(s.y, -2, 2000), kind: s.kind, ink: INKS[s.ink] ? s.ink : 'rose',
          size: finite(s.size) ? clamp(s.size, 1.2, 5) : 2.4, rot: finite(s.rot) ? clamp(s.rot, -45, 45) : 0,
        })) : [],
        createdAt: Number(p.createdAt) || 0,
        updatedAt: Number(p.updatedAt) || 0,
      }))
      .sort((a, b) => a.createdAt - b.createdAt || a.id.localeCompare(b.id));
    const nextFingerprint = JSON.stringify(next);
    const first = !loaded;
    loaded = true;
    if (nextFingerprint === fingerprint && !first) return;
    entries = next;
    fingerprint = nextFingerprint;
    if (!stampsDirty && mine()) myStamps = mine().stamps.slice();
    if (!drag) renderAll(); else { renderPanel(); renderPool(); }
    setBusy(inFlight);
    const count = inPool().length;
    if (!first) el('pool-announcement').textContent = 'The card has ' + entries.length + (entries.length === 1 ? ' signature. ' : ' signatures. ') + count + (count === 1 ? ' person is' : ' people are') + ' chipping in, an estimated ' + pounds(count * MIN) + ' to ' + pounds(count * MAX) + '.';
    onChange({
      loaded: true,
      signed: Boolean(mine()),
      participants: inPool().map(({ id, name }) => ({ id, name })),
      estimate: { minPence: count * MIN, maxPence: count * MAX, count, perPersonMinPence: MIN, perPersonMaxPence: MAX },
    });
  }
  function failure(caught) {
    if (caught && caught.code === 'invalid_argument') {
      readOnly('Your access to this page is view-only, so you can read the card but not sign it here. Ask the organiser to invite you as a Contributor or Editor.');
      return 'This page is view-only for you. Ask the organiser to add you.';
    }
    if (caught && caught.code === 'quota_exceeded') return 'The card is full right now. Please contact the organiser.';
    return 'That didn’t save. Your words are still here; please try again.';
  }
  async function run(task, done) {
    if (inFlight || !pool || !myId) return;
    error();
    setBusy(true);
    el('pool-save-note').textContent = '';
    try { await queued(() => task(pool.doc(myId))); done(); }
    catch (caught) { error(failure(caught)); }
    finally { setBusy(false); }
  }
  function beginEdit() {
    const own = mine();
    if (!own || !canWrite || inFlight) return;
    editing = true;
    el('contributor-name').value = own.name;
    el('card-message').value = own.message;
    el('chip-in').checked = own.inPool;
    Object.assign(style, { font: own.font, ink: own.ink, texture: own.texture, sparkle: own.sparkle });
    pos = finite(own.x) ? { x: own.x, y: own.y, rot: own.rot, placed: true } : { x: null, y: null, rot: own.rot, placed: false };
    syncPickers();
    syncTilt();
    updateCount();
    renderAll();
    setBusy(false);
    el('sign-panel').scrollIntoView({ behavior: matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth', block: 'start' });
    el('card-message').focus({ preventScroll: true });
  }
  function finishEdit() {
    editing = false;
    pos = { x: null, y: null, rot: Math.round((Math.random() * 5 - 2.5) * 10) / 10, placed: false };
    syncTilt();
  }
  function setPool(value) {
    run((ref) => ref.update({ inPool: value, updatedAt: Date.now() }), () => {
      el('pool-save-note').textContent = value ? 'You’re in for the gift. We’ll arrange the details privately before buying.' : 'You’ve left the gift pool. Your note stays in the card.';
      notify(value ? 'You’re in the gift pool' : 'You’ve left the gift pool');
    });
  }

  /* ---------- magic wand: extra sparkles anywhere on the card ---------- */
  function allStamps() {
    const others = entries.filter((e) => e.id !== myId).flatMap((e) => e.stamps);
    return others.concat(canWrite ? myStamps : (mine()?.stamps || []));
  }
  function stampHTML(s, fresh = false) {
    return '<span class="stamp sp-' + s.kind + (fresh ? ' is-fresh' : '') + '" aria-hidden="true" style="left:' + s.x + 'cqw;top:' + s.y + 'cqw;--size:' + s.size + 'cqw;--rot:' + s.rot + 'deg;--ink:' + INKS[s.ink][1] + ';--d:' + (Math.abs(s.x * 7 + s.y * 3) % 30) / 10 + 's">' + SPARKLES[s.kind][1] + '</span>';
  }
  function renderStamps() {
    el('stamps').innerHTML = allStamps().map((s) => stampHTML(s)).join('');
    el('wand-count').textContent = myStamps.length ? myStamps.length + ' of yours' : '';
    el('wand-undo').disabled = !myStamps.length;
    el('wand-clear').disabled = !myStamps.length;
  }
  function buildWand() {
    el('wand-kinds').innerHTML = Object.entries(SPARKLES).filter(([k]) => k !== 'none').map(([key, [label, svg]]) =>
      '<label class="wand-kind sp-' + key + '" title="' + label + '"><input type="radio" name="wand-kind" value="' + key + '"' + (key === wandKind ? ' checked' : '') + '><span class="wand-kind-icon" aria-hidden="true">' + svg + '</span><span class="sr-only">' + label + '</span></label>').join('');
  }
  function setWand(on) {
    wandOn = Boolean(on) && canWrite;
    sheet.classList.toggle('is-wand', wandOn);
    el('wand-toggle').setAttribute('aria-pressed', String(wandOn));
    el('wand-tools').hidden = !wandOn;
    el('wand-toggle-label').textContent = wandOn ? 'Done sparkling' : 'Magic wand';
    el('wand-help').textContent = wandOn ? (mine() ? 'Tap anywhere on the card to add sparkles. They save as you go.' : 'Tap anywhere on the card to add sparkles. They’re saved when you sign.') : '';
    el('wand-kinds').style.setProperty('--ink', INKS[style.ink][1]);
  }
  function stampsChanged() {
    stampsDirty = true;
    renderStamps();
    fitHeight();
    if (!mine()) { saveDraft(); return; }
    clearTimeout(stampTimer);
    stampTimer = setTimeout(saveStamps, 700);
  }
  function saveStamps() {
    if (!pool || !myId || !mine()) return;
    const version = ++stampVersion;
    const body = { stamps: myStamps.slice(), updatedAt: Date.now() };
    queued(() => pool.doc(myId).update(body)).then(() => { if (version === stampVersion) stampsDirty = false; },
      (caught) => { notify('Your sparkles didn’t save. Please try again.'); if (caught?.code === 'invalid_argument') readOnly('Your access to this page is view-only.'); });
  }
  sheet.addEventListener('pointerdown', (event) => {
    if (!wandOn) return;
    event.preventDefault();
    if (myStamps.length >= MAX_STAMPS) { notify('That’s a lot of sparkle! Undo a few to add more.'); return; }
    const s = sheet.getBoundingClientRect();
    const w = widthOf();
    const size = Math.round((1.8 + Math.random() * 1.6) * 10) / 10;
    const stamp = {
      x: Math.round(clamp((event.clientX - s.left) / w * 100 - size / 2, -1, 99 - size) * 10) / 10,
      y: Math.round(clamp((event.clientY - s.top) / w * 100 - size / 2, -1, s.height / w * 100 - size) * 10) / 10,
      kind: wandKind, ink: style.ink, size, rot: Math.round(Math.random() * 50 - 25),
    };
    myStamps.push(stamp);
    el('stamps').insertAdjacentHTML('beforeend', stampHTML(stamp, true));
    stampsDirty = true;
    el('wand-count').textContent = myStamps.length + ' of yours';
    el('wand-undo').disabled = false;
    el('wand-clear').disabled = false;
    if (!mine()) { saveDraft(); return; }
    clearTimeout(stampTimer);
    stampTimer = setTimeout(saveStamps, 700);
  });
  el('wand-toggle').addEventListener('click', () => setWand(!wandOn));
  el('wand-kinds').addEventListener('change', (event) => { if (SPARKLES[event.target.value]) wandKind = event.target.value; });
  el('wand-undo').addEventListener('click', () => { if (myStamps.pop()) stampsChanged(); });
  el('wand-clear').addEventListener('click', () => { if (myStamps.length) { myStamps = []; stampsChanged(); notify('Your sparkles are cleared'); } });
  document.addEventListener('keydown', (event) => { if (event.key === 'Escape' && wandOn) setWand(false); });

  /* ---------- tilt ---------- */
  function syncTilt() {
    el('tilt').value = String(pos.rot);
    el('tilt-value').textContent = (pos.rot > 0 ? '+' : '') + pos.rot + '°';
  }
  el('tilt').addEventListener('input', () => {
    pos.rot = clamp(Math.round(Number(el('tilt').value) * 2) / 2, -10, 10);
    el('tilt-value').textContent = (pos.rot > 0 ? '+' : '') + pos.rot + '°';
    const d = layer.querySelector('.is-draft');
    if (d) d.style.setProperty('--rot', pos.rot + 'deg');
  });

  /* ---------- events ---------- */
  el('contributor-name').addEventListener('input', () => { saveDraft(); error(); renderSheet(); });
  el('card-message').addEventListener('input', () => { saveDraft(); updateCount(); error(); renderSheet(); });
  el('sign-form').addEventListener('change', (event) => {
    const t = event.target;
    if (t.name === 'font' && FONTS[t.value]) style.font = t.value;
    else if (t.name === 'ink' && INKS[t.value]) style.ink = t.value;
    else if (t.name === 'texture' && TEXTURES[t.value]) style.texture = t.value;
    else if (t.name === 'sparkle' && SPARKLES[t.value]) style.sparkle = t.value;
    else return;
    syncPickers();
    saveDraft();
    renderSheet();
  });
  el('sign-form').addEventListener('submit', (event) => {
    event.preventDefault();
    if (!canWrite) return;
    const name = el('contributor-name').value.trim();
    const message = el('card-message').value.trim();
    if (!name || [...name].length > 60 || CONTROL.test(name) || /\n/.test(name)) { error('Please add your name (up to 60 characters).'); el('contributor-name').focus(); return; }
    if (!message) { error('Please write a short message for the card.'); el('card-message').focus(); return; }
    if ([...message].length > MESSAGE_MAX || CONTROL.test(message)) { error('Please keep your message under ' + MESSAGE_MAX + ' characters.'); el('card-message').focus(); return; }
    const chip = el('chip-in').checked;
    const existing = mine();
    const body = { name, message, inPool: chip, ...style, x: pos.x ?? 3, y: pos.y ?? TOP_MIN, rot: pos.rot, stamps: myStamps.slice() };
    run((ref) => {
      const now = Date.now();
      return existing ? ref.update({ ...body, updatedAt: now }) : ref.set({ ...body, createdAt: now, updatedAt: now });
    }, () => {
      write(DRAFT, { font: style.font, ink: style.ink, texture: style.texture, sparkle: style.sparkle });
      stampsDirty = false;
      finishEdit();
      renderAll();
      el('pool-save-note').textContent = existing ? 'Your note is updated for everyone.' : chip ? 'Signed, and you’re in for the gift. Thank you!' : 'Signed. Thank you!';
      notify(existing ? 'Your note is updated' : EVENT.copy.signedToast);
    });
  });
  el('pool-cancel').addEventListener('click', () => {
    if (inFlight) return;
    finishEdit();
    el('sign-form').reset();
    syncTilt();
    error();
    renderAll();
  });
  el('edit-signature').addEventListener('click', beginEdit);
  el('toggle-pool').addEventListener('click', () => { const own = mine(); if (own) setPool(!own.inPool); });
  el('remove-signature').addEventListener('click', () => {
    run((ref) => ref.delete(), () => {
      myStamps = [];
      stampsDirty = false;
      finishEdit();
      el('sign-form').reset();
    syncTilt();
      el('chip-in').checked = true;
      syncPickers();
      updateCount();
      el('pool-save-note').textContent = 'Your signature is removed. You’re welcome to sign again.';
      notify('Your signature is removed');
    });
  });
  el('gift-side-cta').addEventListener('click', (event) => { if (event.target.closest('[data-join-pool]')) setPool(true); });
  el('share-pool').addEventListener('click', async () => {
    try { await navigator.clipboard.writeText(SHARE_URL); notify('Page link copied — ready to share'); }
    catch {
      const copy = document.createElement('input');
      copy.value = SHARE_URL;
      copy.className = 'pool-copy-fallback';
      copy.setAttribute('aria-label', 'Page link');
      el('share-pool').after(copy);
      copy.select();
      notify('Select and copy the link beside the button');
    }
  });
  let resizeTimer;
  window.addEventListener('resize', () => { clearTimeout(resizeTimer); resizeTimer = setTimeout(() => { if (!drag) renderSheet(); }, 150); });
  if (document.fonts?.ready) document.fonts.ready.then(() => { if (!drag) renderSheet(); });

  async function connect() {
    updateCount();
    setStatus('Connecting…');
    setBusy(false);
    const unavailable = () => {
      setStatus('Card unavailable here', 'error');
      el('signatures-empty').textContent = 'The card opens when you view this page signed in to Claude. You can still explore the gifts below.';
      el('pool-roster').innerHTML = '<p class="pool-roster-empty">The pool opens when you’re signed in to Claude.</p>';
      readOnly('Sign in to Claude and open this page from its link to sign the card.');
    };
    if (!window.claude || typeof window.claude.use !== 'function') { unavailable(); return; }
    const [db, user] = await Promise.all([window.claude.use('db'), window.claude.use('user')]);
    if (!db) { unavailable(); return; }
    myId = user ? await user.id() : null;
    pool = db.collection('pool');
    try { if (myId) pool.doc(myId); } catch { myId = null; }
    const allowed = user && typeof user.can === 'function' ? await user.can('data.write') : null;
    canWrite = Boolean(myId) && allowed !== false;
    setBusy(false);
    if (!myId) readOnly('Sign in to Claude to sign the card.');
    else if (!canWrite) readOnly('Your access to this page is view-only, so you can read the card but not sign it here. Ask the organiser to invite you as a Contributor or Editor.');
    else renderAll();
    const timer = setTimeout(() => setStatus(loaded ? 'Reconnecting · showing last update' : 'Still connecting…', 'error'), 10000);
    pool.onSnapshot((snap) => {
      apply(snap.docs);
      if (!snap.metadata.fromCache) { clearTimeout(timer); setStatus('Live'); }
    }, () => {
      clearTimeout(timer);
      setStatus(loaded ? 'Disconnected · showing last update' : 'Unable to connect', 'error');
    });
  }
  buildPickers();
  buildWand();
  setWand(false);
  syncTilt();
  renderAll();
  connect();
  return { refresh: () => {} };
}

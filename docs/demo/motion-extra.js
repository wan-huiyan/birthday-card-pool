// motion-extra: two small motions added on top of the original design (2026-11-23).
// 1. Pressing Pottery / Perfume: the icon hops (lead), the bar slides (CSS, together), the count pops,
//    and one clay token floats up as the hop settles. Taking a vote back only dips the icon.
// 2. Candles in the hero portrait get warm flickering glows, each at its own pace (positions from data-flames).
// Reduced motion: nothing moves; the candle glow is hidden by CSS.
(() => {
  const reduced = () => window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  const canAnimate = 'animate' in Element.prototype;
  const SPRING = 'cubic-bezier(0.34, 1.56, 0.64, 1)';
  const OUT = 'cubic-bezier(0.23, 1, 0.32, 1)';
  const COLORS = { pottery: '#c98a6b', perfume: '#c07b8e' };

  /* ---------- 1. vote buttons ---------- */
  function token(button, kind) {
    const icon = button.querySelector('.icon');
    const r = (icon || button).getBoundingClientRect();
    if (!r.width) return;
    const t = document.createElement('span');
    t.className = 'mx-token';
    t.setAttribute('aria-hidden', 'true');
    t.style.setProperty('--mx-c', COLORS[kind] || COLORS.pottery);
    t.style.left = (r.left + r.width / 2 - 11) + 'px';
    t.style.top = (r.top + r.height / 2 - 11) + 'px';
    const svg = icon && icon.querySelector('svg');
    if (svg) t.appendChild(svg.cloneNode(true));
    document.body.appendChild(t);
    const a = t.animate([
      { opacity: 0, transform: 'translateY(0) scale(0.6)' },
      { opacity: 1, transform: 'translateY(-8px) scale(1)', offset: 0.25 },
      { opacity: 0, transform: 'translateY(-26px) scale(0.92)' },
    ], { duration: 700, delay: 120, easing: OUT, fill: 'backwards' });
    a.onfinish = a.oncancel = () => t.remove();
  }

  function onVote(button) {
    const kind = button.dataset.voteKind;
    const was = button.getAttribute('aria-pressed') === 'true';
    setTimeout(() => { // runs right after app.js has handled the same click and updated aria-pressed
      const now = button.getAttribute('aria-pressed') === 'true';
      if (now === was || reduced() || !canAnimate) return;
      const icon = button.querySelector('.icon');
      const count = button.querySelector('.vote-count');
      if (icon) {
        icon.getAnimations().forEach((x) => x.cancel()); // a quick re-press restarts, never stacks
        icon.animate(now
          ? [{ transform: 'none' }, { transform: 'translateY(-5px) scale(1.18)', offset: 0.4 }, { transform: 'none' }]
          : [{ transform: 'none' }, { transform: 'scale(0.9)', offset: 0.45 }, { transform: 'none' }],
        { duration: now ? 460 : 240, easing: now ? SPRING : OUT });
      }
      if (now && count) {
        count.getAnimations().forEach((x) => x.cancel());
        count.animate([{ transform: 'scale(1)' }, { transform: 'scale(1.25)', offset: 0.4 }, { transform: 'scale(1)' }],
          { duration: 260, delay: 60, easing: OUT });
      }
      if (now) token(button, kind);
    });
  }

  document.addEventListener('click', (event) => {
    const button = event.target && event.target.closest ? event.target.closest('[data-vote-kind]') : null;
    if (button && !button.disabled) onVote(button);
  }, true);

  /* ---------- 2. candle glow on the portrait ---------- */
  // Flame centres come from the portrait's data-flames attribute: [[x%, y%, seconds, offset], ...] measured on
  // that page's own portrait image. No attribute (e.g. a kit page with another photo) means no candle glow.
  const portrait = document.querySelector('.birthday-portrait[data-flames]');
  let FLAMES = [];
  try { FLAMES = portrait ? JSON.parse(portrait.dataset.flames) : []; } catch { FLAMES = []; }
  if (portrait && Array.isArray(FLAMES) && FLAMES.length) {
    const layer = document.createElement('span');
    layer.className = 'mx-flames';
    layer.setAttribute('aria-hidden', 'true');
    FLAMES.forEach(([x, y, dur = 2, delay = 0]) => {
      const f = document.createElement('span');
      f.className = 'mx-flame';
      f.style.left = x + '%';
      f.style.top = y + '%';
      f.style.setProperty('--dur', dur + 's');
      f.style.setProperty('--delay', -delay + 's');
      layer.appendChild(f);
    });
    portrait.appendChild(layer);
  }
})();

import { EVENT } from './event.js';
// cute.js: the sparkle-that-page effects, tuned for this page.
// - Clay wand cursor (fairy_cursor.js with the page's own --stp-wand art in card.css), sparkle trail
//   (sparkle_trail.js, page colours via --stp-c*) and the clay balloon (clay-balloon.js) run on their own from load.
// - A one-time "all done" finale (secret_word.js finale) once someone has signed, voted and hearted.
const fx = () => window.SparkleThatPage || {};

const FINALE_KEY = EVENT.storagePrefix + '-finale-v1';
let baseline = null;
let fired = false;
const seen = () => { try { return localStorage.getItem(FINALE_KEY) === '1'; } catch { return false; } };
const remember = () => { try { localStorage.setItem(FINALE_KEY, '1'); } catch { /* private window: once per visit instead */ } };

// Fires only when someone completes all three during this visit, never on page load,
// so people who had already done everything earlier do not see it out of the blue.
export function checkAllDone({ ready, signed, voted, hearted }) {
  if (!ready) return;
  const done = signed && voted && hearted;
  if (baseline === null) { baseline = done; return; }
  if (!done) { baseline = false; return; }
  if (baseline || fired || seen()) return;
  fired = true;
  remember();
  fx().secretWord?.finale('All done: card signed, vote in, gifts voted. Thank you!');
}

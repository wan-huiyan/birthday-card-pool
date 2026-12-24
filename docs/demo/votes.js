import { EVENT } from './event.js';

/**
 * Shared votes: what would the birthday person love (the event's gift categories, multiple choice)
 * and which gift ideas people have hearted.
 *
 * One document per person in the db collection 'votes', id = their Claude user id:
 *   { kinds: ['<category id>', ...], hearts: ['<id>' | '<id>+<id>', ...], updatedAt: <ms> }
 * The document is never deleted: clearing everything writes empty arrays, so its
 * existence also marks "already migrated from this browser's saved picks".
 * Everything read from the db is untrusted: shapes are validated and capped.
 */

export const KINDS = EVENT.categories.map((c) => c.id);
export const MAX_HEARTS = 60;
const DEBOUNCE_MS = 550;

/**
 * @param {{
 *   isValidHeart: (key: string) => boolean,
 *   getLocalHearts: () => string[],
 *   setLocalHearts: (keys: string[]) => void,
 *   onChange: (summary: object) => void,
 *   notify: (message: string) => void,
 * }} options
 */
export function initVotes({ isValidHeart, getLocalHearts, setLocalHearts, onChange, notify }) {
  let collection = null;
  let myId = null;
  let canWrite = false;
  let loaded = false;          // a server (non-cache) snapshot has arrived
  let status = 'connecting';   // connecting | live | slow | error | unavailable
  let reason = '';             // why voting is disabled, shown under the buttons
  let others = [];             // [{ kinds:Set, hearts:Set }] for everyone except me
  let mine = { kinds: new Set(), hearts: [] };
  let ownServer = null;        // my doc as the server last showed it (cleaned)
  let mineExists = false;      // my doc exists on the server
  let seeded = false;
  let dirty = false;           // a local change not yet written
  let pending = 0;             // writes queued or in flight
  let failures = 0;            // consecutive failed writes, for the retry backoff
  let version = 0;
  let timer = null;
  let lastWritten = '';        // what the server holds after my last finished write
  let lastQueued = '';         // what my newest queued write will leave on the server
  let chain = Promise.resolve();
  // One write at a time to my document, in order.
  const queued = (fn) => { const p = chain.then(fn); chain = p.catch(() => {}); return p; };

  const cleanKinds = (value) => Array.isArray(value)
    ? [...new Set(value.slice(0, 4).filter((k) => KINDS.includes(k)))] : [];
  const cleanHearts = (value) => Array.isArray(value)
    ? [...new Set(value.slice(0, MAX_HEARTS * 2).filter((k) => typeof k === 'string' && k.length <= 80 && isValidHeart(k)))].slice(0, MAX_HEARTS)
    : [];

  function summary() {
    const heartCounts = new Map();
    const kindCounts = Object.fromEntries(KINDS.map((k) => [k, 0]));
    let voters = 0;
    const tally = (kinds, hearts) => {
      if (kinds.size) voters += 1;
      kinds.forEach((k) => { kindCounts[k] += 1; });
      hearts.forEach((h) => heartCounts.set(h, (heartCounts.get(h) || 0) + 1));
    };
    others.forEach((p) => tally(p.kinds, p.hearts));
    // When I can write, my live choices are what everyone will see. When I cannot,
    // count my doc as the server holds it, like anyone else's.
    if (canWrite) tally(mine.kinds, new Set(getLocalHearts()));
    else if (ownServer) tally(new Set(ownServer.kinds), new Set(ownServer.hearts));
    return {
      loaded,
      status,
      canWrite,
      reason,
      shared: Boolean(collection),
      voters,
      kindCounts,
      heartCounts,
      myKinds: new Set(mine.kinds),
    };
  }
  const emit = () => onChange(summary());

  function readOnly(message) {
    canWrite = false;
    reason = message;
    clearTimeout(timer);
    dirty = false;
    emit();
  }

  function body() {
    return { kinds: KINDS.filter((k) => mine.kinds.has(k)), hearts: getLocalHearts().slice(0, MAX_HEARTS) };
  }
  function schedule(delay = DEBOUNCE_MS) {
    // Nothing is written before the first server snapshot: until then I do not
    // know whether my doc already exists, and a write could replace it.
    if (!canWrite || !collection || !myId || !loaded) return;
    dirty = true;
    version += 1;
    clearTimeout(timer);
    timer = setTimeout(save, delay);
  }
  // Put my last server copy back on screen (after a write that could not be saved).
  function revertToServer() {
    if (!mineExists || !lastWritten) return;
    try {
      const last = JSON.parse(lastWritten);
      mine.kinds = new Set(cleanKinds(last.kinds));
      setLocalHearts(cleanHearts(last.hearts));
    } catch { /* keep what is shown */ }
  }
  function save() {
    const data = body();
    const serial = JSON.stringify(data);
    const at = version;
    // Compare with what the newest queued write will leave, not the last finished one.
    if (serial === lastQueued && mineExists) { if (at === version && pending === 0) dirty = false; return; }
    lastQueued = serial;
    pending += 1;
    queued(() => collection.doc(myId).set({ ...data, updatedAt: Date.now() })).then(() => {
      pending -= 1;
      failures = 0;
      lastWritten = serial;
      mineExists = true;
      if (at === version) dirty = false;
    }, (caught) => {
      pending -= 1;
      lastQueued = lastWritten;
      if (caught && (caught.code === 'invalid_argument' || caught.code === 'permission_denied' || caught.code === 'not_granted')) {
        revertToServer();
        readOnly('Your access to this page is view-only, so your votes and hearts stay on this browser.');
        return;
      }
      if (at !== version) return; // a newer change is already scheduled
      failures += 1;
      if (failures <= 3) {
        // Keep the change marked unsaved and try again shortly.
        clearTimeout(timer);
        timer = setTimeout(save, 1500 * 2 ** (failures - 1));
        return;
      }
      failures = 0;
      dirty = false;
      if (mineExists) {
        revertToServer();
        notify('Your vote didn’t save, so it has been undone. Please try again.');
      } else {
        // The first copy of my saved picks did not land: keep them here and retry on the next update.
        seeded = false;
        notify('Your hearts didn’t save yet. They are kept on this browser.');
      }
      emit();
    });
  }

  function apply(snap) {
    const fromCache = Boolean(snap.metadata && snap.metadata.fromCache);
    const docs = Array.isArray(snap.docs) ? snap.docs : [];
    const read = (d) => {
      const raw = (typeof d.data === 'function' ? d.data() : null) || {};
      return { kinds: cleanKinds(raw.kinds), hearts: cleanHearts(raw.hearts) };
    };
    // Find my doc before capping, so it is never mistaken for missing.
    const ownDoc = myId ? docs.find((d) => d && d.id === myId) : null;
    const own = ownDoc ? read(ownDoc) : null;
    others = docs.filter((d) => d && d !== ownDoc).slice(0, 500)
      .map(read).map((e) => ({ kinds: new Set(e.kinds), hearts: new Set(e.hearts) }));
    if (!fromCache) loaded = true;
    if (own) {
      ownServer = own;
      mineExists = true;
      seeded = true;
      if (!canWrite) {
        // View-only: show my server vote, but leave this browser's hearts alone.
        mine.kinds = new Set(own.kinds);
      } else if (!dirty && pending === 0) {
        // Never let an echo overwrite a toggle that is still waiting to be written.
        mine.kinds = new Set(own.kinds);
        lastWritten = JSON.stringify({ kinds: KINDS.filter((k) => mine.kinds.has(k)), hearts: own.hearts });
        lastQueued = lastWritten;
        if (JSON.stringify(own.hearts) !== JSON.stringify(getLocalHearts())) setLocalHearts(own.hearts);
      }
    } else {
      if (!fromCache) ownServer = null;
      if (!fromCache && !seeded && canWrite) {
        // First visit with shared votes: carry this browser's saved picks over once.
        seeded = true;
        if (getLocalHearts().length || mine.kinds.size) schedule(0);
      }
    }
    emit();
  }

  async function connect() {
    emit();
    const unavailable = () => {
      status = 'unavailable';
      collection = null;
      readOnly('Voting opens when you view this page signed in to Claude.');
    };
    if (!window.claude || typeof window.claude.use !== 'function') { unavailable(); return; }
    let db = null;
    let user = null;
    try { [db, user] = await Promise.all([window.claude.use('db'), window.claude.use('user')]); } catch { /* treated as unavailable */ }
    if (!db) { unavailable(); return; }
    try { myId = user && typeof user.id === 'function' ? await user.id() : null; } catch { myId = null; }
    try {
      collection = db.collection('votes');
      if (myId) collection.doc(myId);
    } catch { myId = null; }
    if (!collection) { unavailable(); return; }
    let allowed = null;
    try { allowed = user && typeof user.can === 'function' ? await user.can('data.write') : null; } catch { allowed = null; }
    canWrite = Boolean(myId) && allowed !== false;
    if (!myId) readOnly('Sign in to Claude to vote. You can still see everyone’s votes.');
    else if (!canWrite) readOnly('Your access to this page is view-only, so you can see the votes but not add yours. Ask the organiser to invite you as a Contributor or Editor.');
    else emit();
    const slow = setTimeout(() => { status = loaded ? 'error' : 'slow'; emit(); }, 10000);
    try {
      collection.onSnapshot((snap) => {
        if (!(snap.metadata && snap.metadata.fromCache)) { clearTimeout(slow); status = 'live'; }
        apply(snap);
      }, () => {
        clearTimeout(slow);
        status = 'error';
        emit();
      });
    } catch {
      clearTimeout(slow);
      status = 'error';
      emit();
    }
  }

  connect();

  return {
    /** Toggle my vote for one kind. Returns false when voting is not possible here. */
    toggleKind(kind) {
      if (!KINDS.includes(kind) || !canWrite || !loaded) return false;
      if (mine.kinds.has(kind)) mine.kinds.delete(kind); else mine.kinds.add(kind);
      schedule();
      emit();
      return true;
    },
    /** Call after my local hearts change; shares them when allowed. */
    heartsChanged() {
      schedule();
      emit();
    },
    isShared: () => Boolean(collection) && canWrite && loaded,
  };
}

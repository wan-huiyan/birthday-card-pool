/* A copy for the read-only demo only, where demo.js blocks every save. The rule below still holds
 * for a real card. */
/* TEST ONLY. Never publish this file, and never add it to a build folder you will publish.
 * A stand-in for the claude.ai runtime (window.claude.use('db') and use('user')) so a built page can be
 * tested on a local server. Put it in a COPY of the build:  cp -R out out-test; cp scripts/fake-claude.js out-test/
 * then add  <script src="fake-claude.js"></script>  just before </head> in out-test/index.html.
 *
 * It seeds 6 signers (Ash, Bea, Cal, Dee, Eve, Fin), all chipping in, and two votes. The votes are made from
 * the built page's own ids (read from event.js and gifts.js next to it): the first one or two categories and
 * the first few gifts, plus one pairing heart when the event has pairings, and a few junk ids the page must
 * ignore. So it works with any config, and no example ids are baked in.
 *
 * Query flags:  ?empty=1   no votes at all (an empty page)
 *               ?user=none no signed-in user (view-only path)
 *               ?mine=1    adds your own vote, made the same way
 *               ?can=false user.can() says no write access (view-only message)
 *               ?failWrites=N  the first N vote writes fail (retry path)
 * Writes are recorded in window.__writes; the fake db is window.__store.
 */
(function(){
  const q = new URLSearchParams(location.search);
  const me = q.get('user') === 'none' ? null : 'me-123';
  const store = {
    pool: { a1: { name:'Ash', message:'Happy birthday!', inPool:true, createdAt:1 }, b2: { name:'Bea', message:'Hope there is cake.', inPool:true, createdAt:2 }, c3: { name:'Cal', message:'Another year of excellent coffee!', inPool:true, createdAt:3 }, d4: { name:'Dee', message:'Lots of love from me and the cat', inPool:true, createdAt:4 }, e5: { name:'Eve', message:'May all your plants see another birthday', inPool:true, createdAt:5 }, f6: { name:'Fin', message:'Best desk neighbour ever', inPool:true, createdAt:6 } },
    votes: {},
  };
  // Seed the votes from the page's own data. A page without event.js derives the categories from the gifts.
  const seeded = (async () => {
    if (q.get('empty') === '1') return;
    // Only load modules app.js itself imports, so a page without one gets no 404 in the console.
    const appText = await fetch(new URL('app.js', location.href)).then((r) => r.text()).catch(() => '');
    const imported = (name) => appText.includes("'./" + name + "'");
    const load = async (name) => { try { return imported(name) ? await import(new URL(name, location.href).href) : null; } catch (e) { return null; } };
    const gifts = (await load('gifts.js')) || (await load('catalogue.js')) || {};
    const event = ((await load('event.js')) || {}).EVENT || null;
    const items = gifts.experiences || [];
    const cats = event ? event.categories.map((c) => c.id) : [...new Set(items.map((x) => x.category))];
    const pairCats = event ? (event.pairing && event.pairing.categories) : (cats.length === 2 ? cats : null);
    const first = (cat) => (items.find((x) => x.category === cat) || {}).id;
    const pair = pairCats && first(pairCats[0]) && first(pairCats[1]) ? [first(pairCats[0]), first(pairCats[1])].sort().join('+') : null;
    const g = items.map((x) => x.id);
    const only = (list) => list.filter((x) => x !== undefined && x !== null);
    store.votes.a1 = { kinds: only([cats[0]]), hearts: only([g[0], pair, 'bogus-id']), updatedAt: 1 };
    store.votes.b2 = { kinds: only([cats[0], cats[1], 'evil']), hearts: only([g[0], g[3], 42]), updatedAt: 2 };
    if (q.get('mine') === '1') store.votes['me-123'] = { kinds: only([cats[0]]), hearts: only([g[0], g[3], pair]), updatedAt: 3 };
  })();
  const snapDelay = Number(q.get('snapDelay') || 120);
  const writeDelay = Number(q.get('writeDelay') || 80);
  let failWrites = Number(q.get('failWrites') || 0);
  const canVal = q.get('can') === 'false' ? false : true;
  window.__fireVotes = () => fire('votes');
  const subs = {};
  window.__writes = [];
  const snap = (name, fromCache) => ({ metadata:{ fromCache }, docs: Object.entries(store[name]).map(([id, v]) => ({ id, data: () => JSON.parse(JSON.stringify(v)) })) });
  const fire = (name) => (subs[name]||[]).forEach((fn) => setTimeout(() => fn(snap(name, false)), 30));
  const collection = (name) => {
    store[name] = store[name] || {};
    return {
      doc: (id) => ({
        set: async (obj) => { window.__writes.push([name,id,'set',obj]); await new Promise(r=>setTimeout(r,writeDelay)); if (name==='votes' && failWrites > 0) { failWrites -= 1; const e = new Error('network'); e.code='unavailable'; throw e; } store[name][id] = JSON.parse(JSON.stringify(obj)); fire(name); },
        update: async (obj) => { window.__writes.push([name,id,'update',obj]); store[name][id] = { ...(store[name][id]||{}), ...obj }; fire(name); },
        delete: async () => { window.__writes.push([name,id,'delete']); delete store[name][id]; fire(name); },
      }),
      onSnapshot: (fn) => { (subs[name] = subs[name] || []).push(fn); setTimeout(() => fn({ metadata:{fromCache:true}, docs:[] }), 10); setTimeout(() => fn(snap(name, false)), name==='votes' ? snapDelay : 120); return () => {}; },
    };
  };
  const db = { collection };
  const user = me ? { id: async () => me, can: async () => canVal } : null;
  window.__store = store;
  window.claude = { use: async (n) => { await seeded; return n === 'db' ? db : n === 'user' ? user : null; } };
})();

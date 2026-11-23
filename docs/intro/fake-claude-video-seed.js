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
    pool: {"u0": {"name": "Priya", "message": "Happy birthday, Alex! Coffee's on me this week.", "inPool": true, "font": "caveat", "ink": "rose", "texture": "pen", "sparkle": "stars", "createdAt": 1}, "u1": {"name": "Sam", "message": "Have the best day, you legend.", "inPool": true, "font": "gaegu", "ink": "sage", "texture": "marker", "sparkle": "hearts", "createdAt": 2}, "u2": {"name": "Jordan", "message": "So lucky to work with you!", "inPool": true, "font": "patrick", "ink": "sky", "texture": "pen", "sparkle": "flowers", "createdAt": 3}, "u3": {"name": "Mei", "message": "Wishing you a year of good cups and green things.", "inPool": true, "font": "sniglet", "ink": "plum", "texture": "cotton", "sparkle": "none", "createdAt": 4}, "u4": {"name": "Tom", "message": "Happy birthday!!", "inPool": false, "font": "pacifico", "ink": "coral", "texture": "pen", "sparkle": "confetti", "createdAt": 5}, "u5": {"name": "Ines", "message": "You make Mondays better.", "inPool": true, "font": "gochi", "ink": "honey", "texture": "doodle", "sparkle": "stars", "createdAt": 6}, "u6": {"name": "Kofi", "message": "Many happy returns!", "inPool": true, "font": "caveat", "ink": "forest", "texture": "pen", "sparkle": "hearts", "createdAt": 7}, "u7": {"name": "Lena", "message": "Cake in the kitchen at 3?", "inPool": true, "font": "stack", "ink": "rose", "texture": "paper", "sparkle": "flowers", "createdAt": 8}, "u8": {"name": "Ravi", "message": "Have a lovely one, Alex.", "inPool": true, "font": "story", "ink": "sky", "texture": "pen", "sparkle": "none", "createdAt": 9}, "u9": {"name": "Noor", "message": "Thank you for always helping.", "inPool": false, "font": "gamja", "ink": "sage", "texture": "marker", "sparkle": "confetti", "createdAt": 10}, "u10": {"name": "Ella", "message": "Hip hip hooray!", "inPool": true, "font": "melody", "ink": "coral", "texture": "pen", "sparkle": "stars", "createdAt": 11}, "u11": {"name": "Dan", "message": "Best desk neighbour ever.", "inPool": true, "font": "patrick", "ink": "plum", "texture": "pen", "sparkle": "hearts", "createdAt": 12}, "u12": {"name": "Yuki", "message": "Enjoy every minute!", "inPool": true, "font": "gaegu", "ink": "honey", "texture": "cotton", "sparkle": "flowers", "createdAt": 13}, "u13": {"name": "Ben", "message": "Happy birthday from all of us.", "inPool": true, "font": "caveat", "ink": "forest", "texture": "pen", "sparkle": "none", "createdAt": 14}},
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
    for (const k of ['u2','u3','u5','u6','u7','u8']) store.votes[k] = { kinds: only([cats[k==='u3'||k==='u8'?1:0]]), hearts: only([g[0], g[1], g[2]].slice(0, 1 + (k.charCodeAt(1)%3))), updatedAt: 3 };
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

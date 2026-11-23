import { experiences, reviewedDate } from './gifts.js';
import { EVENT } from './event.js';
import { getGiftDiscovery, SIMPLE_GIFT_PENCE, toPence } from './gift-budget.js';
import { initPool } from './pool.js';
import { initVotes, MAX_HEARTS } from './votes.js';
import { checkAllDone } from './cute.js';

const C = EVENT.copy;
// Fill {token} placeholders that are only known at run time (amounts, counts).
const fill = (text, vars = {}) => String(text).replace(/\{(\w+)\}/g, (m, k) => (k in vars ? String(vars[k]) : m));
const categoryIndex = new Map(EVENT.categories.map((c, i) => [c.id, i]));
const categoryOf = (id) => EVENT.categories[categoryIndex.get(id)] || EVENT.categories[0];
const byCategory = (a, b) => categoryIndex.get(a.category) - categoryIndex.get(b.category);
const PAIR = EVENT.pairing ? [...EVENT.pairing.categories].sort().join('+') : null;
const storageKey = (name) => EVENT.storagePrefix + '-' + name;
const byId = new Map(experiences.map((x) => [x.id, x]));
const dom = (id) => document.getElementById(id);
const escape = (value) => String(value ?? '').replace(/[&<>"']/g, (c) => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const money = (n) => EVENT.currencySymbol + Number(n).toLocaleString(EVENT.locale, { maximumFractionDigits: 2 });
const hours = (n) => String(n).replace('.5', '½') + (n === 1 ? ' hour' : ' hours');
const svg = {
  heart: '<path d="M20.8 4.6a5.5 5.5 0 0 0-7.8 0L12 5.7l-1.1-1.1a5.5 5.5 0 0 0-7.8 7.8L12 21l8.8-8.6a5.5 5.5 0 0 0 0-7.8Z"/>',
  gift: '<rect x="3" y="8" width="18" height="4" rx="1"/><path d="M5 12v9h14v-9M12 8v13"/><path d="M12 8H8a3 3 0 1 1 3-3Zm0 0h4a3 3 0 1 0-3-3Z"/>',
  pot: '<path d="M5 10h14c0 8-3 11-7 11S5 18 5 10ZM8 22h8M5 7h14M10 3c-2 1 2 2 0 3m4-3c-2 1 2 2 0 3"/>',
  bottle: '<rect x="6" y="9" width="12" height="13" rx="2"/><path d="M9 9V5h6v4M9 5V2h6v3"/><rect x="9" y="13" width="6" height="5" rx=".5"/>',
  book: '<path d="M4 5.5C6.5 4 9.5 4 12 5.5v14c-2.5-1.5-5.5-1.5-8 0Z"/><path d="M12 5.5c2.5-1.5 5.5-1.5 8 0v14c-2.5-1.5-5.5-1.5-8 0"/>',
  cup: '<path d="M5 9h11v5a5 5 0 0 1-5 5h-1a5 5 0 0 1-5-5Z"/><path d="M16 11h1.5a2.5 2.5 0 0 1 0 5H16M9 3c-1 1 1 2 0 3m4-3c-1 1 1 2 0 3M4 22h14"/>',
  plant: '<path d="M7 14h10l-1.5 7h-7Z"/><path d="M12 14V7m0 3c-4 0-6-2-6-5 4 0 6 2 6 5Zm0-2c4 0 6-2 6-5-4 0-6 2-6 5Z"/>',
  ticket: '<path d="M3 8a2 2 0 0 0 0 4v0a2 2 0 0 1 0 4v2h18v-2a2 2 0 0 1 0-4 2 2 0 0 0 0-4V6H3Z"/><path d="M14 6v12" stroke-dasharray="2 2"/>',
  star: '<path d="m12 3 2.6 5.6 6 .7-4.5 4.1 1.2 6L12 16.4 6.7 19.4l1.2-6L3.4 9.3l6-.7Z"/>',
  check: '<path d="m5 12 4 4L19 6"/>',
  minus: '<path d="M5 12h14"/>',
  clock: '<circle cx="12" cy="12" r="9"/><path d="M12 7v5l3 2"/>',
  pin: '<path d="M20 10c0 6-8 12-8 12S4 16 4 10a8 8 0 1 1 16 0Z"/><circle cx="12" cy="10" r="2.5"/>',
  close: '<path d="m6 6 12 12M6 18 18 6"/>',
  pen: '<path d="M4 20h4L19 9a2.8 2.8 0 0 0-4-4L4 16v4Z"/><path d="m13.5 6.5 4 4"/>',
};
const icon = (name) => '<span class="icon" aria-hidden="true"><svg viewBox="0 0 24 24">' + (svg[name] || svg.gift) + '</svg></span>';
document.querySelectorAll('[data-icon]').forEach((el) => {
  el.innerHTML = '<svg viewBox="0 0 24 24" aria-hidden="true">' + svg[el.dataset.icon] + '</svg>';
});

const storageRead = (key, fallback) => {
  try { return JSON.parse(localStorage.getItem(key)) ?? fallback; } catch { return fallback; }
};
const storageWrite = (key, data) => {
  try { localStorage.setItem(key, JSON.stringify(data)); } catch { /* The finder works without browser storage. */ }
};
let pool = { loaded: false, participants: [], estimate: { minPence: 0, maxPence: 0, count: 0, perPersonMinPence: EVENT.budget.perPersonMinPence, perPersonMaxPence: EVENT.budget.perPersonMaxPence }, updatedAt: null };
const state = {
  people: 1,
  sort: 'recommended',
  unlockedOnly: false,
};
// Shared votes and heart totals (votes.js). Empty until the db answers.
let votes = { loaded: false, status: 'connecting', canWrite: false, reason: '', shared: false, voters: 0, kindCounts: Object.fromEntries(EVENT.categories.map((c) => [c.id, 0])), heartCounts: new Map(), myKinds: new Set() };
let votesApi = null;
let saved = storageRead(storageKey('saved-v1'), []);
if (!Array.isArray(saved)) saved = [];
saved = saved.filter((s) => s && Array.isArray(s.ids) && s.ids.length > 0 && s.ids.length < 3 && s.ids.every((id) => byId.has(id)))
  // Present old two-person bookmarks as one-person ones, without rewriting storage
  // until the visitor explicitly changes their saved picks.
  .map((s) => ({ ids: s.ids, people: 1 }))
  .filter((s, index, entries) => entries.findIndex((entry) => keyFor(entry.ids) === keyFor(s.ids)) === index)
  .slice(0, MAX_HEARTS);
let currentRecommendations = [];
let modalView = null;
let toastTimer;

function keyFor(ids) {
  return [...ids].sort().join('+');
}
// A heart key is one gift id, or (when the event has pairings) one id from each
// pairing category, sorted and joined by '+'.
function isValidHeart(key) {
  if (typeof key !== 'string') return false;
  const ids = key.split('+');
  if (ids.length < 1 || ids.length > 2 || !ids.every((id) => byId.has(id)) || keyFor(ids) !== key) return false;
  if (ids.length === 2) {
    const kinds = ids.map((id) => byId.get(id).category).sort().join('+');
    if (!PAIR || kinds !== PAIR) return false;
  }
  return true;
}
const localHearts = () => saved.map((s) => keyFor(s.ids));
function isSaved(items) {
  const key = keyFor(items.map((x) => x.id));
  return saved.some((s) => keyFor(s.ids) === key);
}
const heartTotal = (key) => votes.heartCounts.get(key) || 0;
function heartLabel(items, savedAlready, total) {
  const names = items.map((x) => x.provider + ' ' + x.name).join(' and ');
  const countLabel = votes.loaded ? ' · ' + total + (total === 1 ? ' vote' : ' votes') + ' so far' : '';
  const localOnly = savedAlready && !votesApi?.isShared() ? ' (your vote is saved on this browser only)' : '';
  return (savedAlready ? 'Remove your vote for ' : 'Vote for ') + names + countLabel + localOnly;
}
function saveButton(items, extra = '') {
  const savedAlready = isSaved(items);
  const total = heartTotal(keyFor(items.map((x) => x.id)));
  return '<button type="button" class="heart-button has-count ' + extra + '" data-save="' + escape(items.map((x) => x.id).join('|')) + '" aria-pressed="' + savedAlready + '" aria-label="' + escape(heartLabel(items, savedAlready, total)) + '">' + icon('heart') + '<span class="vote-label">' + (savedAlready ? 'Voted' : 'Vote') + '</span>' + (votes.loaded ? '<span class="heart-count">' + total + '</span>' : '') + '</button>';
}
// A votes update from anyone: refresh heart totals in place, so focus and images stay put.
function refreshHearts() {
  document.querySelectorAll('[data-save]').forEach((button) => {
    const items = button.dataset.save.split('|').filter((id) => byId.has(id)).map((id) => byId.get(id));
    if (!items.length) return;
    const savedAlready = isSaved(items);
    const total = heartTotal(keyFor(items.map((x) => x.id)));
    button.setAttribute('aria-pressed', String(savedAlready));
    button.setAttribute('aria-label', heartLabel(items, savedAlready, total));
    const count = button.querySelector('.heart-count');
    if (count) count.textContent = String(total);
    const label = button.querySelector('.vote-label');
    if (label) label.textContent = savedAlready ? 'Voted' : 'Vote';
  });
}
function notify(message) {
  dom('toast').textContent = message;
  dom('toast').classList.add('show');
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => dom('toast').classList.remove('show'), 2200);
}
function toggleSaved(ids) {
  const key = keyFor(ids);
  const found = saved.findIndex((s) => keyFor(s.ids) === key);
  if (found >= 0) saved.splice(found, 1);
  else if (saved.length >= MAX_HEARTS) { notify('You have ' + MAX_HEARTS + ' votes already. Remove one first.'); return; }
  else saved.push({ ids, people: 1 });
  storageWrite(storageKey('saved-v1'), saved);
  if (votesApi) votesApi.heartsChanged();
  render();
  if (modalView?.type === 'saved') renderSaved();
  const shared = votesApi?.isShared();
  notify(found >= 0 ? 'Vote removed' : shared ? 'Voted · everyone can see the total' : 'Voted on this browser');
}
// The shared copy of my hearts arrived (another device, or first load): adopt it.
function setLocalHearts(keys) {
  saved = keys.filter(isValidHeart).slice(0, MAX_HEARTS).map((key) => ({ ids: key.split('+'), people: 1 }));
  storageWrite(storageKey('saved-v1'), saved);
  if (modalView?.type === 'saved') renderSaved();
}

function updateControls() {
  dom('saved-count').textContent = saved.length;
}
function poolStatus(total) {
  const pence = toPence(total);
  if (!pool.loaded) return { type: 'pending', label: 'An idea for our pool' };
  if (pence <= pool.estimate.minPence) return { type: 'unlocked', label: C.statusMin };
  if (pence <= pool.estimate.maxPence) return { type: 'possible', label: C.statusMax };
  return { type: 'locked', label: 'An idea for our pool' };
}
function renderMilestones(discovery) {
  const lowest = pool.estimate.minPence;
  const possible = pool.estimate.maxPence;
  const goal = discovery.goalPence;
  const ordinaryGift = goal === SIMPLE_GIFT_PENCE && discovery.minimumPence !== null;
  dom('pool-next-label').textContent = ordinaryGift ? C.nextLabelSimple
    : discovery.minimumPence === null ? C.nextLabelNone : 'For these gift preferences';
  dom('pool-next-amount').textContent = money(goal / 100);
  const lowerProgress = Math.min(100, lowest / goal * 100);
  const possibleProgress = Math.min(100, possible / goal * 100);
  dom('pool-progress-comfortable').style.width = lowerProgress + '%';
  dom('pool-progress-possible').style.width = possibleProgress + '%';
  dom('pool-progress').setAttribute('aria-valuenow', String(Math.round(lowerProgress)));
  dom('pool-progress').setAttribute('aria-label', 'Estimated pool towards a complete gift');
  dom('pool-progress').setAttribute('aria-valuetext', pool.loaded
    ? fill(C.progressValueText, { range: money(lowest / 100) + '–' + money(possible / 100), count: pool.estimate.count, amount: money(goal / 100) })
    : 'Connecting to the shared pool. A ' + money(goal / 100) + ' gift idea is shown.');

  let note;
  if (discovery.minimumPence === null) {
    note = C.noGiftNote;
  } else {
    note = ordinaryGift ? C.simpleGiftNote
      : fill(C.completeGiftStarts, { amount: money(goal / 100) });
    if (pool.loaded && lowest >= goal) note += ' ' + C.possibleAtMin;
    else if (pool.loaded && possible >= goal) note += ' ' + C.possibleAtMax;
    else note += ' As people join, the estimate will grow.';
    note += ' Actual contributions can be arranged privately before buying.';
  }
  dom('pool-progress-note').textContent = note;
  dom('pool-milestones').innerHTML = discovery.milestones.map((item) => {
    const status = poolStatus(item.total);
    return '<div class="pool-milestone ' + status.type + '"><span class="milestone-dot" aria-hidden="true">' + (['unlocked','possible'].includes(status.type) ? '≈' : '·') + '</span><span><strong>' + money(item.total) + '</strong><span>' + escape(item.kind === 'pairing' ? EVENT.pairing.milestoneLabel : (item.items[0].milestoneLabel || item.label)) + '</span><small>' + (status.type === 'unlocked' ? C.milestoneMin : status.type === 'possible' ? C.milestoneMax : 'An idea for our pool') + '</small></span></div>';
  }).join('');
}

function recommendationCard(candidate, index, featured = false) {
  const pairing = candidate.kind === 'pairing';
  const funding = poolStatus(candidate.total);
  const headline = pairing
    ? EVENT.pairing.headline.map(escape).join('<br>')
    : escape(candidate.items[0].name);
  const flag = escape(candidate.label.toUpperCase());
  return '<article class="recommendation ' + (featured ? 'featured' : '') + (funding.type === 'possible' ? ' conditional' : '') + '" data-recommendation="' + escape(candidate.id) + '">'
    + '<div class="recommendation-top"><p class="eyebrow">' + flag + '</p><div class="recommendation-price">' + money(candidate.total) + '<small>total</small></div></div>'
    + '<h3>' + headline + '</h3>'
    + '<div class="pick-items">' + candidate.items.map((item) => '<div class="pick-item"><img src="' + item.image + '" alt="" loading="lazy"><div><strong>' + escape(item.provider) + '</strong><span>' + escape(pairing ? item.name : item.keepsake) + '</span></div></div>').join('') + '</div>'
    + '<p class="pick-reason">' + escape(candidate.reason) + '</p>'
    + '<p class="pick-pool-status ' + funding.type + '">' + escape(funding.label) + '</p>'
    + '<div class="pick-actions"><button type="button" class="button ' + (featured ? 'primary' : 'secondary') + '" data-pick="' + index + '">' + (pairing ? 'View this pairing' : 'View this gift') + '</button>' + saveButton(candidate.items) + '</div></article>';
}

function prosCons(item, max = 2) {
  return '<div class="pros-cons"><div class="pros"><h4>' + icon('check') + 'Pros</h4><ul>' + item.pros.slice(0,max).map((x) => '<li>' + escape(x) + '</li>').join('') + '</ul></div><div class="cons"><h4>' + icon('minus') + 'Cons</h4><ul>' + item.cons.slice(0,max).map((x) => '<li>' + escape(x) + '</li>').join('') + '</ul></div></div>';
}

function experienceCard(item) {
  const total = item.price;
  const funding = poolStatus(total);
  const cat = categoryOf(item.category);
  return '<article class="experience-card ' + 'pool-' + funding.type + '" data-id="' + item.id + '">'
    + '<div class="experience-image"><img src="' + item.image + '" alt="' + escape(item.provider + ' photography') + '" loading="lazy"' + (item.imagePosition ? ' style="object-position:' + escape(item.imagePosition) + '"' : '') + '>'
    + '<span class="category-tag">' + icon(cat.icon) + escape(cat.tagLabel) + '</span>'
    + saveButton([item]) + '<span class="funding-tag ' + funding.type + '">' + escape(funding.label) + '</span>' + '</div>'
    + '<div class="experience-content"><div class="experience-title-row"><div><p class="provider-name">' + escape(item.provider) + '</p><h3>' + escape(item.name) + '</h3></div>'
    + '<div class="experience-price">' + money(total) + '<small>' + escape(C.forName) + '</small></div></div>'
    + '<p class="area">' + icon('pin') + escape(item.area) + '</p>'
    + '<div class="experience-meta"><span>' + icon('clock') + hours(item.duration) + '</span><span>' + icon('gift') + escape(item.voucherShort) + '</span></div>'
    + '<p class="experience-description">' + escape(item.description) + '</p>'
    + prosCons(item)
    + (item.keepingFee ? '<p class="fee-note">' + escape(fill(C.feeNote, { base: money(item.basePrice), fee: money(item.keepingFee) })) + '</p>' : '')
    + '<div class="card-footer"><a class="button secondary" href="' + escape(item.giftUrl) + '" target="_blank" rel="noopener noreferrer" aria-label="' + escape('Gift voucher for ' + item.provider + ' ' + item.name + ', opens in a new tab') + '">Gift voucher ' + icon('gift') + '</a><button type="button" class="text-button" data-details="' + item.id + '">Details & gift notes</button></div>'
    + (item.selectionNote ? '<p class="gift-selection">' + escape(item.selectionNote) + '</p>' : '') + '</div></article>';
}

function render() {
  updateControls();
  if (modalView?.type === 'pick') {
    const statusElement = document.querySelector('.dialog-pool-status');
    if (statusElement) {
      const total = modalView.ids.reduce((sum,id) => sum + byId.get(id).price,0);
      const funding = poolStatus(total);
      statusElement.className = 'dialog-pool-status ' + funding.type;
      statusElement.textContent = funding.label + ' · Headcount estimate; arrange actual contributions privately before buying.';
    }
  }
  // Every idea is shown: every single gift plus the pairings.
  const discovery = getGiftDiscovery(experiences);
  renderMilestones(discovery);
  const mayShow = (total) => !state.unlockedOnly || (pool.loaded && toPence(total) <= pool.estimate.maxPence);
  const starters = discovery.primaryRecommendations.filter((candidate) => mayShow(candidate.total));
  const additional = discovery.additionalRecommendations.filter((candidate) => mayShow(candidate.total));
  const possible = additional.filter((candidate) => poolStatus(candidate.total).type === 'possible');
  const otherSuggestions = additional.filter((candidate) => poolStatus(candidate.total).type !== 'possible');
  currentRecommendations = [...starters, ...otherSuggestions, ...possible];

  const moreRecommendations = dom('more-recommendations');
  if (moreRecommendations) {
    moreRecommendations.innerHTML = otherSuggestions.length
      ? '<div class="more-grid-heading"><p class="eyebrow">TWO SEPARATE OUTINGS</p><h3>A little of both, if you fancy.</h3><p>' + escape(C.pairingMoreText) + '</p></div>'
        + otherSuggestions.map((candidate,index) => recommendationCard(candidate,index + starters.length)).join('')
      : '';
  }
  dom('possible-section').hidden = !possible.length;
  dom('possible-note').textContent = fill(C.possibleNote, { amount: money(pool.estimate.maxPence / 100) });
  dom('possible-recommendations').innerHTML = possible.map((candidate,index) => recommendationCard(candidate,index + starters.length + otherSuggestions.length)).join('');

  const sortItems = (items) => [...items].sort((a,b) => state.sort === 'duration'
    ? b.duration - a.duration || a.price - b.price
    : a.price - b.price || a.id.localeCompare(b.id));
  const primaryItems = sortItems(discovery.primaryItems.filter((item) => mayShow(item.price)));
  const moreItems = sortItems(discovery.additionalItems.filter((item) => mayShow(item.price)));
  // One gift list: the starter gifts are shown here, with a one-line subtitle, rather than as separate pick cards.
  const topPrice = primaryItems.length ? Math.max(...primaryItems.map((item) => item.price)) : 0;
  dom('catalogue-count').textContent = primaryItems.length
    ? fill(primaryItems.length === 1 ? C.catalogueCountOne : C.catalogueCountMany, { count: primaryItems.length, amount: money(topPrice) })
      + ' ' + (state.unlockedOnly ? C.catalogueCountFiltered : C.catalogueCountTail)
    : C.catalogueCountEmpty;
  dom('experience-grid').innerHTML = primaryItems.length
    ? primaryItems.map(experienceCard).join('')
    : '<div class="empty-state"><h3>The ideas are still here.</h3><p>No class fits the headcount estimate yet. You can browse prospective ideas as people join.</p><button type="button" class="button secondary" data-show-all>Show the gift ideas</button></div>';
  if (dom('more-experience-grid')) {
    dom('more-experience-grid').innerHTML = moreItems.length
      ? '<div class="more-grid-heading"><p class="eyebrow">OTHER SINGLE EXPERIENCES</p><h3>A few more afternoons to consider.</h3></div>' + moreItems.map(experienceCard).join('')
      : '';
  }
  const moreCount = moreItems.length + additional.length;
  if (dom('more-gifts')) dom('more-gifts').hidden = !moreCount;
  if (dom('more-gifts-count')) dom('more-gifts-count').textContent = moreCount + (moreCount === 1 ? ' optional idea' : ' optional ideas');
  if (dom('more-gifts-note')) dom('more-gifts-note').textContent = C.moreGiftsNote;
  // The details element keeps the visitor’s own open/closed choice during polls.
  renderVotes();
  renderLoved();
}

/* ---------- "What would they love?": a shared multiple-choice vote ---------- */
function renderVotes() {
  const total = votes.voters;
  EVENT.categories.map((c) => c.id).forEach((kind) => {
    const button = document.querySelector('[data-vote-kind="' + kind + '"]');
    if (!button) return;
    const count = votes.kindCounts[kind] || 0;
    const share = total ? count / total : 0;
    const name = categoryOf(kind).label;
    button.setAttribute('aria-pressed', String(votes.myKinds.has(kind)));
    button.disabled = !votes.canWrite || !votes.loaded;
    dom('vote-count-' + kind).textContent = votes.loaded ? String(count) : '–';
    dom('vote-bar-' + kind).style.transform = 'scaleX(' + share.toFixed(3) + ')';
    button.setAttribute('aria-label', name + ': ' + (votes.loaded ? count + (count === 1 ? ' pick' : ' picks') + (total ? ', ' + Math.round(share * 100) + '% of people' : '') : 'picks loading')
      + (votes.myKinds.has(kind) ? '. You picked this.' : ''));
  });
  let line;
  if (!votes.shared && votes.status === 'unavailable') line = 'The totals appear when you view this page signed in to Claude.';
  else if (!votes.loaded) line = votes.status === 'slow' ? 'Still connecting…' : votes.status === 'error' ? 'Unable to load the totals right now.' : 'Loading the totals…';
  else line = total === 0 ? 'No picks yet.' : total === 1 ? '1 person has picked.' : total + ' people have picked.';
  if (votes.loaded && votes.status === 'error') line += ' Showing the last update.';
  dom('vote-total').textContent = line;
  dom('vote-note').textContent = votes.canWrite ? C.voteHint : votes.reason;
}

/* ---------- Most loved, within the pool ---------- */
function lovedIdeas() {
  return [...votes.heartCounts.entries()]
    .filter(([key, count]) => count > 0 && isValidHeart(key))
    .map(([key, count]) => {
      const items = key.split('+').map((id) => byId.get(id)).sort(byCategory);
      const total = items.reduce((sum, x) => sum + x.price, 0);
      return { key, count, items, total, pence: toPence(total) };
    })
    .sort((a, b) => b.count - a.count || a.pence - b.pence || a.key.localeCompare(b.key));
}
function lovedName(idea) {
  return idea.items.length === 2 ? idea.items.map((x) => x.name).join(' + ') : idea.items[0].name;
}
function renderLoved() {
  const list = dom('loved-list');
  const note = dom('loved-note');
  if (!list || !note) return;
  if (!votes.loaded) {
    note.textContent = votes.status === 'unavailable' ? 'Everyone’s votes appear here when you view this page signed in to Claude.' : 'Loading everyone’s votes…';
    list.innerHTML = '';
    return;
  }
  const loved = lovedIdeas();
  if (!loved.length) {
    note.textContent = 'No votes yet. Tap Vote on any gift above.';
    list.innerHTML = '';
    return;
  }
  if (!pool.loaded) {
    note.textContent = 'Waiting for the pool estimate to see which voted gifts fit.';
    list.innerHTML = '';
    return;
  }
  const fitting = loved.filter((idea) => idea.pence <= pool.estimate.maxPence).slice(0, 5);
  if (!fitting.length) {
    const top = loved[0];
    const perPerson = pool.estimate.perPersonMaxPence || 1000;
    const more = Math.max(1, Math.ceil((top.pence - pool.estimate.maxPence) / perPerson));
    note.textContent = fill(C.lovedNoFit, { more: more + (more === 1 ? ' more person' : ' more people'), idea: lovedName(top), amount: money(top.total) });
    list.innerHTML = '';
    return;
  }
  note.textContent = 'The gifts with the most votes that fit the ' + money(pool.estimate.minPence / 100) + '–' + money(pool.estimate.maxPence / 100) + ' pool estimate, from ' + pool.estimate.count + (pool.estimate.count === 1 ? ' person' : ' people') + '.';
  list.innerHTML = fitting.map((idea, index) => {
    const each = idea.pence <= pool.estimate.minPence ? C.lovedFitsMin : C.lovedFitsMax;
    return '<li class="loved-item"><span class="loved-rank" aria-hidden="true">' + (index + 1) + '</span>'
      + '<div class="loved-main"><strong>' + escape(lovedName(idea)) + '</strong><span>' + escape(idea.items.map((x) => x.provider).join(' + ')) + ' · ' + escape(each) + '</span></div>'
      + '<span class="loved-hearts" aria-label="' + idea.count + (idea.count === 1 ? ' vote' : ' votes') + '">' + icon('heart') + idea.count + '</span>'
      + '<span class="loved-price">' + money(idea.total) + '</span>'
      + '<button type="button" class="button secondary" data-loved-open="' + escape(idea.key) + '" aria-label="' + escape('View ' + lovedName(idea)) + '">View</button></li>';
  }).join('');
}

function modalHeader(eyebrow, title) {
  return '<div class="dialog-header"><div><p class="eyebrow">' + escape(eyebrow) + '</p><h2 id="dialog-title">' + escape(title) + '</h2></div><button type="button" class="close-button" data-close aria-label="Close dialog">' + icon('close') + '</button></div>';
}
function showDialog(content) {
  dom('dialog-content').innerHTML = content;
  const dialog = dom('detail-dialog');
  dialog.setAttribute('aria-labelledby', 'dialog-title');
  if (!dialog.open) dialog.showModal();
  dialog.scrollTop = 0;
  document.body.classList.add('dialog-open');
}
function closeDialog() {
  dom('detail-dialog').close();
  document.body.classList.remove('dialog-open');
  modalView = null;
}

function detailItem(item) {
  const giftNote = item.voucherNote;
  return '<article class="detail-item"><img class="detail-photo" src="' + item.image + '" alt="' + escape(item.provider + ' photography') + '"><div class="detail-body">'
    + '<p class="provider-name">' + escape(item.provider) + '</p><h3>' + escape(item.name) + '</h3><p class="area">' + icon('pin') + escape(item.location) + '</p>'
    + '<dl class="detail-specs"><div><dt>' + escape(C.detailTotal) + '</dt><dd>' + money(item.price) + '</dd></div>'
    + '<div><dt>Time making</dt><dd>' + hours(item.duration) + '</dd></div>'
    + '<div><dt>' + escape(C.detailKeeps) + '</dt><dd>' + escape(item.keepsake) + '</dd></div>'
    + '<div><dt>Gift voucher</dt><dd>' + escape(item.voucherLabel) + '</dd></div></dl>'
    + '<p class="detail-extra"><strong>Collection:</strong> ' + escape(item.collection) + '</p>'
    + prosCons(item, 3)
    + '<div class="gift-note"><strong>' + icon('gift') + ' What to buy</strong>' + escape(giftNote) + '</div>'
    + '<a class="button primary" href="' + escape(item.giftUrl) + '" target="_blank" rel="noopener noreferrer">Get ' + escape(item.provider) + ' gift voucher</a>'
    + '<p class="detail-extra"><a href="' + escape(item.classUrl) + '" target="_blank" rel="noopener noreferrer">View the class and available dates</a></p>'
    + (item.notes || []).map((n) => '<p class="detail-extra"><strong>' + escape(n.label) + ':</strong> ' + escape(n.text) + '</p>').join('')
    + '<details><summary>Provider sources · checked ' + reviewedDate + '</summary><ul class="source-links">' + item.sources.map((s) => '<li><a href="' + escape(s.url) + '" target="_blank" rel="noopener noreferrer">' + escape(s.label) + '</a></li>').join('') + '</ul></details>'
    + '</div></article>';
}
function openPick(items, reason = '') {
  if (!items.length) return;
  const pairing = items.length === 2;
  const total = items.reduce((n,x) => n + x.price,0);
  const duration = items.reduce((n,x) => n + x.duration,0);
  modalView = {type:'pick',ids:items.map((x) => x.id)};
  const title = pairing ? 'Two lovely experiences.' : items[0].name;
  const note = pairing
    ? C.pairingIntro
    : reason || items[0].description;
  showDialog(modalHeader(pairing ? 'A LITTLE OF BOTH' : 'THE GIFT DETAILS', title)
    + '<p class="dialog-intro">' + escape(note) + '</p>'
    + '<div class="dialog-total"><span>' + hours(duration) + (pairing ? ' across two outings' : ' of making') + ' · ' + escape(C.forName) + '</span><strong>' + money(total) + ' total</strong></div>'
    + '<p class="dialog-pool-status ' + poolStatus(total).type + '">' + escape(poolStatus(total).label) + ' · Headcount estimate; arrange actual contributions privately before buying.</p>'
    + '<div class="dialog-grid ' + (pairing ? 'pairing' : '') + '">' + items.map(detailItem).join('') + '</div>');
}

function renderSaved() {
  modalView = {type:'saved'};
  const content = saved.length ? '<div class="saved-list">' + saved.map((s,index) => {
    const items = s.ids.map((id) => byId.get(id));
    const total = items.reduce((sum,x) => sum + x.price,0);
    return '<article class="saved-item"><div><h3>' + (items.length === 2 ? escape(EVENT.pairing.savedTitle) : escape(items[0].name)) + '</h3><p>' + items.map((x) => escape(x.provider)).join(' + ') + '</p><p>' + escape(C.savedFor) + (items.length === 2 ? ' · two separate outings' : '') + '</p><div class="saved-actions"><button type="button" class="button secondary" data-saved-open="' + index + '">View gift details</button><button type="button" class="text-button" data-saved-remove="' + index + '">Remove</button></div></div><div class="saved-price">' + money(total) + '</div></article>';
  }).join('') + '</div>'
    : '<div class="saved-list"><div class="empty-state">' + icon('heart') + '<h3>A little room for your favourites.</h3><p>Tap Vote on an experience or pairing to keep it here and add it to everyone’s totals.</p><button type="button" class="button primary" data-close>Explore the collection</button></div></div>';
  showDialog(modalHeader('YOUR VOTES','The lovely possibilities.')
    + '<p class="dialog-intro">' + (votesApi?.isShared() ? 'Your votes count towards the totals everyone sees. ' : 'Saved on this browser. ') + escape(C.savedIntroTail) + '</p>' + content);
}
async function showSources() {
  modalView = {type:'sources'};
  const providers = [...new Set(experiences.map((x) => x.providerId))].map((id) => experiences.find((x) => x.providerId === id));
  let credits = [];
  try {
    const response = await fetch('assets/photo-credits.json');
    if (response.ok) credits = await response.json();
  } catch { /* Source links below remain available. */ }
  showDialog(modalHeader('THE DETAILS BEHIND THE EDIT','Sources & photography.')
    + '<div class="source-section"><p>' + escape(C.sourcesIntro) + '</p>'
    + '<h3>The experience providers</h3><ul>' + providers.map((p) => '<li><strong>' + escape(p.provider) + '</strong> · <a href="' + escape(p.classUrl) + '" target="_blank" rel="noopener noreferrer">Class details</a> · <a href="' + escape(p.giftUrl) + '" target="_blank" rel="noopener noreferrer">Gift vouchers</a></li>').join('') + '</ul>'
    + '<h3>How we compare prices</h3><p>' + escape(C.priceMethod) + '</p>'
    + '<h3>The shared pool estimate</h3><p>' + escape(C.poolMethod) + '</p>'
    + '<h3>Photography</h3><p>Images show the named providers’ actual work, venues or classes. They are credited to their respective owners.</p><ul>' + credits.filter((c) => !c.hidden).map((c) => '<li><a href="' + escape(c.page) + '" target="_blank" rel="noopener noreferrer">' + escape(c.caption) + '</a> · ' + escape(c.credit) + '</li>').join('') + '</ul>'
    + '<h3>A note on booking</h3><p>' + escape(C.bookingNote) + '</p></div>');
}

dom('unlocked-only').addEventListener('change', (event) => { state.unlockedOnly = event.target.checked; render(); });
dom('sort-select').addEventListener('change', (event) => { state.sort = event.target.value; render(); });
dom('open-saved').addEventListener('click', renderSaved);
dom('open-sources').addEventListener('click', showSources);
dom('detail-dialog').addEventListener('close', () => { document.body.classList.remove('dialog-open'); modalView = null; });
dom('detail-dialog').addEventListener('click', (event) => {
  if (event.target !== event.currentTarget) return;
  const bounds = event.currentTarget.getBoundingClientRect();
  if (event.clientX < bounds.left || event.clientX > bounds.right || event.clientY < bounds.top || event.clientY > bounds.bottom) closeDialog();
});
document.addEventListener('click', (event) => {
  const button = event.target.closest('button');
  if (!button) return;
  if (button.hasAttribute('data-vote-kind')) { if (votesApi) votesApi.toggleKind(button.dataset.voteKind); }
  else if (button.hasAttribute('data-loved-open')) {
    const key = button.dataset.lovedOpen;
    if (isValidHeart(key)) openPick(key.split('+').map((id) => byId.get(id)).sort(byCategory));
  }
  else if (button.hasAttribute('data-save')) toggleSaved(button.dataset.save.split('|').filter((id) => byId.has(id)));
  else if (button.hasAttribute('data-details')) openPick([byId.get(button.dataset.details)]);
  else if (button.hasAttribute('data-pick')) {
    const candidate = currentRecommendations[Number(button.dataset.pick)];
    if (candidate) openPick(candidate.items,candidate.reason);
  } else if (button.hasAttribute('data-close')) closeDialog();
  else if (button.hasAttribute('data-show-all')) { state.unlockedOnly=false; dom('unlocked-only').checked=false; render(); }
  else if (button.hasAttribute('data-saved-open')) {
    const entry = saved[Number(button.dataset.savedOpen)];
    if (entry) openPick(entry.ids.map((id) => byId.get(id)));
  } else if (button.hasAttribute('data-saved-remove')) {
    const entry = saved[Number(button.dataset.savedRemove)];
    if (entry) toggleSaved(entry.ids);
  }
});

render();
const allDone = () => checkAllDone({ ready: pool.loaded && votes.loaded, signed: Boolean(pool.signed), voted: votes.myKinds.size > 0, hearted: localHearts().length > 0 });
initPool({ onChange: (next) => { pool = next; render(); allDone(); }, notify });
votesApi = initVotes({
  isValidHeart,
  getLocalHearts: localHearts,
  setLocalHearts,
  onChange: (next) => {
    const firstLoad = next.loaded && !votes.loaded;
    votes = next;
    // Heart count spans only exist once votes have loaded, so that change needs a full render.
    if (firstLoad || !votesApi) { render(); allDone(); return; }
    refreshHearts();
    updateControls();
    renderVotes();
    renderLoved();
    allDone();
  },
  notify,
});

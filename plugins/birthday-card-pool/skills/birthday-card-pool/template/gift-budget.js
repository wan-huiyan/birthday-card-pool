import { EVENT } from './event.js';

// Editorial gift matching. Prices come from the catalogue (gifts.js) and include any stated keeping fee.
// A pairing (only when EVENT.pairing is set) is one gift from each of the two pairing categories.
// This module neither changes catalogue objects nor reads browser state.

// This is a limit on suggested gifts, never on the shared contribution pool.
export const GIFT_LIMIT_PENCE = EVENT.budget.giftLimitPence;
export const SIMPLE_GIFT_PENCE = EVENT.budget.simpleGiftPence;
export const toPence = (amount) => Math.round(Number(amount) * 100);
const round = (amount) => Math.round(amount * 100) / 100;
const categoryIds = new Set(EVENT.categories.map((c) => c.id));

function single(item) {
  return {
    id: item.id,
    kind: 'single',
    items: [item],
    total: toPence(item.price) / 100,
    duration: Number(item.duration) || 0,
    label: item.pickLabel || 'A thoughtful experience',
    reason: item.pickReason || item.description || '',
  };
}

function pairing(first, second) {
  const rules = EVENT.pairing.rules || [];
  const rule = rules.find((r) => (!r.first || r.first === first.id) && (!r.second || r.second === second.id)) || EVENT.pairing.default;
  return {
    id: `${first.id}+${second.id}`,
    kind: 'pairing',
    items: [first, second],
    total: round(first.price + second.price),
    duration: round((Number(first.duration) || 0) + (Number(second.duration) || 0)),
    label: rule.label,
    reason: rule.reason,
  };
}

/**
 * Keep the first view small and affordable, independently of pool funding.
 * Funding is a separate status: an empty pool can still show prospective gifts.
 * The starter list is every single gift up to the "simple gift" amount (or the cheapest one, if none fit).
 */
export function getGiftDiscovery(experiences) {
  // Non-finite or missing prices never create an apparently free recommendation.
  const catalogue = (Array.isArray(experiences) ? experiences : []).filter((item) => (
    item && typeof item.id === 'string'
    && Number.isFinite(item.price) && item.price >= 0
    && categoryIds.has(item.category)
  ));
  const byTotal = (a, b) => toPence(a.total) - toPence(b.total) || a.id.localeCompare(b.id);
  const singles = catalogue
    .map(single)
    .filter((candidate) => toPence(candidate.total) < GIFT_LIMIT_PENCE)
    .sort(byTotal);
  const [firstCat, secondCat] = EVENT.pairing ? EVENT.pairing.categories : [];
  const pairings = EVENT.pairing
    ? catalogue.filter((x) => x.category === firstCat)
      .flatMap((a) => catalogue.filter((x) => x.category === secondCat).map((b) => pairing(a, b)))
      .filter((candidate) => toPence(candidate.total) < GIFT_LIMIT_PENCE)
      .sort(byTotal)
    : [];
  const minimumPence = singles.length ? toPence(singles[0].total) : null;
  const starterLimitPence = minimumPence === null
    ? SIMPLE_GIFT_PENCE : Math.max(SIMPLE_GIFT_PENCE, minimumPence);
  const primaryRecommendations = singles.filter((candidate) => toPence(candidate.total) <= starterLimitPence);
  const primaryIds = new Set(primaryRecommendations.map((candidate) => candidate.id));
  const additionalRecommendations = pairings.filter((candidate) => !primaryIds.has(candidate.id));

  const primaryItemIds = new Set(primaryRecommendations.flatMap((candidate) => candidate.items.map((item) => item.id)));
  const primaryItems = singles.filter((candidate) => primaryItemIds.has(candidate.id)).map((candidate) => candidate.items[0]);
  const additionalItems = singles.filter((candidate) => !primaryItemIds.has(candidate.id)).map((candidate) => candidate.items[0]);
  const goalPence = minimumPence === null ? SIMPLE_GIFT_PENCE : Math.max(SIMPLE_GIFT_PENCE, minimumPence);
  const seenMilestones = new Set();
  const milestones = primaryRecommendations.filter((candidate) => {
    const pence = toPence(candidate.total);
    if (pence > goalPence || seenMilestones.has(pence)) return false;
    seenMilestones.add(pence);
    return true;
  });

  return {
    primaryRecommendations,
    additionalRecommendations,
    primaryItems,
    additionalItems,
    candidates: [...singles, ...pairings],
    minimumPence,
    goalPence,
    milestones,
  };
}

# Questions for the organiser

Ask the **required** questions first. Then send the optional ones in one message with their defaults, so the
organiser can answer "defaults are fine" and move on. Write every answer into `<EVENT>/brief.md` (layout at the
end of this file).

"Config" means a key in `config.json` (see `config/schema.md`). "Not on the page" means the page has no setting
for it: the answer shapes your research, the share message or the organiser's own plan.

## Required (about 8): do not build without these

| # | Question | Why it matters | Where it goes |
|---|---|---|---|
| R1 | What name should the page use, and which pronouns? | It appears in the title, the card and dozens of text lines; every sentence about them uses the pronouns | `person.name`, `person.pronouns.*` |
| R2 | Roughly how much each, and in which currency? | The page multiplies the number of people who chip in by this range | `budget.perPersonMin`, `budget.perPersonMax`, `currencySymbol`, `locale` |
| R3 | Who collects the money, how (bank transfer, a payment app, cash), and by what date? Who pays the provider up front? | The page never takes payment. People need to know where and when to pay | Not on the page. Share message. Optionally reword `chipInNote` |
| R4 | If more is collected than the gift costs, what happens to the rest (refunded equally, or put toward the card or a cake)? If less, who covers the gap, or do you pick a cheaper gift? And if a gift has a fee paid on the day, does the pool cover it or the recipient? | Avoids awkward money conversations afterwards. The page's totals include any on-the-day fee, but the voucher does not cover it | Not on the page. Share message |
| R5 | Who is invited to sign? Does every one of them have a claude.ai account, and do you have an email for each one to send the invitation to? | Signing needs a claude.ai account and an emailed invitation from the Share menu. People without an account cannot sign. If someone cannot, decide a fallback now (they send their message in a chat and the organiser signs on their behalf, naming them) | Not on the page. Share list in `brief.md` |
| R6 | When is the birthday, when will the gift be handed over, and when is the deadline to sign? Is it a surprise? | Sets the voucher-buying date. For a surprise, the person must not be invited or see the link | Not on the page. Share message; who you share with |
| R7 | Which 1 to 4 gift categories should people vote on, and in which city or area? | Each category becomes a vote button and needs at least one researched gift; the research only looks in that area | `categories[]`, `city`; research brief |
| R8 | Which photo should the cover be made from, and has everyone in it (and in the portrait) agreed to appear in clay form on a page shared with the invite list? | It is their likeness, shared beyond the original photo | `images.cover`, `images.hero`; record "consent: yes, <date>" in `brief.md` |

## Optional, with defaults

### The person

| Question | Why it matters | Default if no view | Where it goes |
|---|---|---|---|
| How would they like to be described? "Birthday girl", "birthday boy", "birthday star"? | A label under the portrait and in some text | "birthday star" | `person.noun` |
| Should the clay sticker letters spell a different word from the first name (a nickname)? | The hero title turns one word into clay letters | The first word of the name | `person.stickerWord` |
| What do they love doing? Hobbies, places, things they keep mentioning | Picks the gift categories and the clay art | Ask one colleague who knows them well | Research brief; `categories`; `hero.lines` |
| Anything to avoid? Allergies, dislikes, things they already own, religious or dietary needs | Rules out whole categories (scents for a scent allergy, food for dietary needs) | Avoid food, alcohol and strong scents unless the organiser is sure | Research brief only. **Never on the page** |
| Any mobility, access or health needs? Stairs, standing for long, hand strength, hearing, sight, pregnancy | A class on a fourth floor with no lift, or a 3-hour standing session, is a bad gift | Prefer step-free venues and sessions under 3 hours | Research brief only. **Never on the page** (see below) |
| Where do they live and work, roughly? | Travel time decides whether a venue is a treat or a chore | Near their workplace | Each gift's `area`; research brief |

**Health, pregnancy and allergy details never go on the page**, not even as a con. The page is read by everyone
invited. If it is not a surprise, the birthday person reads it too. Use these details only to rule gifts out. For every gift
that stays, write the venue's generic access facts as plain facts about the venue ("4th floor, no lift", "about
3 hours standing", "uses essential oils"), never as a reason tied to this person.

### The money

| Question | Why it matters | Default if no view | Where it goes |
|---|---|---|---|
| How many people do you expect to **actually chip in**? | The estimate uses people who tick "chip in", usually fewer than are invited. Budgets built on the invited count overstate the pool | About half of those invited | Research brief; sets `simpleGift` and `giftLimit` |
| What is a "lovely gift" amount, and the most you would spend? | `simpleGift` decides the starter list; `giftLimit` hides anything at or above it, singles and pairings alike | `simpleGift` = expected chip-ins × the low end. `giftLimit` = expected chip-ins × the high end, plus a little (so a gift at exactly that amount still shows) | `budget.simpleGift`, `budget.giftLimit` |
| Is there a minimum, if very few people chip in? | Decides whether to research one cheaper fallback gift | Make sure at least one gift costs no more than 4 × `perPersonMin` | Research brief. The cheapest gift sets `{from}` in the page text |
| Should the page show the estimated total? | People sometimes prefer not to see a sum | It is shown | **No setting.** The page always shows the estimate and a progress bar. Tell the organiser this; changing it means editing the template |

### The gift

| Question | Why it matters | Default if no view | Where it goes |
|---|---|---|---|
| An experience (a class, a visit) or an object? | The page is built around voucher-based experiences: the person books a date that suits them | An experience with a gift voucher | Research brief. An object can be listed, but write its delivery in `collection` and `voucherNote` |
| Pair two categories into one gift? | Pairings ("one coffee class + one plant workshop") show as extra ideas when the total stays under the limit | Pair the first two categories if there are two or more | `pairing` (leave it out for none) |
| Digital voucher, printed voucher, or delivery? | Changes the price (postage) and how the organiser hands it over | Digital voucher, printed at home for a card | Each gift's `voucherNote`; `copy.priceNote` if most gifts differ |
| Do they need to choose their own date, and how far ahead? | Vouchers that fix the date, or expire in 3 months, are poor gifts | They choose the date, voucher valid 12 months or more | Research brief; each gift's `voucherLabel` |

### Access to the page

| Question | Why it matters | Default if no view | Where it goes |
|---|---|---|---|
| Who should get **edit** access? | Viewers cannot sign or vote at all; everyone who takes part needs Contributor or Editor access. But an editor can change the whole page, including prices, names and voucher links, not just sign it | Editors: only people the organiser would trust with the voucher links. The organiser re-checks the voucher link and price on the provider's own site before paying | Share list in `brief.md` |

### The card and the look

| Question | Why it matters | Default if no view | Where it goes |
|---|---|---|---|
| A photo of the birthday person for the portrait? Have they (or, for a surprise, the organiser on their behalf) agreed? | The hero portrait is a clay version of them | A clay character with no likeness (party hat, cake) | `images.hero` |
| What tone? Warm and quiet, playful, funny? Any in-jokes to avoid? | Sets the hero lines | Warm and gently playful, no in-jokes | `hero.lines` |
| A short name for the page? (shown in the header, e.g. "Leaf & Latte") and a colour | Header, footer, page title and browser colour | Two words from the categories joined with "&"; the default green | `brand.name`, `brand.mark`, `themeColor` |

## The share message (required)

Send this with the link, filled in. Do not drop the first two sentences of the second paragraph: the page does
not say them, and people need to know before they sign.

> Hi all, it's {name}'s birthday on {date}. Please sign the card here by {deadline}: {link}
> (you'll need to be signed in to claude.ai with this email address).
>
> Ticking "count me in" is only a rough headcount, not a promise to pay. Your name, your note and whether you
> are chipping in are visible to everyone with the link. Once we've chosen the gift, {collector} will collect
> about {perMin}–{perMax} each by {method} by {payDeadline}. If we collect more than the gift costs, the rest
> will be {surplus plan}. {Any on-the-day fee: "The pool also covers the £X paid on the day."}
> {For a surprise: "It's a surprise, so please don't forward the link or mention it to {name}."}

## `brief.md` layout

```markdown
# <Name>'s birthday page (<slug>)

## Required answers
- Name / pronouns:
- Per person, currency:
- Money: collector, method, pay deadline, who fronts the cost:
- Surplus / shortfall plan; who pays any on-the-day fee:
- Invite list (name, email, has claude.ai account? Contributor or Editor? (never Viewer)):
- Birthday, hand-over date, signing deadline, surprise?:
- Categories and city or area:
- Cover photo source; consent (who, date):

## Optional answers (or "default")
- ...

## Private research notes (never copied into config.json)
- Things to avoid, access or health needs, candid opinions:

## Share message (final wording)
```

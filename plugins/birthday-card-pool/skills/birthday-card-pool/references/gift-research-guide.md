# Researching gift ideas

The research happens in the organiser's own session, online. This guide tells that agent what to find, what to
check, and how to write it into `catalogue` in `config.json`. The result is only as good as its sources: every
fact on the page must be traceable to a provider page checked on a known date.

## 1. Set the targets first

Work out three numbers from the brief before searching:

- **Expected chip-ins** = the number of people the organiser expects to actually tick "chip in" (not the
  number invited; typically about half)
- **Low pool** = expected chip-ins × `perPersonMin`
- **High pool** = expected chip-ins × `perPersonMax`
- **Limit** = `budget.giftLimit`. A gift is shown only if its total is **strictly below** the limit, so set the
  limit a little above the high pool (e.g. high pool £120, limit £125)

Then aim for:

| Group | How many | Price |
|---|---|---|
| Starter gifts | 3 | At or below `budget.simpleGift` (by default `simpleGift` is the low pool). These are shown first, as the starter list |
| More ideas | 4 to 7 | Spread between `simpleGift` and the limit |
| Per category | at least 1, ideally 2 to 4 | The build refuses a category with no gift |

Section names on the page: the starter list sits under "Find {their} favourite afternoon". Everything else is
in the collapsed **"Explore a few more ideas"** section. Inside it, a part headed **"A few more possibilities"**
appears only for ideas (single gifts or pairings) whose total is above the low pool estimate but no more than the
high one, using the people who have actually ticked "chip in". If you want it to appear, include at least one such idea. With a `pairing`, a
pairing's total is the cheapest gift in category A plus the cheapest in category B, so check that sum too: if it
is above the high pool, no pairing will ever look possible.

## 2. What to verify for every gift

Open the provider's own pages. Write down the URL and the date for each fact.

| Check | What to record | Config field |
|---|---|---|
| Live total price, for one person, including tax (VAT, sales tax or GST) and booking fees | The price you would pay at checkout today, not the headline | `price` |
| Anything paid on the day (materials, firing, finishing) | Split it out, and tell the organiser: the voucher does not cover it, so someone must pay it on the day | `basePrice` + `keepingFee` (their sum must equal `price`) |
| Per person or per booking? | A "£90" class for two is £90, not £45, if you only need one place | `price`, and say so in `voucherNote` |
| A gift voucher exists for this exact experience | The voucher page URL and which option to choose | `giftUrl`, `voucherNote` |
| Voucher validity, expiry and whether it can be transferred or extended | "Valid 12 months from purchase", "non-transferable" | `voucherLabel`, `voucherShort`, cons |
| The person can choose their own date | And how far ahead classes are usually bookable | pros or cons |
| Location and travel | Full address, nearest public transport stop, step-free access | `area`, `location`, pros or cons |
| Duration | In hours | `duration` |
| Age, health or access limits | The venue's own facts: minimum age, standing time, stairs, materials used. **Never** write the birthday person's own health, pregnancy or allergy details anywhere in the config: use them only to rule a gift out (they belong in `brief.md`) | cons, or a `notes[]` line, worded as facts about the venue ("4th floor, no lift"), never as a reason tied to this person |
| What is included and what comes later | E.g. a clay piece is fired and glazed, then collected weeks later; a candle goes home the same day | `keepsake`, `collection` |
| Refund and cancellation policy | Including what happens if the person cannot attend | cons, or a `notes[]` line |
| A stable class page | The general class page, not a dated session page (those expire) | `classUrl`, `sources[]` |

Outside the UK, use the local tax-inclusive checkout price and local transport, and set `currencySymbol` and
`locale` to match.

Write anything you could not confirm as unknown, for example `"collection": "Not stated on the provider's site (checked 3 March 2027)."`.
**Never guess a price, a validity period or an address.**

## 3. Red flags

Leave a gift out, or record the problem as a con, when you see:

- **The price is behind a login or only appears at checkout** and you cannot see the final figure.
- **"From £X" with no real total.** Find the actual tier you would buy, or skip it.
- **An expired or seasonal offer**, a countdown timer, or "last few places" pressure.
- **A reseller or experience marketplace** charging more than the provider, or adding its own booking fee. Link to
  the provider directly where you can.
- **Reviews that look bought**: many five-star reviews on the same few days, no detail, or reviews only on the
  seller's own site. Do not quote ratings you cannot trace.
- **The voucher is for a different experience** than the one described, or only covers part of it.
- **Domain or business doubts**: no address, no company details, a site that does not match the brand.

## 4. Photos

Each gift needs one photo (`image`), shown on its card.

- **Crediting a provider is not the same as having permission.** A press or gallery image on the provider's site
  is theirs. Use it only if their site says it may be reused, or the organiser has asked and they said yes.
- Otherwise use a licensed stock photo (for example a free-licence stock library) and record its licence.
- For every photo, add an entry to `catalogue.photos[]`: `file`, `provider`, `credit` (photographer or source),
  `caption`, `page` (where you found it) and `image` (the original image URL).
- Save the file in `events/<slug>/assets/`. Landscape or square around 1200-1600 px wide is plenty.
- If the subject sits off-centre, set `imagePosition` (CSS `object-position`, e.g. `"50% 40%"`).

## 5. Writing pros and cons fairly

- Write **3 pros and 3 cons** per gift. The card shows the first 2 of each, the details show all 3, so put the most
  useful ones first.
- Pros and cons are facts the reader can check, not adjectives: "Materials, glazing and firing included", not
  "Amazing value!".
- Every gift gets real cons, including the one you would pick. Common ones: a return trip to collect, a short
  voucher validity, a long journey, weekend-only sessions, no wheel, a small group minimum.
- Do not compare providers ("better than X"). Describe each on its own terms.
- `description` is one plain sentence about what the person will do.
- **Every field you write is public**, even the ones the page does not display: they are written into
  `gifts.js`, which anyone with the link can read. The only exception is each gift's `private` object, which the
  build never ships. Put your research notes (why the gift made the list, candid opinions) there, or in
  `brief.md`.

## 6. Turn it into the catalogue

Write each gift as one entry in `catalogue.experiences[]`, following `config/schema.md` and the example config.
Then:

1. Set `catalogue.reviewedDate` to the day you checked the pages (e.g. `"3 March 2027"`).
2. Add `sources[]` to each gift: at least the voucher page and the class page, each as `{label, url}`.
3. Optionally set `pickLabel` and `pickReason` on the starter gifts, and `milestoneLabel` (a short name shown
   under the pool progress bar).
4. Run the build. It checks every required field and names the exact key that is wrong:
   `python3 <KIT>/scripts/build.py <EVENT>/config.json <EVENT>/out`, with `<KIT>` (the skill folder) and
   `<EVENT>` written out as absolute paths.
5. Hand the organiser a short table with the columns **gift, total price, voucher validity, main con, date
   checked**. Let them remove anything before publishing.

## 7. Before publishing, and again before buying

Prices change. Recheck the price and voucher page of the chosen gift on the day the organiser buys it. If
anything changed, update the config, rebuild and republish so the page stays true.

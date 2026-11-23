# Birthday page config: every key

One JSON file per birthday. `python3 <KIT>/scripts/build.py <config.json> <out_dir>` (absolute paths) checks
it, then builds the page. Errors name the exact key, e.g. `config.catalogue.experiences[3].giftUrl: required
(string)`, and one run lists every error it can find. Unknown keys at the top level, in `copy` and in each
experience are errors, so typos fail loudly.

The worked example is `config/example-alex.json`: an invented person ("Alex", they/them) and invented providers,
all marked "EXAMPLE – replace", with placeholder pictures in `config/example-assets/`. It builds as it is.

**Everything in the config is public except what is marked private below.** The build writes it into files
(`index.html`, `event.js`, `gifts.js`, `assets/photo-credits.json`) that anyone with the page link can read with
view-source, even text the page does not display. Only each gift's `private` object (and the older
`recommendationReason` key) and photo credits marked `hidden` are left out of the build. Keep everything else
(including the organiser's brief, health or allergy details and candid opinions) out of the config, in `brief.md`.

## Glossary

| Term | Meaning |
|---|---|
| starter list | The gifts priced at or below `budget.simpleGift` (or the cheapest gift, if none is). They are the first list in "Find {their} favourite afternoon", and the pool's first milestone |
| "Explore a few more ideas" | The collapsed section under the starter list: the other single gifts and the pairings, all below `giftLimit` |
| "A few more possibilities" | A part of that collapsed section that appears only when some idea costs more than the low pool estimate but no more than the high one ("With around {perMax} each") |
| milestone | A marker under the pool progress bar: a gift total, with its `milestoneLabel` |
| pool, `inPool` | The pool is the signers who ticked "Count me in for the gift". `inPool: true` is how a signature records that tick. It is a headcount, not a payment |
| low / high pool estimate | Number of people in the pool × `perPersonMin` / × `perPersonMax` |
| finale flag | A browser-storage flag (`<storagePrefix>-finale-v1`) so the "All done" celebration plays only once per browser |
| clay art key | The name of one of the built-in clay drawings (cake, balloon, cup...) used for the hero stickers and floating objects |
| seam | The vertical line where the card cover splits into two doors (`images.cover.seamFraction`) |
| db rules | The `capabilities.db.rules` passed when publishing. `read: "view"` lets anyone who can open the page read a collection. `write: "owner"` means only the artifact's owner may write the collection as a whole. `write: "interact"` on `pool/{self}` and `votes/{self}` lets each signed-in person who may interact with the page (an editor, on the accounts tested) write only their own document, keyed by their claude.ai user id |

**Keep the identifiers when you rebuild a page that is already live.** If `storagePrefix`, the category
`id`s or any experience `id` changes, people's saved drafts, hearts, votes and the finale flag for that page
are orphaned.

## Text tokens

Any text value can use these tokens. The build fills them in.

| Token | Becomes | Example (Alex) |
|---|---|---|
| `{name}` | `person.name` | Alex |
| `{names}` | name + ’s | Alex’s |
| `{they}` `{them}` `{their}` `{theirs}` | `person.pronouns.*` | they / them / their / theirs |
| `{They}` `{Them}` `{Their}` | same, capitalised | They |
| `{s}` | `s` for she/he/it, empty for they. Use it for verb agreement: `{they} keep{s}` | (empty) |
| `{noun}` `{Noun}` | `person.noun` | birthday star |
| `{city}` | `city` | Riverton |
| `{brand}` | `brand.name` | Leaf & Latte |
| `{reviewed}` | `catalogue.reviewedDate` | 1 January 2027 |
| `{perMin}` `{perMax}` | per-person budget, formatted | £5 / £10 |
| `{simple}` `{limit}` | `budget.simpleGift` / `budget.giftLimit`, formatted | £60 / £125 |
| `{from}` | cheapest gift under the limit | £40 |
| `{cat0}` | first category label, lower case | coffee |
| `{categoriesOr}` | category labels, lower case, joined with "or" | coffee or plants |
| `{categoriesAnd}` | tag labels joined with "&" (first one capitalised) | Coffee & plants |
| `{pairA}` `{pairB}` / `{PairA}` `{PairB}` | the two pairing category labels, lower case / as written | coffee / Coffee |
| `{coverDescription}` | `images.cover.description`, with its own tokens filled | five placeholder clay characters in party hats |

**Run-time tokens.** These are filled in the browser, so they only work in the `copy` keys that the scripts
use (marked *JS* below): `{amount}` `{range}` `{count}` `{more}` `{idea}` `{base}` `{fee}`.
An unknown token stops the build.

Money that the build writes uses `currencySymbol` + the amount with comma thousands and up to 2 decimals
(`£5`, `£4.95`, `£1,200`). Money that the browser writes uses `toLocaleString(locale)`.

## Top level

| Key | Type | Req. | Meaning | Example |
|---|---|---|---|---|
| `person` | object | yes | Who the birthday is for (below) | |
| `brand` | object | yes | Site name in the header and footer (below) | |
| `locale` | string | no, `en-GB` | Page `lang` and browser number formatting | `en-GB` |
| `currencySymbol` | string | yes | Put in front of every amount | `£` |
| `themeColor` | `#rrggbb` | no, `#344c3c` | Browser theme colour and favicon background | `#344c3c` |
| `city` | string | yes | Used in default copy | `Riverton` |
| `storagePrefix` | slug | yes | Prefix for this browser's storage keys (`<prefix>-saved-v1`, `-card-draft-v2`, `-finale-v1`). Use a new one per birthday | `alex-bday-2027` |
| `shareUrl` | string | no | The page's own `https://claude.ai/artifact/...` link, for "Copy page link". It is unknown until the first publish: publish, paste the link here, rebuild, publish again to the same url | |
| `budget` | object | yes | (below) | |
| `images` | object | yes | (below) | |
| `hero` | object | no | (below) | |
| `categories` | list | yes | 1 to 4 gift categories (below) | |
| `pairing` | object | no | Leave it out for no pairings (below) | |
| `catalogue` | object | yes | The researched gifts (below) | |
| `copy` | object | no | Text overrides (below) | |

### `person`
| Key | Type | Req. | Example |
|---|---|---|---|
| `name` | string | yes | `Alex` |
| `pronouns.they` / `.them` / `.their` / `.theirs` | string | yes | `she` / `her` / `her` / `hers` |
| `noun` | string | yes | `birthday star` (or `birthday girl`, `birthday boy`) |
| `stickerWord` | string | no, first word of `name` | The word in the hero title that becomes clay sticker letters. Must be part of `name` |
| `verbS` | string | no | Override `{s}` (normally worked out from `pronouns.they`) |

### `brand`
| Key | Type | Req. | Meaning |
|---|---|---|---|
| `name` | string | yes | Header and footer name. ` & ` is drawn as an italic ampersand. `Leaf & Latte` |
| `mark` | string | no, `gift` | Header icon and favicon: `pot-plant`, `gift`, `cake` or `heart` |

### `budget` (whole currency units, not pence)
| Key | Type | Req. | Meaning | Example |
|---|---|---|---|---|
| `perPersonMin` / `perPersonMax` | number | yes | Rough contribution each. The page's estimate is (people who ticked "chip in") × these | `5` / `10` |
| `simpleGift` | number | yes | "Already a lovely gift" amount. Single gifts up to this (or the cheapest, if none) are the starter list | `60` |
| `giftLimit` | number | yes | Nothing at or above this total is suggested (singles and pairings). Set it a little **above** the high pool you expect, so a gift costing exactly the high pool still shows. Not a cap on the pool | `125` |

### `images`
| Key | Type | Req. | Meaning |
|---|---|---|---|
| `assetsDir` | string | yes | Folder holding every image named in the config, relative to the config file (or absolute). Use `assets` (the example uses `example-assets`) |
| `hero.file`, `.width`, `.height` | string, int, int | yes | The portrait in the hero (square, e.g. 1024×1024 PNG) |
| `hero.alt` | string | yes | Alt text for the portrait |
| `hero.shareAlt` | string | no, `hero.alt` | `og:image:alt` |
| `cover.file`, `.width`, `.height` | string, int, int | yes | The card cover that opens like doors, and the "see the cover up close" dialog (3:2, e.g. 1536×1024) |
| `cover.alt` | string | yes | Alt text in the dialog |
| `cover.description` | string | yes | Screen-reader text on the closed doors: "The card cover: *description*. Opens to the messages inside." |
| `cover.caption` | string | no | Line under the dialog title |
| `cover.seamFraction` | 0.1–0.9 | no, `0.5` (the build warns when it is not set) | Where the doors split, as a fraction of the photo's width. **Check by eye** that it falls in a gap and does not cut a face (example: `0.6`, the gap after column 3 of 5) |

### `hero`
| Key | Type | Default | Meaning |
|---|---|---|---|
| `lines` | list of strings | 3 generic lines | The hero paragraph, one line each |
| `caption` | list of strings | `["{categoriesAnd}", "{city}", "Gifts from {from}"]` | Small line under the buttons, joined with dots |
| `stickers` | list of clay art keys | `cake hat heart balloon star sparkle gift` | One sticker per letter of the sticker word. It cycles, so any name length works |
| `floaters` | list of 1–2 clay art keys | the first two categories' `art` | The two category pieces among the floating clay objects |
| `titleBefore` | string | `For ` | Text before the name in the hero title |

Clay art keys: `cake hat heart balloon bowl bottle star sparkle blobRose blobSage slice pot gift book cup plant`.

### `categories[]` (1 to 4)
| Key | Type | Req. | Meaning | Example |
|---|---|---|---|---|
| `id` | slug | yes | Used in votes and gift entries. Never change it on a live page | `coffee` |
| `label` | string | yes | Vote button text | `Coffee` |
| `tagLabel` | string | no, `label` | Tag on each gift photo | `Coffee & tea` |
| `icon` | string | no, `gift` | Line icon: `pot bottle gift book cup plant ticket star heart` | `pot` |
| `art` | string | no, `gift` | Clay art key for the hero floaters | `pot` |

Every category needs at least one gift. With 2 categories the vote hint says "Pick one or both"; with 3–4, "Pick one or more".

### `pairing` (optional)
A pairing is one gift from each of two categories, bought as two vouchers. Pairings appear under "Explore a
few more ideas", and people can heart them. Hearts on pairings are stored as the two ids, sorted, joined by `+`.

| Key | Type | Req. | Meaning |
|---|---|---|---|
| `categories` | [id, id] | yes | The two category ids. The first one is listed first everywhere |
| `headline` | list of strings | yes | Pairing card title lines (`["A good cup.", "A little green."]`) |
| `default.label` / `.reason` | string | yes | Card label and text for any pairing without a rule |
| `rules[]` | list | no | First match wins. `{ "first": "<id>", "second": "<id>", "label", "reason" }`; leave out `first` or `second` to match any |

### `catalogue`
| Key | Type | Req. | Meaning |
|---|---|---|---|
| `reviewedDate` | string | yes | When the provider pages were checked (footer and sources dialog) |
| `experiences[]` | list | yes | The gifts (below) |
| `photos[]` | list | no | Photo credits for the sources dialog: `{file, provider, credit, caption, page, image, hidden?}`. `hidden: true` keeps a credit in the config only (it is not written into the public `photo-credits.json`), and its file need not exist |
| `fallbackLinks[]` | list | no | `{label, url}` voucher links in the no-JavaScript message. Default: the first gift of each category |

#### `catalogue.experiences[]`

Every key here except `private` and `recommendationReason` is **public**: it is written into `gifts.js`.
| Key | Type | Req. | Meaning |
|---|---|---|---|
| `id` | slug | yes | Unique. Never change it on a live page (hearts are keyed on it) |
| `category` | category id | yes | |
| `provider` | string | yes | `Example Coffee School` |
| `providerId` | slug | no, from `provider` | Groups gifts by provider in the sources dialog |
| `name` | string | yes | `Barista taster` |
| `price` | number | yes | Total per person, including any fee paid on the day. The pool counts this full total, so decide who pays the on-the-day part (see `references/organiser-questions.md`) |
| `basePrice`, `keepingFee` | number | no | When `keepingFee` is above 0, the card shows "*base* for the class + *fee* for finishing, paid on the day" (`copy.feeNote`) |
| `duration` | number (hours) | yes | `2.5` shows as 2½ hours |
| `keepsake` | string | yes | What the person keeps |
| `description` | string | yes | One sentence |
| `pros`, `cons` | list of strings | yes | 2 show on the card, 3 in details |
| `area` | string | yes | Short location on the card |
| `location` | string | yes | Full address in details |
| `voucherLabel` | string | yes | Validity, in details (`Valid for 12 months`) |
| `voucherShort` | string | no, `voucherLabel` | Validity on the card (`12-month voucher`) |
| `voucherNote` | string | yes | "What to buy" instructions |
| `collection` | string | yes | Collection or take-home note |
| `giftUrl` | string | yes | Voucher page |
| `classUrl` | string | yes | Class page |
| `sources[]` | list | yes | `{label, url}` evidence links. Avoid dated class pages; they expire |
| `image` | string | yes | File name in `images.assetsDir` |
| `imagePosition` | string | no | CSS `object-position` for the card photo (`50% 46%`) |
| `selectionNote` | string | no | Small line under the card buttons (e.g. what the link preselects) |
| `notes[]` | list | no | `{label, text}` extra lines in details (`Vegan option`) |
| `pickLabel`, `pickReason` | string | no | Label and text when it is a starter suggestion. Default: "A thoughtful experience" and `description` |
| `milestoneLabel` | string | no, `pickLabel` | Short name under the pool progress bar |
| `private` | object | no | **Private research notes, never written into the page.** Any keys, e.g. `{"recommendationReason": "...", "organiserNote": "..."}`. Tokens are not checked here |
| `recommendationReason` | string | no | Older place for a research note. Treated like `private`: never written into the page |

## `copy`: text overrides

Each key has a default (in `scripts/build.py`, `DEFAULT_COPY`) built from the tokens above. Override a key
only when the default does not fit. *HTML* keys are filled into `index.html`; *JS* keys go to `event.js` and
may use run-time tokens.

| Key | Where | Default |
|---|---|---|
| `metaDescription` | HTML | A little birthday love for {name}. Sign {their} birthday card, chip in to a shared gift, and choose a {city} {categoriesOr} experience together. |
| `ogTitle`, `pageTitle` | HTML | For {name}, with love — {brand} |
| `ogDescription` | HTML | A birthday card, a shared gift pool, and a lovely experience made possible together. |
| `ctaSign` | HTML | Sign {their} card |
| `portraitNote` | HTML | The {noun} |
| `cardTitle` | HTML | Sign {names} card. |
| `coverSrText` | HTML | The card cover: {coverDescription}. Opens to the messages inside. |
| `messagePlaceholder` | HTML | Happy birthday, {name}! … |
| `dialogTitle` | HTML | Happy birthday, {name}. |
| `chipInNote` | HTML | Roughly {perMin}–{perMax} each, arranged privately before buying. Nothing is paid here. |
| `poolEstimateNote` | HTML | A rough guide based on {perMin}–{perMax} per person, not money pledged or collected. |
| `voteLegend` | HTML | Which kind would {they} love? (a quick lean; the real vote is the Vote button on each gift) |
| `priceNote` | HTML | Totals are for {name}, using a digital voucher. Travel and optional delivery are extra. (Shown under the starter list) |
| `catalogueTitle` | HTML | Find {their} favourite afternoon. |
| `catalogueCountInitial` | HTML | Thoughtful experiences from {from} (shown until the scripts run) |
| `catalogueCountOne`, `catalogueCountMany` | JS | The subtitle under the catalogue title. One thoughtful choice at {amount} or less, complete gifts in their own right. / {count} thoughtful choices at {amount} or less, complete gifts in their own right. ({amount} is the dearest starter gift) |
| `catalogueCountTail`, `catalogueCountFiltered` | JS | Added after it: There’s no need to aim higher. / Showing gifts within the headcount estimate. (when "Within the estimated pool" is ticked) |
| `catalogueCountEmpty` | JS | Thoughtful experiences for {name} (when no starter gift fits the filter) |
| `moreGiftsLimit` | HTML | All under {limit} |
| `possibleTitle` | HTML | With around {perMax} each |
| `goodToKnowText` | HTML | Every experience in this edit has a gift-voucher option. … |
| `goodToKnowSmall` | HTML | With pairings: "Pairings are two separate gifts, booked independently." Without: "Each gift is a voucher, booked on a date that suits." |
| `footerTagline` | HTML | A considered little collection of {city} experiences. |
| `checkedLine` | HTML | Provider information checked {reviewed}. |
| `signedToast`, `fontSample` | JS | You’ve signed {names} card / {name} |
| `voteHint` | JS | Pick one or both (or more). Tap again to undo. |
| `statusMin`, `statusMax` | JS | Possible at about {perMin} / {perMax} each |
| `milestoneMin`, `milestoneMax` | JS | About {perMin} / {perMax} each |
| `nextLabelSimple`, `nextLabelNone` | JS | A lovely gift for {name} / A {cat0} gift for {name} |
| `progressValueText` | JS | {range} estimated from {count} people at roughly {perMin}–{perMax} each. A {amount} gift idea is shown; … |
| `noGiftNote`, `simpleGiftNote` | JS | {simple} would make a lovely {cat0} gift. / {simple} would already make a lovely gift. |
| `completeGiftStarts` | JS | A complete gift for {name} starts at {amount}. |
| `possibleAtMin`, `possibleAtMax` | JS | It looks possible at about {perMin} / {perMax} each with everyone who has joined. |
| `poolMethod` | JS | The pool uses the number of people who have joined and a rough guide of {perMin}–{perMax} each. … |
| `forName` | JS | for {name} |
| `moreGiftsNote` | JS | These alternatives are all below {limit} in total for {name}. … |
| `possibleNote` | JS | These optional pairings look possible within the {amount} headcount estimate at roughly {perMax} each. … |
| `feeNote` | JS | {base} for the class + {fee} for finishing, paid on the day. |
| `lovedNoFit` | JS | The top-voted gifts don’t fit the pool yet. {more} chipping in would unlock {idea} ({amount}) at about {perMax} each. |
| `lovedFitsMin`, `lovedFitsMax` | JS | Fits at about {perMin} / {perMax} each |
| `detailTotal`, `detailKeeps` | JS | Total for {name} / What {they} keep{s} |
| `savedFor`, `savedIntroTail` | JS | For {name} / Each price is for {names} gift; a vote does not book a class. |
| `pairingMoreText` | JS | Each total includes one {pairA} voucher and one {pairB} voucher for {name}. |
| `pairingIntro` | JS | One {pairA} class and one {pairB} class for {name}. Buy the two vouchers below; {they} book{s} them separately, on dates that suit {them}. |
| `pairingSavedTitle`, `pairingMilestoneLabel` | JS | {PairA} & {pairB} pairing / {PairA} + {pairB} |
| `sourcesIntro` | JS | All prices and inclusions come from the providers’ own published pages, reviewed on {reviewed}. … |
| `priceMethod` | JS | Totals are for {name} and use a digital voucher. Optional postage, gift packaging and travel are excluded. |
| `bookingNote` | JS | Gift buttons open the provider’s own site in a new tab. |

Text that is the same for every birthday stays in the template and cannot be changed from the config:
section headings like "One lovely gift, together.", "Leading the vote, within the pool." and "Give the possibility.
Let them choose the day.", the card's style pickers, and the finale line "All done: card signed, vote in, gifts
voted." To change those, edit `template/index.html` or the script that writes them.

## What the build writes

- `out_dir/`: a copy of `template/`, plus the generated `event.js` (`EVENT`: person, budget in pence,
  categories, pairing, JS copy), `gifts.js` (`reviewedDate`, `experiences`), `assets/photo-credits.json`,
  `assets/favicon.svg` and the config's images in `assets/`.
- `index.html` and `card.css` with every `{{placeholder}}` filled. The build stops if one is left.
- A check that every `assets/...` path in the output exists.
- The Artifact publish details: `file_path` (`index.html`), the `files` map (every other file, **all assets
  included**) and the `capabilities` object with all four db rules (`pool`, `pool/{self}`, `votes`,
  `votes/{self}`) plus `user`. Publish each birthday as its own artifact, so it gets its own db.

---
name: birthday-card-pool
description: Build and publish a shared birthday page for a colleague or friend as a claude.ai Artifact - a card everyone signs (a clay-style cover that opens like doors), an optional gift pool people join while signing (nothing is paid on the page), a Vote button on every researched gift experience (the real vote), a "leading the vote, within the pool" list, and a quick just-for-fun lean between gift categories. Small motions (a hop on each vote, optional candle glow on the portrait). Use when someone asks to "make a birthday card / gift pool page for someone", "set up a group birthday card and collection", "roll out the birthday page for someone else", or "reuse the birthday page for another birthday girl / boy". Walks the organiser through the questions, the offline gift research, the cover art, one JSON config, a local test, publishing, sharing and exporting who chipped in.
---

# Birthday card + gift pool page

One JSON config per birthday. `scripts/build.py` turns it into a finished page, which you publish as its own
claude.ai Artifact (so each birthday gets its own shared database of signatures and votes).

**Paths.** In this file, `<KIT>` means the absolute path of the folder this SKILL.md is in, and `<EVENT>` means
the absolute path of the event folder (below). **Shell variables do not survive between your commands**, so do
not set `KIT=...` once and reuse it: write the real absolute paths into every command and every tool call.

| File (inside `<KIT>`) | Use it for |
|---|---|
| `references/organiser-questions.md` | What to ask the organiser, which questions are required, the share message |
| `references/gift-research-guide.md` | How to research gift ideas online and turn them into the catalogue |
| `references/cover-art.md` | The clay-style card cover, the door seam, and the hero portrait |
| `references/publishing.md` | Local testing, the exact Artifact calls, sharing, and exporting who chipped in |
| `config/schema.md` | Every config key, which ones are public, the text tokens, and a glossary |
| `config/example-alex.json` | A complete, invented example ("Alex", made-up providers) that builds as it is |

## You need

| Needed for | What | If you do not have it |
|---|---|---|
| Building | Python 3 (standard library only) | Stop: ask the organiser to install Python 3 |
| Publishing (steps 7-8) | The claude.ai **Artifact** tool, and the `artifact-capabilities` skill | Build and test locally, then hand the `out/` folder and the printed publish details to someone whose Claude has them. Without them the page cannot be published |
| Exporting who chipped in (step 11) | The `ArtifactData` tool (deferred: load it with ToolSearch, `select:ArtifactData`) | Read the names off the page instead (hover the clay gift icons) |
| Research (step 2) | Web search and page fetching | Ask the organiser for the gift links and prices, and mark each fact "from the organiser, not checked" in `brief.md` |
| Cover art (step 3) | An image generator | Ask the organiser for a screenshot of the team's video call (the cover) and a photo of the birthday person (the portrait). An image generator turns them into 3D clay characters. `images.cover` and `images.hero` are required. A clay drawing with no faces is only the fallback when people do not agree to appear |
| Testing (step 6) | A browser tool (Playwright or Claude in Chrome) | Ask the organiser to open the local test page and send screenshots at desktop and phone width |

## Before you start

- **Work in a new event folder** under your working directory, never inside `<KIT>`. Name it
  `events/<slug>/`, where the slug is `<firstname>-bday-<year>` in lower case (e.g. `alex-bday-2027`). It holds
  `config.json`, `brief.md`, `assets/` (images) and `out/` (build output). The Artifact tool only publishes files
  under the working directory or your scratchpad.
- **Nothing is paid on the page.** It counts who says they will chip in and shows a rough estimate. The money is
  collected outside the page by whoever the organiser names.
- **Everyone with the link sees everything on it**: every signer's name, message and whether they ticked "chip
  in", the votes, and every gift's text. Never put private notes or anyone's health details on the page.

## The workflow

Each step ends with a check. Do not move on until it passes.

1. **Interview the organiser.** Ask the **required** questions in `references/organiser-questions.md` first
   (about 8), then offer the defaults for the rest in one message. Write the answers into `<EVENT>/brief.md`
   using the layout in that file.
   *Check:* every required question is answered, including: who collects the money, how and by when; what
   happens to any surplus or shortfall, and who pays any on-the-day fee; whether every invitee has a claude.ai
   account and an email you can invite; and the cover photo's source and consent.

2. **Research gift ideas.** This happens in the organiser's own session, online, using
   `references/gift-research-guide.md`. Aim for 3 starter gifts at or below `budget.simpleGift` plus 4-7 more,
   with at least one gift in every category. Every fact has a source URL and the date it was checked.
   *Check:* each gift has a live total price, voucher validity, a voucher URL, a photo you may use with its
   credit, and 3 pros and 3 cons. Unknowns are written as unknown, never guessed. The organiser has seen a table
   with the columns gift, total price, voucher validity, main con, date checked, and removed what they don't want.

3. **Make the cover art and hero portrait.** Follow `references/cover-art.md`. The default, and the look the page is
   designed around: the organiser sends a screenshot of a team video call (a grid of faces), you crop out names and
   chat, and the organiser has an image generator redraw it in a **3D clay** style. Claude cannot make the images
   itself: give the organiser the prompts from `cover-art.md` to paste. Tested route: ChatGPT's image generator,
   given the screenshot of the surprise birthday call (so it knows what everyone looks like) and asked for 3D clay
   characters. Same for the portrait of the birthday person. Do not fall
   back to simple flat or hand-drawn shapes unless the people shown have not agreed to appear.
   *Check:* cover is 1536×1024 (or another 3:2 size), portrait is square, both in `<EVENT>/assets/`, the
   people shown have agreed, and you have chosen a `seamFraction` that falls in a gap between faces.

4. **Fill the config.** Copy `<KIT>/config/example-alex.json` to `<EVENT>/config.json`. Everything in it is
   invented: **replace every value**, and delete its `copy`, `pairing`, `catalogue` and `hero` blocks and write
   them fresh. Use `<KIT>/config/schema.md` for each key.
   *Check, all five:*
   - `shareUrl` is absent or `""` (the build only warns when it is empty; a leftover link silently points at another page)
   - `storagePrefix` is new (e.g. `alex-bday-2027`)
   - every category `id` and every gift `id` is new
   - `images.assetsDir` is `"assets"` (resolved relative to the config file, so `<EVENT>/assets/`; the example
     uses `"example-assets"` only so it builds inside the kit)
   - private research notes are only in each gift's `private` object (never shipped), not in public fields

5. **Build.** `python3 <KIT>/scripts/build.py <EVENT>/config.json <EVENT>/out`
   Errors name the exact key, and one run lists all of them. Fix and rerun.
   *Check:* it prints `Built ...`, the gift and category counts you expect, and the `files` and `capabilities`
   blocks. The only warning is the empty `shareUrl` one (a `seamFraction` warning means you skipped step 3's
   check). Once step 4 is done, nothing from the example survived: this prints nothing (unless a word is genuinely yours). On an unchanged example build it will print matches; that is expected
   `grep -rIliwE "alex|example|example-assets|leaf & latte|riverton" <EVENT>/out`
   and `ls <EVENT>/out/assets` lists only your own images, the fonts, `favicon.svg` and `photo-credits.json`.

6. **Test locally.** Follow "Test locally" in `references/publishing.md`: copy the build to `out-test/`, add
   `<KIT>/scripts/fake-claude.js` to the copy only, serve it with
   `python3 -I <KIT>/scripts/serve.py <port> <EVENT>/out-test`, and look at it at desktop and phone width.
   The fake runtime seeds 6 signers and a few votes made from your own ids; add `?empty=1` to see the page with
   no votes at all.
   *Check:* no console errors, no broken images (scroll to the bottom first: gift photos load lazily), the doors open and the seam misses every face, the category
   lean shows your categories, each gift's Vote button and the "Leading the vote" list work (also with `?empty=1`), and the view-only message shows
   with `?can=false`.

7. **Publish.** Load the `artifact-capabilities` skill first. Rebuild into `out/` (so the test copy is not what
   you publish), then call the Artifact tool with `file_path` = `<EVENT>/out/index.html` and `root` = `<EVENT>/out`
   (absolute paths), the full `files` map the build printed, the full `capabilities` object (all 4 db rules plus
   `user`), and an `icon` word. Exact call: `references/publishing.md`.
   *Check:* the printed `files` map has no `fake-claude.js`, and the publish result gives a
   `claude.ai/artifact/...` link.

8. **Add the link and publish again.** Put that link in `shareUrl`, rebuild, and publish to the **same** artifact
   (same `file_path` in the same session; otherwise pass `url` after a `read`). Leave out `icon`.
   *Check:* the result shows the same URL, and "Copy page link" on the live page copies it.

9. **Sign it first (optional but recommended).** The organiser opens the live page and signs, so the card is not
   empty when others arrive.
   *Check:* the organiser's note shows inside the card.

10. **Share.** The page starts private. Everyone who signs **or votes** needs a claude.ai account and an invitation by email
    from the claude.ai Share menu **with Contributor or Editor access. Viewers cannot sign, vote or chip in**: the
    Artifact runtime never lets a Viewer write to the page's database, so for them every button stays inert. A plain
    "anyone with the link" share gives view access only. Test with one invitee before sending to everyone. **Editors can change the whole page, not just sign it**, including prices,
    names and voucher links, so only give edit access to people you would trust with the voucher links, and the
    organiser re-checks the real voucher link and price on the provider's own site before paying. Send the
    **share message** from `references/organiser-questions.md` with the link: it says that ticking "chip in" is a
    headcount, not a promise; that names, notes and chip-in status are visible to everyone with the link; and how
    the money will be collected outside the page.
    Test with one real invitee before sending to everyone. If they cannot sign, the invitation needs editor
    access (see `references/publishing.md`).
    *Check:* one invited person (not the organiser) has signed successfully.

11. **After the party.** The organiser's own session exports who chipped in: hover the clay gift icons under "Chipping in" for names, or load the `ArtifactData` tool
    and run `list` on collection `pool` for the artifact URL, paging until there are no more, keeping entries with
    `inPool` true. Give the organiser the list; the money is collected outside the page.
    *Check:* the count matches the page's "N people are chipping in" line (the icons stop at "+N more").

## Things that break quietly

- **Leaving out a file when publishing** gives broken images. Always pass every entry of the printed `files` map.
- **Passing `capabilities` with only some rules** removes the others. Restate all four, or leave the field out.
- **Publishing the test copy** ships the fake runtime. Only `out/` is ever published.
- **Changing an `id` or `storagePrefix` on a live page** orphans saved hearts, votes and drafts.
- **Anything in a gift outside its `private` object is public.** `gifts.js` and `assets/photo-credits.json` can
  be read by anyone with the link.
- **The build folder holds a hidden `.birthday-kit-build` marker.** It is left out of the `files` map on purpose;
  if you ever publish a folder by hand, leave it out too.

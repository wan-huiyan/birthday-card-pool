# Testing, publishing, sharing and exporting

`<KIT>` is the absolute path of this skill's folder; `<EVENT>` is the absolute path of the event folder
(`events/<slug>/` in your working directory). Shell variables do not survive between your commands, so write
both paths out in full in every command and tool call.

## 1. Test locally (before every publish)

The page normally gets its database and signed-in user from claude.ai. Locally, `<KIT>/scripts/fake-claude.js` stands
in for both. **It must never be published**, so it only ever goes into a copy of the build.

```bash
rm -rf <EVENT>/out-test && cp -R <EVENT>/out <EVENT>/out-test
cp <KIT>/scripts/fake-claude.js <EVENT>/out-test/
python3 -I -c "import sys,pathlib; p=pathlib.Path(sys.argv[1]); t=p.read_text(); p.write_text(t.replace('</head>','<script src=\"fake-claude.js\"></script>\n</head>',1))" <EVENT>/out-test/index.html
python3 -I <KIT>/scripts/serve.py 8821 <EVENT>/out-test     # run in the background; open http://127.0.0.1:8821/
```

Use the threaded `<KIT>/scripts/serve.py`, not `python3 -m http.server`, which drops connections when the page loads
its many script files at once. Pick another port if 8821 is taken.

What the fake does:

- It seeds 6 signers, all chipping in, so the pool shows an estimate of 6 × your per-person range.
- Its two seeded votes are made from your own build's ids (it reads `event.js` and `gifts.js`): votes for your
  first one or two categories, hearts on a few of your gifts and on one pairing, plus junk ids the page must ignore.
- Flags: `?empty=1` (no votes at all), `?mine=1` (adds a vote of your own), `?can=false` (the view-only message),
  `?user=none` (no signed-in user), `?failWrites=2` (the first 2 vote writes fail). Writes are recorded in
  `window.__writes`.

Look at the page in a browser (Playwright or Claude in Chrome) at 1280 px and 390 px wide:

| Check | Pass when |
|---|---|
| Console | No errors. No failed (4xx) requests |
| Images | None broken: hero, cover, every gift photo |
| Doors | Closed doors split in a gap, not through a face, at both widths; clicking opens them |
| Signing | Write a note, tick "chip in", save: a clay gift icon appears under "Chipping in" and the name shows on hover |
| Category lean | One button per category; clicking adds a lean, the icon hops; clicking again takes it back |
| Gift votes | Tapping Vote on a gift turns it to Voted, updates its total and the "Leading the vote" list |
| Text | Name, pronouns and currency are right everywhere; no `{token}` left in the text |
| View-only | With `?can=false`, the page says it is view-only and offers no signing form |

Stop the server when you are done.

## 2. First publish

1. **Load the `artifact-capabilities` skill** before passing `capabilities` (the Artifact tool requires it).
2. **Rebuild into `out/`** so you publish a clean build: `python3 <KIT>/scripts/build.py <EVENT>/config.json <EVENT>/out`.
3. **Check the printed `files` map:** it must not contain `fake-claude.js`, and it must list every file in
   `out/assets/`. Leaving out an asset gives broken images on the live page.
4. Call the Artifact tool:

```
Artifact(
  action: "publish",
  file_path: "<EVENT>/out/index.html",
  root: "<EVENT>/out",
  files: { ...the whole map the build printed, unchanged... },
  capabilities: {"db":{"rules":[
      {"path":"pool","read":"view","write":"owner"},
      {"path":"pool/{self}","write":"interact"},
      {"path":"votes","read":"view","write":"owner"},
      {"path":"votes/{self}","write":"interact"}]},
    "user":{}},
  icon: "cake",
  description: "A birthday card to sign and a shared gift pool for <name>."
)
```

- The `files` sources the build prints are absolute paths. They must be under your working directory or your
  scratchpad, which is why the event folder lives in the working directory.
- The page title comes from the page's `<title>` (from `copy.pageTitle`).
- **`icon`:** one short generic word (e.g. `cake`). claude.ai chooses the browser-tab icon from it; you cannot
  control the exact picture, and the page's own favicon does not show there.
- **`capabilities`:** the four rules let everyone with access read the card and votes, and let each person write
  only their own signature and their own vote. `user` lets the page know who is signing. Whenever you pass
  `capabilities`, restate **all four** rules: a partial list replaces the whole set.

The result gives the page's `https://claude.ai/artifact/...` link. The page is **private**: only the owner can open it.

## 3. Add the link and publish again

"Copy page link" on the page needs the page's own link, which only exists after the first publish.

1. Put the link in `shareUrl` in `config.json`.
2. Rebuild into `out/` (the link lands in `event.js`).
3. Publish to the **same** artifact, and pass the `files` map again (it holds the changed `event.js`).
   - **Same session:** the same call as above, with the same `file_path`, but **without `icon`**. Either leave
     out `capabilities` (it keeps what the page has) or restate all four rules.
   - **A later session:** first `Artifact(action: "read", url: "<the link>")`, then publish with
     `url: "<the link>"` added. Without `url`, the tool creates a second, separate page with its own empty
     database.
4. Check: the result shows the same URL, and "Copy page link" on the live page copies it.

Any later fix (a price change, a typo) follows the same path: edit the config, rebuild, test, publish to the
same `url`. Never change `storagePrefix`, a category `id` or a gift `id` on a live page: saved hearts, votes and
drafts are keyed on them.

## 4. Sign first, then share

- **Sign first.** The organiser opens the live page and signs, so the card is not empty when others arrive.
  Signing on the page is the safe way: each signature is stored under the signer's own Claude user id.
- **Share** from the Share menu on the artifact page in claude.ai.
- **Everyone needs a claude.ai account and an invitation.** Invite each person by email from the Share menu.
  Someone without an account cannot sign: use the fallback agreed in the interview (they send their message,
  the organiser signs for them).
- **Test with one real invitee before sending to everyone.** Ask them to open the page and sign. If they see a
  "view-only" message, or nothing happens when they press Vote, they were invited as a **Viewer**. Viewers can
  never write to the page's database (signatures, votes, chip-ins); invite them as a **Contributor** (if the Share
  menu offers it) or an **Editor**. The db rules only ask for `interact`, which Contributors have.
- **If many people cannot be invited one by one** (a large team, people outside the owner's claude.ai
  organisation), a claude.ai Artifact is the wrong host: build the page and serve it yourself behind your own
  sign-in, with a small stand-in for `window.claude` that stores signatures and votes.
- **Editors can change the whole page, not just sign it.** An editor can republish the artifact with different
  prices, names or voucher links. Only give edit access to people you would trust with the voucher links, and
  the organiser re-checks the real voucher link and price on the provider's own site before paying.
- **Send the share message** from `references/organiser-questions.md`. It carries what the page does not: that
  ticking "chip in" is a headcount, not a promise; that names, notes and chip-in status are visible to everyone
  with the link; who collects the money, how and by when; what happens to any surplus; the signing deadline;
  and, for a surprise, a reminder not to forward the link.

## 5. After the party: who chipped in

Names are not printed in a list on the page, but they are not private: everyone with the link can see each
signer's name (on hover), message and chip-in status, and can read the whole `pool` collection. The export is
done in the **organiser's own session** (the artifact's owner). Two ways to get the list:

- **On the page:** hover, focus or tap each clay gift icon under "Chipping in" to see the name.
- **With the `ArtifactData` tool** (a deferred tool: load it with ToolSearch, `select:ArtifactData`):
  `ArtifactData(action: "list", url: "<the link>", collection: "pool")`. Each document is one signer:
  `name`, `message`, `inPool`, plus card styling. `list` returns one page at a time: keep requesting the next
  page until there are no more. Keep the ones with `inPool: true`.

Check: the number of `inPool: true` entries matches the page's "N people are chipping in" line. (The gift
icons stop at "+N more" for big teams, so counting icons is not enough.) Give the organiser the
names only; the messages belong to the card.

Collect money outside the page. The page stores no payment details and should not be used to ask for any.

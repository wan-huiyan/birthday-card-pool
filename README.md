# birthday-card-pool

Every signer needs a claude.ai account, so if anyone in your group has none, use [GroupTogether](https://www.grouptogether.com/us/group-cards/birthday/) instead: it says signing needs no account.

A Claude Code skill that builds a shared birthday page for a colleague or friend and publishes it as a claude.ai Artifact: a clay-style card everyone signs, an optional gift pool people join while signing, and a **Vote** button on each researched gift idea.

**[Try the read-only demo](https://wan-huiyan.github.io/birthday-card-pool/demo/)**: a page built from the invented "Alex" example. No account is needed there, and nothing you type or tap is saved.

[![GitHub release](https://img.shields.io/github/v/release/wan-huiyan/birthday-card-pool)](https://github.com/wan-huiyan/birthday-card-pool/releases)
[![license](https://img.shields.io/github/license/wan-huiyan/birthday-card-pool)](LICENSE)
[![last commit](https://img.shields.io/github/last-commit/wan-huiyan/birthday-card-pool)](https://github.com/wan-huiyan/birthday-card-pool/commits)
[![python](https://img.shields.io/badge/python-3-yellow)](https://www.python.org/)
[![Claude Code](https://img.shields.io/badge/Claude_Code-skill-orange)](https://claude.com/claude-code)

![A 41-second tour of a page built with the skill: the card cover opens, people sign, chip in and vote on gifts](docs/intro/birthday-card-pool-intro.gif)

Full-quality video: [docs/intro/birthday-card-pool-intro.mp4](docs/intro/birthday-card-pool-intro.mp4) (1920×1080, 41 s). Everyone in it is invented. It was recorded before the per-gift heart became a labelled **Vote** button, so it still shows hearts.

## Quick start

```
You:    Make a birthday card and gift pool page for Alex, from the design team. Birthday is 12 March.
Claude: (asks the required questions: pronouns, budget, 1–4 gift categories, city, who can open it)
        (researches real gift experiences in that city, drafts the cover art, writes one JSON config)
        (builds the page, tests it locally at desktop and phone width, publishes it as an Artifact)
        Here is the link to share, and the message to send with it.
```

## Install

```bash
/plugin marketplace add wan-huiyan/birthday-card-pool
/plugin install birthday-card-pool@wan-huiyan-birthday-card-pool
```

Or clone the skill folder directly:

```bash
git clone --depth 1 https://github.com/wan-huiyan/birthday-card-pool.git /tmp/birthday-card-pool
mkdir -p ~/.claude/skills && cp -R /tmp/birthday-card-pool/plugins/birthday-card-pool/skills/birthday-card-pool ~/.claude/skills/birthday-card-pool
```

## What the page has

| Part | What people do |
|---|---|
| The card | A clay-style cover that opens like doors. People write a note, pick a handwriting, colour and texture, and drag it onto the card |
| Gift pool | A tick box while signing: "I'll chip in". Each person shows as a small clay gift under "Chipping in". Nothing is paid on the page |
| Gift ideas | Researched experiences (price, what is included, pros and cons, the provider's own page). Each has a **Vote** button with a live count |
| Leading the vote, within the pool | The most-voted ideas that fit the pool's estimated total, with the cost per person |
| Category lean | A quick, just-for-fun pick between gift categories (for example Coffee or Plants) |
| Motion | The vote icon hops when you vote; optional flickering candle glow on the hero portrait. All motion stops under "reduce motion" |

Each birthday is published as its own Artifact, so it gets its own shared database of signatures and votes. Each person can write only their own entry in that database. **Editors can do more: they can change the page itself**, including prices and voucher links, so give edit access only to people you trust with those.

## How it works

| Step | What happens |
|---|---|
| 1. Questions | `references/organiser-questions.md`: required and optional questions, and the share message |
| 2. Gift research | `references/gift-research-guide.md`: find real experiences in the city, record prices and sources |
| 3. Cover art | `references/cover-art.md`: the clay cover, the door seam, the portrait, the optional candle glow |
| 4. Config | One JSON file per birthday (`config/schema.md`; example in `config/example-alex.json`) |
| 5. Build | `python3 scripts/build.py <config.json> <out>` fills the template |
| 6. Test | `scripts/fake-claude.js` stands in for the Artifact runtime locally, with flags for empty, view-only and failing writes |
| 7. Publish | `references/publishing.md`: the exact Artifact call, the database rules, exporting who chipped in |

## Limitations

- **Everyone who signs or votes must be invited as a Contributor or Editor.** Viewers, and anyone opening a view-only link, can read the page but every button that saves stays inert.
- Publishes to **claude.ai Artifacts** only. People outside the owner's claude.ai organisation may not be able to open or sign it; to share wider you need your own hosting and a replacement for `window.claude`.
- The page collects names and notes, not money. Collecting the pool happens elsewhere.
- Gift research is done by Claude on the web at build time; prices go stale. The page shows the date they were checked.
- The demo video shows the earlier heart wording (see above).

## Dependencies

- Python 3 (standard library only) to build.
- Optional, only to re-record the intro video: Node, Playwright and ffmpeg (`docs/intro/README.md`).
- The demo in `docs/demo/` is built by `python3 tools/make_demo.py`; run it again after changing the template, the example or the fake runtime (the tests fail until you do).

## Version history

| Version | Date | Changes |
|---|---|---|
| 1.1.0 | 2026-11-23 | Clay art from a screenshot of the team's video call is now the default step (tested with ChatGPT's image generator). Sharing: Viewers can never sign or vote, so invite people as Contributors or Editors |
| 1.0.0 | 2026-11-23 | First public release. Per-gift **Vote** button and "Leading the vote" list; category vote relabelled as a quick lean; vote hop and optional candle glow |

## License

MIT, see [LICENSE](LICENSE).

# Intro video for birthday-card-pool

- `birthday-card-pool-intro.mp4`: 1920×1080, 30 fps, 41 s. `birthday-card-pool-intro.gif`: 720 wide, 10 fps, for a README.
- Everything in it is invented: Alex, the 14 signers, the providers. Crops come from a build of `video-alex.json`
  (the Alex example with the "EXAMPLE – replace" labels removed), seeded by `fake-claude-video-seed.js`.

Re-make it:
1. Edit `template.html` (scenes and timing; each element has `--d` start, each scene `--e` end).
2. `python3 gen.py` inlines the clay art from `art.json` and the wand → `intro.html`.
3. `node rec.mjs all frames 30 2` seeks every animation frame by frame and screenshots (about 3 min).
4. `ffmpeg -framerate 30 -i frames/f%05d.png -c:v libx264 -pix_fmt yuv420p -crf 18 birthday-card-pool-intro.mp4`
`rec.mjs` needs Playwright installed (`npm i -D playwright`).

The video was recorded before the per-gift heart became a labelled **Vote** button, so it still shows hearts.

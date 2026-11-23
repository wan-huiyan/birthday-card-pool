# Cover art and hero portrait

The page has two pictures, both in a soft **3D clay** style that matches the page's clay decorations (rounded,
hand-pressed shapes, matte surfaces, gentle highlights, warm pastel colours):

| Picture | Where it shows | Size | Config |
|---|---|---|---|
| Card cover | The card that opens like two doors, and the "see the cover up close" dialog | 1536×1024 (3:2, landscape) | `images.cover` |
| Hero portrait | Top of the page, beside the name; also the link preview image | 1254×1254 or 1024×1024 (square) | `images.hero` |

Use whichever image generator the organiser has. The page this kit came from used ChatGPT's image generator: the
organiser gave it a screenshot of the team's surprise birthday video call and asked for 3D clay characters, and it
made both the cover and the portrait from that one screenshot. Save both files in `<EVENT>/assets/` and put their real
pixel width and height in the config (on a Mac: `sips -g pixelWidth -g pixelHeight <file>`).

## 1. Source photo and consent

- **Cover:** a group photo or a video-call screenshot of the team (a grid of faces works well, and it doubles as a
  keepsake of the moment).
- **Portrait:** one photo of the birthday person, or no photo at all (a clay character in a party hat with a cake,
  no likeness).
- **Ask everyone who appears.** A clay version is still their likeness, on a page shared with everyone invited.
  Leave out, blur or replace with a clay cake anyone who has not said yes. Record who agreed, and when, in
  `brief.md`.
- For a surprise, the organiser decides on the birthday person's behalf. Prefer the no-likeness portrait if unsure.
- Crop out names, chat panels, meeting titles, screen-shared content and anything confidential before you upload
  the photo to an image generator.

## 2. Prompt guidance

**Choose the seam before you generate the cover.** Decide how many columns of people there will be and which
gap the doors split at (section 3: with 5 columns the gaps are at 0.2, 0.4, 0.6 and 0.8; 0.5 needs an even number
of columns). Put that position in the prompt, then measure the real gap afterwards.

Give the generator the source photo and a prompt along these lines. Adjust the details, keep the style words.

**Cover (landscape):**

> Recreate this photo as a playful handmade 3D clay (claymation) illustration, 3:2 landscape, 1536×1024.
> Each person is a soft, rounded clay character with a friendly face, keeping their hair, glasses and clothing
> colours recognisable. Birthday party hats and small clay birthday cakes. Matte clay surfaces with visible
> fingerprints and soft studio lighting, gentle highlights, warm cream background, pastel pink, sage green and
> terracotta accents. Arrange the people in **N columns with a clear vertical gap between columns**, and leave
> the gap at **X% from the left** (the seam you chose, e.g. 60%) empty of faces and hands. Keep every face away from the left and right
> 15% of the image. No text, no logos, no names.

**Portrait (square):**

> A playful 3D clay character of this person, head and shoulders, smiling, wearing a birthday party hat and
> holding a small pink clay cake. Same clay style as above: matte, hand-pressed, soft highlights, warm cream
> background. Centred, with space around the head. Square, 1024×1024. No text.

If the first result looks plastic, shiny or photographic, ask for "matte plasticine, visible fingerprints, soft
shadows". If faces look uncanny, ask for "simpler, rounder, cuter faces".

## 3. The door seam

The cover splits into two doors at `images.cover.seamFraction`, a fraction of the image width (0.5 is the middle).
The seam must fall in a gap, never through a face.

How the page places it (from `template/doors.js`):

- The cover is scaled to **cover** the card area, like a background photo. On a wide screen the top and bottom
  are cropped; on a narrow phone the **left and right are cropped**.
- The seam sits at `seamFraction` of the scaled image's width, but is held at least 40px inside either edge of
  the card.
- So keep faces in the central band, and put a gap at your chosen seam.

**Choosing the value:** find the clearest vertical gap near the middle and measure it. For a grid of 5 columns,
the gaps sit at 0.2, 0.4, 0.6 and 0.8. The example uses `0.6` (the gap after column 3 of 5). If you asked the generator for a gap at a set position, use that value, then measure the real gap anyway.

**If a face falls on the seam:**

1. Move `seamFraction` to the nearest gap and rebuild. This is the cheapest fix.
2. If there is no gap, regenerate the image and ask for the gap explicitly (see the prompt above), or
3. Edit the image: shift one column sideways, or widen the gap with background, then re-export at the same size.

## 4. Check it by eye

Build, then test locally (see `references/publishing.md`). With the doors **closed**, take a screenshot at:

- desktop width (e.g. 1280 px), and
- phone width (e.g. 390 px).

Pass when: the seam misses every face at both widths, no face is cut by the left or right edge on the phone,
and the "see the cover up close" dialog opens and shows the picture.

## 5. Alt text

Write `images.cover.alt`, `images.cover.description` and `images.hero.alt` as one plain sentence each saying
what is in the picture ("{name} and the team from {their} birthday call, reimagined as clay characters").
Tokens like `{name}` and `{their}` are filled in by the build.

## Optional: candle glow on the hero portrait

If the portrait shows lit candles, the page can add a soft flickering glow on each flame. In the built page's
`index.html`, add `data-flames` to the portrait figure, one `[x%, y%, seconds, offset]` per flame, measured on the
square portrait image (x and y as a percentage of its width and height):

`<figure class="birthday-portrait" data-flames='[[41.2,72.6,2.1,0],[45.1,70.9,1.7,0.4]]'>`

Give each flame a different speed (1.7–2.4 s) and offset so they don't pulse together. Without the attribute there
is no glow. Check the positions by drawing small circles at them on the image before publishing.

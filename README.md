# Espotz Designer Studio (prototype)

Designers build a standings poster in any arrangement, add their artwork, and sell the design to tournament organizers for EC.
This is separate from the Espotz repos. It uses play EC, invented teams, and saves only in your browser.

## Run it

```
pnpm install
pnpm dev        # http://localhost:5190
pnpm test
pnpm art        # redraws the sample artwork, or name some: pnpm art maidan dangal
```

## Put it online

The build is a folder of plain files, so any static host works. There is no server and there are no keys to set.

- **Vercel**: import the repo and click Deploy. Settings come from `vercel.json`.
- **Netlify**: import the repo (settings come from `netlify.toml`), or run `pnpm build` and drop the `dist` folder on https://app.netlify.com/drop.

Anyone with the link can open it and play every role. Each visitor's designs stay in their own browser. The headers allow only the site's own scripts and ask search engines not to list it.

## Try the whole journey

1. **Designer**: New design. Drop in one picture of any shape (try the files in `samples/`), then pick one of 23 layouts drawn on it. All three sizes are made for you. Go through the four steps, Picture, Style, Text and logos, Publish, and send it for review.
2. **Reviewer**: test with long names, tick the three checks, approve.
3. **Organizer**: buy it, change logos, text and colours, download the PNG. The next design you buy starts with the same logos and names.
4. **Designer**: see your earnings.

## How a design stays compatible

A template (`src/lib/template.ts`, format version 2) is artwork without names or scores, plus layers measured in real poster pixels. Every design has its own set of layers, so there is no fixed arrangement.

| Layer | What it is | Who fills it |
| --- | --- | --- |
| Text | Any words, any number of them, with a font, turn, slant, box and effect (shadow, glow, hollow, double) | Organizer |
| Logo | Organizer or sponsor logos, any number | Organizer |
| Result | A team's name, logo or points at a chosen place, overall or by most wins, finishes or placement | Match results |
| Picture | The designer's own cut-out art, such as a character | Designer, then locked |
| Shape | Decoration, from plain boxes to tickets, ribbons and circles | Designer, then locked |
| Standings table | One or two lists, any column order, highlighted top teams, points bars, stepped rows, up to 24 rows | Match results |

- Artwork, positions, sizes and fonts are locked after publishing. Organizers can change only the colours the designer marked editable.
- Three sizes: Story 1080x1920, Post 4:5 1080x1350, Post 1:1 1080x1080. A designer can sell any of them. **The webapp's generator has no 4:5 size yet.**
- Every layout has "Powered by Espotz" at the bottom left with the Espotz logo under it. The logo turns light or dark to match, and organizers cannot change it.
- Layers are listed by who fills them in. A box and the words on it move together; hold Alt to move one on its own. "Change what is in front" shows the full stack.
- `src/lib/layouts.ts` holds the 23 starting layouts, and `src/lib/samples.ts` the 22 sample designs. Tests check each one at every size.
- `src/lib/pieces.ts` holds the ready-made layers under Add. A new piece goes into free space on each size, and is hidden on sizes that are full.
- `src/lib/styles.ts` holds 22 ready-made looks, 26 colour sets, 16 font looks, 14 table styles and the background treatments. Styles change every size and move nothing. "Match my picture" takes colours from the artwork and picks a readable colour for each line of text from the art right behind it.
- Table text shrinks to 60%, other text to 35%, then is cut with "…" (`src/lib/fitText.ts`).
- `src/lib/checks.ts` blocks missing art, layers off the poster, layers covering the table, empty picture spaces, tiny text, fewer than 16 places, and podiums that leave out a top team.
- Designs saved by earlier versions are upgraded when the page opens (`src/lib/migrate.ts`).

## One picture, every size

`src/lib/autosize.ts` does this, and `auto` on the template remembers it.

- **Backgrounds.** The uploaded picture is kept, and each size is cut from it. When at least 70% survives it is cropped, otherwise the whole picture is shown and its edges are continued in a soft blur. The designer can move the crop, or use a different picture for one size.
- **Layers.** The designer works on the main size, the one closest to the shape of the picture. Every edit there is repeated on the other sizes, scaled to their height.
- **Changing one size by hand.** Editing another size stops it following. "Follow again" rebuilds it from the main size.

## Files

| Upload | Rules |
| --- | --- |
| Main picture | PNG, JPG or WebP, 15 MB, any shape, short side at least 600 px |
| Different background for one size (optional) | PNG, JPG or WebP, 5 MB, any shape |
| Picture layers (optional) | PNG, JPG or WebP, 5 MB. Use a see-through background for cut-outs |
| Row bar (optional) | PNG or WebP with a see-through background |

The real file type is read from its first bytes, and every image is redrawn, which drops metadata. SVG and PSD are not accepted.

## Business rules

In `RULES` in `src/lib/market.ts`: 70% to the designer, buy once, 100 EC = 1 USDT. These are proposals, not decisions.

## Needed before this can go into Espotz

- **Server checks.** Upload, price, ownership, purchase and review rules run only in the browser here. Every one must be repeated on the server.
- **Real payment** through the Espotz wallet, in one database transaction, following the Academy checkout.
- **Protected previews.** The watermark here is only drawn on top. The server must create the watermarked image and keep the originals private until purchase.
- **Live standings** instead of `sampleStandings()`. Short team names do not exist in Espotz, so they are made from the full name here. Check that matches played and bonus points are available for every tournament type.
- **A second page** for tournaments with more teams than the design has rows.
- **Copyright**: seller terms, takedown process, and a check of each game publisher's rules on using their art commercially.
- **Translations** for the webapp's 7 languages. This prototype is English only.

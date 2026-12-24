# Espotz Designer Studio (prototype)

Designers build a standings poster in any arrangement, add their artwork, and sell the design to tournament organizers for EC.
This is separate from the Espotz repos. It uses play EC, invented teams, and saves only in your browser.

## Run it

```
pnpm install
pnpm dev        # http://localhost:5190
pnpm test
pnpm art        # redraws the sample artwork
```

## Try the whole journey

1. **Designer**: New design. Pick one of nine starting layouts, upload the files in `samples/`, move, add or delete any layer, open Publish, send for review.
2. **Reviewer**: test with long names, tick the three checks, approve.
3. **Organizer**: buy it, change logos, text and colours, download the PNG.
4. **Designer**: see your earnings.

## How a design stays compatible

A template (`src/lib/template.ts`, format version 2) is artwork without names or scores, plus layers measured in real poster pixels. Every design has its own set of layers, so there is no fixed arrangement.

| Layer | What it is | Who fills it |
| --- | --- | --- |
| Text | Any words, any number of them, with a font, tilt, lean, box and shadow | Organizer |
| Logo | Organizer or sponsor logos, any number | Organizer |
| Result | A team's name, logo or points at a chosen rank, for winner banners and podiums | Match results |
| Box | Decoration behind other layers | Nobody |
| Standings table | One or two lists, any column order, highlighted top teams, up to 24 rows | Match results |

- Artwork, positions, sizes and fonts are locked after publishing. Organizers can change only the colours the designer marked editable.
- Three sizes: Story 1080x1920, Post 4:5 1080x1350, Post 1:1 1080x1080. A designer can sell any of them. **The webapp's generator has no 4:5 size yet.**
- `src/lib/layouts.ts` holds the nine starting layouts. Tests check each one at every size.
- Table text shrinks to 60%, other text to 35%, then is cut with "…" (`src/lib/fitText.ts`).
- `src/lib/checks.ts` blocks missing art, layers off the poster, text over the table, tiny text, fewer than 16 places, and podiums that leave out a top team.
- Designs saved by the first version are upgraded when the page opens (`src/lib/migrate.ts`).

## Files

| Upload | Rules |
| --- | --- |
| Background, one for each size sold | PNG, JPG or WebP, 5 MB, same shape as the canvas and at least its size |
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

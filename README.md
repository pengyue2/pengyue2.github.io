# pengyue2.github.io

Personal site with two sides: **Side A** (academic, `/`) and **Side B** (games, `/back/`).
Built with [Astro](https://astro.build). You only edit files in `src/content/` and `public/`; the layout takes care of itself.

## Run it

```bash
npm install
npm run dev            # live preview at http://localhost:4321
npm run build          # finished site in dist/
npm run placeholders   # lists sample content still to replace
```

## Add or change content

| To change | Edit |
|---|---|
| Greeting, bio, email, phone, links | `src/content/profile.json` |
| University magnets (`current` = gold, `past` = silver) | `src/content/affiliations.json`, optional logos in `public/logos/` |
| Site title, background, search-engine setting | `src/content/site.json` |
| Music | put the MP3 in `public/audio/`, list it in `src/content/music.json` |

To remove the phone number, delete its line in `profile.json`.

**New paper:** put the PDF in `public/pdfs/`, then copy a file in `src/content/publications/`:

```yaml
---
title: "Paper title"
authors: "P. Sun, A. Coauthor"
venue: "Journal, 123, 45"
date: 2026-05-01
pdf: /pdfs/my-paper.pdf
links:
  - { label: arXiv, url: "https://arxiv.org/abs/..." }
---
```

**New event:** put photos in `public/photos/my-event/`, then copy a file in `src/content/events/`. The first photo is the cover.

**New game article:** put images in `src/content/games/images/`, then copy a file in `src/content/games/`. `order` sets its position and `draft: true` hides it.

Files marked `placeholder: true` show a "Sample" tag. Delete that line once the content is real. A mistake such as a missing title stops the build and names the file.

## Simulations

Put one of these on its own line in a game article:

```html
<div data-sim="live" data-map="maze-01"></div>
<div data-sim="trace" data-src="/traces/demo.json"></div>
```

- `live` is playable. Maps are text grids in `src/sims/maps/`; guard logic is in `src/sims/engine.ts`.
- `galaxy` (`<div data-sim="galaxy"></div>`) is the layered Milky Way, in `src/sims/galaxy.ts`.
- `trace` replays a recording from Python. Edit and run `python tools/stealth_prototype.py`.

## Backgrounds

`sim` and `photo` are original renders from `tools/render_galaxy.py`. To use your own photo, straighten and split it, then set `"background": "mygalaxy"` in `site.json`:

```bash
python tools/split_background.py photo.jpg mygalaxy --angle -33 --center 0.5
```

`"reviewTools": true` in `site.json` shows buttons for comparing the two backgrounds.

## Restyling

Colours and fonts are at the top of `src/styles/global.css`. Every box shares `src/styles/frame.svg` (plus gold and silver versions).

The die and the observatory scene come from `tools/make_sprites.py`, and the music loop from `tools/make_music.py`.

## Going live

1. On GitHub, open **Settings > Pages** and set **Source** to **GitHub Actions**. Do this before merging to `main`.
2. Replace the sample content. The deploy stops while any remains, and the previous site stays up.
3. Merge to `main`. `.github/workflows/deploy.yml` builds and publishes it.

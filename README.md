# Belizean Authors Bibliography

A living bibliography of books and writings by Belizean authors, curated by Alina I. Scott.
Live site: https://alinascott.github.io/BelizeBib/

## Run it locally

```bash
npm install
npm run dev          # http://localhost:4321/
npm run build        # builds the site into dist/ (as deployed, under /BelizeBib/)
npm run check:data   # lists data problems worth a look (does not change anything)
```

Every push to `main` builds and deploys the site through `.github/workflows/deploy.yml`.

## Where things live

- `src/data/bibliography.json`: all entries and site metadata. `npm run sync-data` copies it from
  `../belizean-authors-bibliography-public.json`, so make corrections in that file too, or they will be
  overwritten the next time you sync.
- `src/styles/`: styles (`variants.css` loads last and wins).
- `public/core.js`: search, filters, list, timeline and map.

## To do

- **Timeline: moments after independence.** `history_moments` in `bibliography.json` stops at 1981, but most
  works are from after 1990. Add later moments as `{ "year": …, "label": "…" }`. Alina to supply the events
  and dates; none have been added on her behalf.
- **Masthead image.** Export a new `public/images/header.webp` without the picture of a search bar and the
  down-arrow. Until then the bottom of the image is cropped with CSS (`.masthead img` in `variants.css`).

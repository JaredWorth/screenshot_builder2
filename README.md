# Phone Mockup Builder

Vite + React + TypeScript implementation of the Claude Design "Phone Mockup Builder" handoff.

```sh
npm install
npm run dev      # local dev server
npm run build    # static build in dist/
```

Four formats, picked from the dropdown: 1 or 2 phones on a 1:1 canvas (exports 960 × 960, or 1440 at @1.5x), 3 phones on 16:9 (992 × 558, or 1504 × 846), and 1 phone horizontal on 16:9. The format sets the phone count, phones shrink to fit as more are added, and each phone has its own status bar time and optional caption (drawn under the phone in Inter, up to 2 lines, Dark or Light grey; any caption reserves a 96px band so the phones shrink to make room). @1.5x is on by default for the 16:9 formats.

- `src/lib/model.ts`: frame geometry, formats, export sizes and state shape
- `src/lib/render.ts`: canvas layout and compositing (screenshot, status bar, home indicator, mask and frame), plus WebP export
- `src/lib/image.ts`: edge-colour sampling, stepped downscaling and the export sharpen pass
- `src/components/`: sidebar phone cards and preview stage
- `public/assets/`: phone frame and screen mask

Pushes to `main` build and deploy to GitHub Pages via `.github/workflows/deploy.yml`.

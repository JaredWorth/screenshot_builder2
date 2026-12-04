# Phone Mockup Builder

Vite + React + TypeScript implementation of the Claude Design "Phone Mockup Builder" handoff.

```sh
npm install
npm run dev      # local dev server
npm run build    # static build in dist/
```

Four formats, picked from the dropdown: 1 or 2 phones on a 1:1 canvas (exports 960 × 960, or 1440 at @1.5x), 3 phones on 16:9 (992 × 558, or 1504 × 846), and 1 phone horizontal on 16:9. The format sets the phone count, phones shrink to fit as more are added, and each phone has its own status bar time and optional caption (drawn under the phone in Inter, up to 2 lines, Dark or Light grey; any caption reserves a 96px band so the phones shrink to make room). @1.5x is on by default for the 16:9 formats.

**Redact:** each phone card with a screenshot has **Redact areas**. While it's on, the editor drags boxes over names, emails or other personal details on that phone in the preview (drag a box to move it, its corner to resize, × to remove; Done or Esc to finish). Boxes are stored as fractions of the screenshot, so they follow Zoom and Y position, and are cleared when the screenshot is replaced. Each area gets a near-Gaussian blur (three box passes) with a radius of 18% of the line height (the box's height, capped at 8% of the screenshot width), so it still reads as text but no letter is legible. It's baked into a copy of the screenshot. The preview and the export only ever see the blurred pixels, so the original text isn't in the WebP. Nothing leaves the browser.

- `src/lib/model.ts`: frame geometry, formats, export sizes and state shape
- `src/lib/render.ts`: canvas layout and compositing (screenshot, status bar, home indicator, mask and frame), plus WebP export
- `src/lib/image.ts`: edge-colour sampling, stepped downscaling, the redact blur and the export sharpen pass
- `src/components/`: sidebar phone cards and preview stage (including the redact editing layer)
- `public/assets/`: phone frame and screen mask

Pushes to `main` build and deploy to GitHub Pages via `.github/workflows/deploy.yml`.

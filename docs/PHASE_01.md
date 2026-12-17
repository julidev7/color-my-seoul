# Phase 1 — Color My Seoul proof of concept

## Implementation summary

Implemented a focused coloring-book experience for one Seoul hanok neighborhood illustration:

- Responsive HTML Canvas rendering of a black-and-white PNG line-art page.
- Palette swatches plus a native custom color picker.
- Pointer and touch input using `PointerEvent`.
- Iterative scanline flood fill in a standalone `src/floodFill.ts` module.
- Configurable per-channel color tolerance through the Ink sensitivity slider.
- Dark-pixel boundary protection to keep black line art intact.
- Reset control and small fill feedback counters.
- Responsive layout with SCSS Modules and no runtime dependencies beyond React.

## Project structure

```text
.
├── docs/
│   └── PHASE_01.md
├── public/
│   └── assets/
│       └── seoul-line-art.png
├── src/
│   ├── styles/
│   │   └── global.scss
│   ├── App.module.scss
│   ├── App.tsx
│   ├── floodFill.ts
│   ├── main.tsx
│   └── vite-env.d.ts
├── index.html
├── package.json
├── tsconfig.app.json
├── tsconfig.json
├── tsconfig.node.json
└── vite.config.ts
```

## Technical approach

### Canvas rendering

The source PNG is loaded into a hidden image element. Once loaded, the canvas backing dimensions are set to the image's intrinsic dimensions and the image is drawn at 1:1. CSS controls the responsive display width without changing the pixel coordinate system.

### Pointer coordinate mapping

For each pointer event, the rendered canvas rectangle is read with `getBoundingClientRect()`. The event's client coordinates are translated by the rectangle origin and multiplied by the ratio of intrinsic canvas size to displayed size. This keeps clicks aligned when the canvas is scaled for different viewport widths.

### Flood fill

`floodFill()` mutates an `ImageData` buffer in place and returns whether the operation changed anything plus the number of pixels filled. It uses an explicit stack and scanline spans rather than recursive calls, so large regions do not overflow the JavaScript call stack. Pixels are eligible when each RGBA channel is within the configured tolerance of the starting pixel. Dark pixels and transparent pixels are treated as boundaries and are never overwritten.

### Outline preservation

The illustration uses dark ink on a light background. The default boundary threshold is `96` per RGB channel. This prevents black outlines from being painted even if a fill starts near an edge. The tolerance slider (0–64) handles variation in light, anti-aliased interior pixels without changing the boundary rule.

## Manual testing steps

1. Run `npm install` and `npm run dev`.
2. Open the Vite URL on a desktop browser and a narrow mobile-sized viewport.
3. Select each palette swatch; confirm the selected indicator follows the active color.
4. Use the custom color input; confirm the selected indicator updates.
5. Click the center of several enclosed regions (roof, wall, tree, and ground shapes).
6. Confirm fills remain inside their black outlines and outlines remain black.
7. Tap the canvas on a touch-capable device or use browser touch emulation.
8. Resize the viewport and click the same visual region; confirm the fill lands under the pointer.
9. Move Ink sensitivity from 0 to 64 and confirm the fill edge behavior changes.
10. Click the ink line itself; confirm it does not get painted.
11. Click Reset illustration; confirm all colors and counters return to the initial state.

## Verification results

- `npm install` completed successfully.
- `npm run build` completed successfully with TypeScript project references and Vite production bundling.
- Build output includes the PNG asset and generated JavaScript/CSS bundles.

## Known limitations

- Phase 1 includes one illustration only.
- There is no undo/redo history, save/export, account, or page navigation.
- Flood fill reads the full canvas `ImageData` for each interaction; very large source pages would need a more targeted or cached strategy.
- Boundary detection is tuned to this black-and-white artwork and is not a general semantic edge detector.
- Palette colors are client-side only and are lost on refresh.

## Recommendations for Phase 2

1. Add a page/illustration model with a gallery and navigation.
2. Add undo/redo using compact region patches or a bounded canvas history.
3. Add PNG export and local persistence for works in progress.
4. Improve artwork boundary handling with a precomputed mask for complex or colored source art.
5. Add automated flood-fill unit coverage for tolerance, edge boundaries, out-of-bounds input, and large regions.
6. Test keyboard interaction and screen-reader announcements for fill feedback.

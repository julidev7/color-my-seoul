# Phase 2 — Coloring engine enhancement

## Phase objectives

Phase 2 hardens the single-illustration coloring experience before the project grows to multiple pages. The focus is safe region filling, reversible edits, reliable reset/export behavior, and responsive pointer handling without adding backend or persistence features.

## Implemented features

- Iterative scanline flood fill remains independent from React.
- Stable original-art boundary mask preserves dark and anti-aliased ink edges.
- Edge-connected regions are rejected by default to reduce leakage through open boundaries.
- Configurable per-channel tolerance remains available in the UI.
- Recoloring works after a region has already been filled, including dark fills, because boundaries come from the untouched source art.
- Same-color fills return without writing pixels or creating history entries.
- Undo and redo controls with disabled states.
- Bounded history with a configurable `HISTORY_LIMIT` of 20 actions.
- New fills clear redo history.
- Reset confirmation restores the original PNG and clears both history stacks.
- PNG export uses the canvas backing resolution and excludes the surrounding UI.
- Pointer Events handle mouse and touch; non-primary pointers and non-primary mouse buttons are ignored.
- Coordinate mapping is extracted into `src/canvasCoordinates.ts` and tested independently.
- Automated Vitest coverage for flood-fill behavior and coordinate mapping.

## Updated project structure

```text
.
├── docs/
│   ├── PHASE_01.md
│   └── PHASE_02.md
├── public/
│   └── assets/
│       └── seoul-line-art.png
├── src/
│   ├── styles/
│   │   └── global.scss
│   ├── App.module.scss
│   ├── App.tsx
│   ├── canvasCoordinates.test.ts
│   ├── canvasCoordinates.ts
│   ├── floodFill.test.ts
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

## Technical decisions

### Flood-fill improvements

`floodFill()` now discovers the complete fillable region before mutating `ImageData`. A `Uint8Array` visit map prevents recursive calls and duplicate processing. Pixel writes happen only after traversal succeeds, so an edge-connected open region can be rejected without a partial paint.

Tolerance remains a bounded per-channel comparison against the starting pixel. This keeps behavior predictable for anti-aliased light interiors and avoids a color-distance cascade where each newly visited pixel changes the comparison target.

`createBoundaryMask()` is built once from the original artwork. The mask is passed into later fills, so a region painted dark is still recolorable while the original ink remains protected. The app uses a threshold of `180` to include softer anti-aliased ink pixels.

### History management

History stores immutable-in-practice `ImageData` snapshots representing the initial canvas and each changed canvas state. The flood fill operates on a fresh `getImageData()` buffer; when it changes pixels, that buffer becomes the next history state without an extra full-canvas copy. Undo moves the current state to the redo stack; redo moves it back. A new fill clears redo. The history stack is capped at 20 actions plus the current baseline.

### Reset and export

Reset uses `window.confirm()` before putting the original `ImageData` back onto the canvas and resetting both stacks. Export uses `canvas.toBlob()` and downloads `color-my-seoul-hanok-morning.png`, preserving the intrinsic 1200×780 illustration resolution.

### Mobile interaction

The canvas remains CSS-responsive with a fixed intrinsic backing size. `getCanvasPoint()` maps client coordinates using `getBoundingClientRect()` and clamps the exact rendered edge to the final valid pixel. `touch-action: none`, `event.isPrimary`, and the primary mouse-button guard prevent browser scrolling and duplicate/non-primary interactions.

## Automated testing results

Run:

```bash
npm test
```

Coverage includes:

- Enclosed region filling.
- Black and anti-aliased boundary preservation.
- Recoloring previously colored regions.
- Same-color no-op behavior.
- Low/high tolerance behavior.
- Canvas-edge rejection for open regions.
- Invalid and edge coordinates.
- Responsive client-to-canvas coordinate mapping.

- `npm test` — 2 test files passed, 10 tests passed.
- `npm run build` — TypeScript compilation and Vite production bundling passed.
- Browser verification passed for desktop fill, undo, redo, redo-history clearing after a new fill, confirmed reset, PNG export, responsive mobile mapping, duplicate same-color no-op behavior, and zero console errors.

## Manual testing checklist

1. Run `npm install`, `npm test`, and `npm run dev`.
2. Fill a roof, wall, and tree region; confirm ink remains intact.
3. Fill a region with the dark palette swatch, choose another color, and fill it again.
4. Tap the same already-colored region with the same color; confirm the action count does not change.
5. Fill two regions, click Undo twice, then Redo once; confirm the canvas follows the history sequence.
6. Undo once, apply a new fill, and confirm Redo becomes disabled.
7. Click Reset illustration, cancel the confirmation, and confirm the artwork remains unchanged.
8. Click Reset again and confirm; verify colors, Undo, and Redo reset.
9. Click Download PNG and verify the file name and that the downloaded image contains only the illustration.
10. Resize to a narrow viewport or use touch emulation; verify the tapped visual region is the region filled.
11. Click the canvas edge/background; confirm an open edge-connected region is not painted.
12. Inspect the downloaded image dimensions; they should match the source PNG resolution.

## Known limitations

- This remains one illustration; no gallery or page navigation was added.
- Edge-connected regions are rejected, but an internal gap that connects two enclosed regions without reaching the canvas edge can still leak. A general solution requires artwork-specific masks or gap repair and may create unintended boundaries.
- Full-canvas `getImageData()` is still required per interaction. The history limit bounds memory, but very large illustrations would benefit from region patches or a worker.
- The boundary mask assumes dark line art. Colored or low-contrast source illustrations need a different segmentation strategy.
- Browser download behavior and native confirmation UI vary by browser.
- There is no persistence, save state, authentication, backend, or deployment configuration.

## Recommendations for Phase 3

1. Add an artwork model and gallery only after boundary masks are defined per illustration.
2. Add export options and a lightweight download status message.
3. Consider region-patch history or an off-main-thread fill for larger pages.
4. Add browser-level automated interaction tests for confirmation, history buttons, and downloads.
5. Add artwork-specific masks or preprocessed gap repair for illustrations with known open contours.

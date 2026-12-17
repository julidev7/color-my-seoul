# Color My Seoul

Phase 1 proof of concept for a Korean-themed digital coloring book. The app presents a Seoul hanok line-art illustration on an HTML Canvas and lets users color enclosed regions with an iterative flood fill.

## Requirements

- Node.js 20+
- npm 10+

## Setup

```bash
npm install
```

## Run locally

```bash
npm run dev
```

Open the local URL printed by Vite. For a production build:

```bash
npm run build
npm run preview
```

## Interaction

1. Pick a palette swatch or choose a custom color.
2. Tap or click an enclosed light region in the illustration.
3. Adjust **Ink sensitivity** if an anti-aliased edge needs a tighter or looser match.
4. Use **Reset illustration** to restore the original line art.

The canvas is responsive while its pixel buffer remains at the source artwork dimensions. Pointer coordinates are mapped from the rendered canvas rectangle back to the intrinsic canvas coordinates before filling.

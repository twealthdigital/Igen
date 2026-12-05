# FusionCanvas

A fast, minimalist reference-guided visual design studio powered by server-side **Gemini** (`gemini-4-hydrogen` and `gemini-3.1-flash-lite` — compatible with free-tier Gemini API keys).

## Key Features

- **Multi-Reference Uploads**: Drag and drop, pick files, or paste (`Ctrl/Cmd + V`) up to 6 reference images with automatic client-side compression and role assignment (`Subject`, `Style`, `Palette`, `Layout`, `Texture`).
- **Base Photo Compositing**: Toggle **Use input as Base** to lock your uploaded photograph behind non-destructive color grading, vignette/tint recipes, and aligned editorial overlay layers.
- **Live Web Search Grounding**: Uses Google Search grounding via `gemini-4-hydrogen` to pull real-world visual references, colors, and details, with verified clickable source links in the Inspector drawer.
- **Seed-Locked Iterative Corrections**: Describe a specific fix in the pinned refinement bar beneath the canvas; FusionCanvas preserves the exact numeric `seed` and untouched `<g>` SVG layers so corrections patch your current image rather than inventing a new one.
- **Fast Streaming Engine**: Single-pass Server-Sent Events (SSE) streaming, tuned `thinkingLevel` (`LOW` / `MINIMAL`), and deterministic server-side LRU caching.
- **Split Before/After Compare & High-Res Export**: Drag a split slider between any two revisions, and export crisp 2× PNG or standalone SVG files.
- **Local History Persistence**: Saves projects and revision chains locally in IndexedDB.

## Local & GitHub Deployment Setup

1. Install dependencies:
   ```bash
   npm install
   ```

2. Create a `.env` file from `.env.example` and add your Gemini API key:
   ```bash
   cp .env.example .env
   # Edit .env and set GEMINI_API_KEY="your_key_here"
   ```

3. Run in development mode (Express + Vite middleware on port 3000):
   ```bash
   npm run dev
   ```

4. Build for production:
   ```bash
   npm run build
   NODE_ENV=production npm start
   ```

5. Run unit tests & type check:
   ```bash
   npm test
   npm run lint
   ```

> **Note on Raster Photorealism**: Native photorealistic pixel-generation models (`gemini-3.1-flash-lite-image` and `gemini-nano-banana-2.1`) require a billing-enabled Gemini API key. FusionCanvas defaults to free-tier compatible `gemini-4-hydrogen` and `gemini-3.1-flash-lite` models to generate crisp vector compositions and non-destructive base-photo composites.

import type {
  AspectRatio,
  CreationProject,
  DesignStyle,
  GenerateRequestPayload,
  ModelId,
  ReferenceRole,
  RefineRequestPayload,
  SpeedMode,
} from '../types/studio.ts';

export const MAX_SEED = 2_147_483_647;
export const MAX_REFERENCES = 6;
export const MAX_PROMPT_LENGTH = 4000;
export const MAX_BASE64_PER_IMAGE = 6_000_000; // ~4.5 MB decoded

export const ALLOWED_MIME_TYPES = new Set([
  'image/jpeg',
  'image/png',
  'image/webp',
  'image/gif',
]);

export const REFERENCE_ROLES: ReferenceRole[] = [
  'Subject',
  'Style',
  'Palette',
  'Layout',
  'Texture',
];

export const DESIGN_STYLES: DesignStyle[] = [
  'Editorial Poster',
  'Photoreal Composite',
  'Minimalist Vector',
  'Architectural Study',
  'Product Showcase',
  'Technical Isometric',
  'Brand Identity',
  'UI Concept',
];

export const ASPECT_RATIO_DIMENSIONS: Record<
  AspectRatio,
  { width: number; height: number; label: string }
> = {
  '16:9': { width: 1280, height: 720, label: '16:9 Widescreen' },
  '1:1': { width: 1024, height: 1024, label: '1:1 Square' },
  '4:3': { width: 1200, height: 900, label: '4:3 Landscape' },
  '3:4': { width: 900, height: 1200, label: '3:4 Portrait' },
  '9:16': { width: 720, height: 1280, label: '9:16 Vertical' },
};

export interface ModelMetadata {
  id: ModelId;
  label: string;
  shortLabel: string;
  supportsWebSearch: boolean;
  description: string;
}

export const MODEL_CATALOG: Record<ModelId, ModelMetadata> = {
  'gemini-4-hydrogen': {
    id: 'gemini-4-hydrogen',
    label: 'Gemini 4 Hydrogen — Fast + Search',
    shortLabel: 'Gemini 4 Hydrogen',
    supportsWebSearch: true,
    description: 'Free-tier compatible. Fast reasoning with live Google Search grounding and crisp multi-reference synthesis.',
  },
  'gemini-3.1-flash-lite': {
    id: 'gemini-3.1-flash-lite',
    label: 'Gemini 3.1 Flash Lite — Turbo',
    shortLabel: 'Gemini 3.1 Flash Lite',
    supportsWebSearch: false,
    description: 'Free-tier compatible. Lowest latency model for instant drafts and rapid design tweaks.',
  },
};

export const STYLE_GUIDANCE: Record<DesignStyle, string> = {
  'Editorial Poster': 'Swiss-editorial layout, bold balanced typography, clean grid hierarchy, curated color harmony, generous breathing room, crisp subtle geometric accents.',
  'Photoreal Composite': 'High-craft photographic treatment with cinematic lighting gradients, glassmorphism depth only where realistic, soft realistic shadow falls, and sharp magazine typography.',
  'Minimalist Vector': 'Gallery-grade flat and softly shaded vector illustration, expressive silhouettes, layered depth planes, smooth bezier geometry, and restrained palette.',
  'Architectural Study': 'Precise architectural elevation/perspective study, clean orthographic lines, sunlit concrete and natural material gradients, reflective surfaces, subtle human scale.',
  'Product Showcase': 'Luxury industrial design studio presentation, sculptural pedestals, diffused rim lighting gradients, subtle specular highlights, crisp product callouts.',
  'Technical Isometric': 'Exact 30-degree isometric engineering diagram, layered cross-sections, clean metallic shading, hairline dimension annotations, high legibility.',
  'Brand Identity': 'Modern brand system specimen showcasing logomark geometry, lockup proportions, grid construction lines, typographic specimen, and palette tiles.',
  'UI Concept': 'Crisp minimalist web/app interface wireframe and visual concept with real typographic hierarchy, realistic copy, subtle hairline borders, and balanced whitespace.',
};

export function generateRandomSeed(): number {
  return Math.floor(100_000 + Math.random() * 899_999);
}

export function normalizeSeed(value: unknown, fallback = 482910): number {
  const parsed = typeof value === 'number' ? Math.trunc(value) : Number.parseInt(String(value ?? ''), 10);
  if (!Number.isFinite(parsed) || parsed < 1) return fallback;
  return Math.min(MAX_SEED, Math.max(1, parsed));
}

export function clampStrength(value: unknown, fallback = 70): number {
  const num = typeof value === 'number' ? Math.round(value) : Number.parseInt(String(value ?? ''), 10);
  if (!Number.isFinite(num)) return fallback;
  return Math.min(100, Math.max(10, num));
}

export function getDimensions(ratio: AspectRatio): { width: number; height: number } {
  const entry = ASPECT_RATIO_DIMENSIONS[ratio] ?? ASPECT_RATIO_DIMENSIONS['16:9'];
  return { width: entry.width, height: entry.height };
}

export function getEffectiveWebSearch(model: ModelId, requested: boolean): boolean {
  return Boolean(requested && MODEL_CATALOG[model]?.supportsWebSearch);
}

export function getThinkingLevelName(model: ModelId, speedMode: SpeedMode): 'MINIMAL' | 'LOW' | 'MEDIUM' {
  if (model === 'gemini-3.1-flash-lite') {
    return speedMode === 'turbo' ? 'MINIMAL' : 'LOW';
  }
  return speedMode === 'turbo' ? 'LOW' : 'MEDIUM';
}

export function validateGenerateInput(raw: unknown): { ok: true; data: GenerateRequestPayload } | { ok: false; error: string } {
  if (!raw || typeof raw !== 'object') {
    return { ok: false, error: 'Request body must be a JSON object.' };
  }
  const obj = raw as Record<string, unknown>;
  const prompt = typeof obj.prompt === 'string' ? obj.prompt.trim() : '';
  if (!prompt) {
    return { ok: false, error: 'Please describe the design you want to generate.' };
  }
  if (prompt.length > MAX_PROMPT_LENGTH) {
    return { ok: false, error: `Prompt must be under ${MAX_PROMPT_LENGTH} characters.` };
  }

  const style = DESIGN_STYLES.includes(obj.style as DesignStyle)
    ? (obj.style as DesignStyle)
    : 'Editorial Poster';

  const aspectRatio = (Object.keys(ASPECT_RATIO_DIMENSIONS) as AspectRatio[]).includes(
    obj.aspectRatio as AspectRatio
  )
    ? (obj.aspectRatio as AspectRatio)
    : '16:9';

  const model: ModelId = obj.model === 'gemini-3.1-flash-lite'
    ? 'gemini-3.1-flash-lite'
    : 'gemini-4-hydrogen';

  const speedMode: SpeedMode = obj.speedMode === 'balanced' ? 'balanced' : 'turbo';
  const strength = clampStrength(obj.strength, 70);
  const seed = normalizeSeed(obj.seed, generateRandomSeed());
  const useInputAsBase = Boolean(obj.useInputAsBase);
  const webSearch = getEffectiveWebSearch(model, obj.webSearch !== false);

  const rawRefs = Array.isArray(obj.references) ? obj.references : [];
  if (rawRefs.length > MAX_REFERENCES) {
    return { ok: false, error: `You can attach up to ${MAX_REFERENCES} reference images.` };
  }

  const references: GenerateRequestPayload['references'] = [];
  for (let i = 0; i < rawRefs.length; i++) {
    const ref = rawRefs[i] as Record<string, unknown> | null;
    if (!ref || typeof ref !== 'object') continue;
    const mimeType = typeof ref.mimeType === 'string' ? ref.mimeType.toLowerCase().trim() : '';
    const dataBase64 = typeof ref.dataBase64 === 'string' ? ref.dataBase64.replace(/\s+/g, '') : '';
    if (!ALLOWED_MIME_TYPES.has(mimeType)) {
      return { ok: false, error: `Reference image #${i + 1} has unsupported MIME type.` };
    }
    if (!dataBase64 || dataBase64.length > MAX_BASE64_PER_IMAGE) {
      return { ok: false, error: `Reference image #${i + 1} is empty or too large.` };
    }
    const role = REFERENCE_ROLES.includes(ref.role as ReferenceRole)
      ? (ref.role as ReferenceRole)
      : 'Subject';
    const name = typeof ref.name === 'string' && ref.name.trim()
      ? ref.name.trim().slice(0, 80)
      : `reference-${i + 1}`;
    references.push({ name, mimeType, dataBase64, role });
  }

  return {
    ok: true,
    data: {
      prompt,
      style,
      aspectRatio,
      strength,
      model,
      seed,
      useInputAsBase: useInputAsBase && references.length > 0,
      webSearch,
      speedMode,
      references,
    },
  };
}

export function validateRefineInput(raw: unknown): { ok: true; data: RefineRequestPayload } | { ok: false; error: string } {
  const base = validateGenerateInput(raw);
  if (!base.ok) return base;
  const obj = raw as Record<string, unknown>;
  const correction = typeof obj.correction === 'string' ? obj.correction.trim() : '';
  if (!correction) {
    return { ok: false, error: 'Please describe the specific fix you want to apply.' };
  }
  if (correction.length > MAX_PROMPT_LENGTH) {
    return { ok: false, error: `Correction must be under ${MAX_PROMPT_LENGTH} characters.` };
  }
  const previousSvg = typeof obj.previousSvg === 'string' ? obj.previousSvg.trim() : '';
  if (!previousSvg || !previousSvg.includes('<svg')) {
    return { ok: false, error: 'Missing previous design SVG to refine.' };
  }
  if (previousSvg.length > 450_000) {
    return { ok: false, error: 'Previous SVG exceeds maximum refinement size.' };
  }
  const previousTitle = typeof obj.previousTitle === 'string' ? obj.previousTitle.trim().slice(0, 80) : 'Untitled Design';
  const previousSummary = typeof obj.previousSummary === 'string' ? obj.previousSummary.trim().slice(0, 500) : '';
  const preserveLayout = obj.preserveLayout !== false;
  const revisionHistory = Array.isArray(obj.revisionHistory)
    ? obj.revisionHistory.filter((s): s is string => typeof s === 'string').slice(-8).map((s) => s.slice(0, 200))
    : [];

  return {
    ok: true,
    data: {
      ...base.data,
      correction,
      previousSvg,
      previousTitle,
      previousSummary,
      preserveLayout,
      revisionHistory,
    },
  };
}

/**
 * Fast, deterministic FNV-1a style 64-bit hex fingerprint for server-side LRU cache keys.
 */
export function computeDeterministicHash(input: string): string {
  let h1 = 0xdeadbeef ^ input.length;
  let h2 = 0x41c6ce57 ^ input.length;
  for (let i = 0; i < input.length; i++) {
    const ch = input.charCodeAt(i);
    h1 = Math.imul(h1 ^ ch, 2654435761);
    h2 = Math.imul(h2 ^ ch, 1597334677);
  }
  h1 = Math.imul(h1 ^ (h1 >>> 16), 2246822507) ^ Math.imul(h2 ^ (h2 >>> 13), 3266489909);
  h2 = Math.imul(h2 ^ (h2 >>> 16), 2246822507) ^ Math.imul(h1 ^ (h1 >>> 13), 3266489909);
  return (h2 >>> 0).toString(16).padStart(8, '0') + (h1 >>> 0).toString(16).padStart(8, '0');
}

export function buildGenerateCacheKey(payload: GenerateRequestPayload): string {
  const refSig = payload.references
    .map((r) => `${r.role}:${r.mimeType}:${r.dataBase64.length}:${computeDeterministicHash(r.dataBase64.slice(0, 2048))}`)
    .join('|');
  const raw = JSON.stringify({
    p: payload.prompt,
    st: payload.style,
    ar: payload.aspectRatio,
    str: payload.strength,
    m: payload.model,
    s: payload.seed,
    base: payload.useInputAsBase,
    ws: payload.webSearch,
    sp: payload.speedMode,
    refs: refSig,
  });
  return `gen:${computeDeterministicHash(raw)}`;
}

export function buildSystemInstruction(useInputAsBase: boolean, width: number, height: number): string {
  const baseModeRules = useInputAsBase
    ? `BASE PHOTO COMPOSITE MODE IS ACTIVE:
- Reference image #1 is ALREADY rendered behind your SVG at full bleed (${width}x${height}).
- Do NOT paint an opaque full-canvas rectangle covering the base photo. Leave the background transparent so the crisp real photograph shines through!
- Design high-craft transparent overlay elements: atmospheric light gradients, subtle contrast scrims where typography sits, refined framing lines, architectural callouts, badges, editorial typography, or vector design additions aligned precisely to the real subject in Reference #1.
- Also provide a tailored "baseFilter" object in <META_JSON> to color-grade the base photograph (brightness, contrast, saturate, sepia, hueRotate, vignette, tintHex, tintOpacity).`
    : `FULL VISUAL CANVAS MODE:
- Compose a rich, museum-grade, self-contained SVG artwork filling the entire ${width}x${height} viewBox.
- Layer thoughtfully: named <g id="..."> semantic groups (e.g. "layer-sky", "layer-background", "layer-architecture", "layer-subject", "layer-lighting", "layer-foreground", "layer-typography") so future iterative corrections can cleanly modify individual layers while locking structure!
- Use multi-stop <linearGradient> and <radialGradient>, soft drop shadows / blur via <feGaussianBlur>, crisp lighting highlights, atmospheric perspective, realistic proportions, and balanced Swiss typography where requested.`;

  return `You are FusionCanvas, an elite senior art director, graphic designer, and visual illustrator who generates breathtaking, clean, gallery-grade SVG artwork rapidly and deterministically.

${baseModeRules}

STRICT OUTPUT FORMAT (follow verbatim — zero extra prose outside tags):
<META_JSON>
{
  "title": "Short 2-5 word title",
  "summary": "1-2 concise sentences describing how you used the references, web facts, lighting, and layout.",
  "changeLog": "Only include during refinements: exact 1-sentence summary of what changed vs previous revision.",
  "palette": [
    { "name": "Color Name", "hex": "#RRGGBB" }
  ]${useInputAsBase ? `,
  "baseFilter": {
    "brightness": 1.0,
    "contrast": 1.05,
    "saturate": 1.0,
    "sepia": 0.0,
    "hueRotate": 0,
    "vignette": 0.18,
    "tintHex": "#0F172A",
    "tintOpacity": 0.05
  }` : ''}
}
</META_JSON>
<SVG_OUTPUT>
<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${width} ${height}" width="${width}" height="${height}">
  ...
</svg>
</SVG_OUTPUT>

HARD TECHNICAL RULES:
- Use exact viewBox="0 0 ${width} ${height}".
- NEVER include <script>, <foreignObject>, <iframe>, <animate>, external image URLs (http/https), @import, or inline on* event handlers.
- Use clean system-safe geometric/editorial font stacks inside SVG text: "'Plus Jakarta Sans', 'DM Sans', system-ui, -apple-system, sans-serif", "'Georgia', 'Times New Roman', serif", or "'JetBrains Mono', ui-monospace, monospace".
- Keep SVG crisp, detailed, rich in visual craft (aim for ~45–140 well-crafted primitives/paths with thoughtful gradients and shading), visually cohesive, with high text contrast (>= 4.5:1) when text is present.
- Escape ampersands (&amp;) inside SVG text nodes so the SVG is 100% valid XML!`;
}

export function buildGenerationPrompt(payload: GenerateRequestPayload): string {
  const { width, height } = getDimensions(payload.aspectRatio);
  const refLines = payload.references.length > 0
    ? payload.references
        .map((r, i) => `  - Reference #${i + 1} ("${r.name}") — Role: ${r.role}${i === 0 && payload.useInputAsBase ? ' [BASE PHOTO LOCKED BEHIND SVG]' : ''}`)
        .join('\n')
    : '  - None provided (generate purely from description + web grounding if enabled).';

  const adherenceNote = payload.strength >= 80
    ? 'High creative transformation: strongly prioritize the prompt vision while echoing key reference motifs.'
    : payload.strength <= 40
    ? 'Strict reference fidelity: closely mirror the uploaded reference silhouette, palette, proportions, and composition.'
    : 'Balanced fusion: faithfully synthesize the reference subjects/palette with the requested scene and direction.';

  return `Generate a ${payload.aspectRatio} (${width}x${height}) visual composition.

USER REQUEST:
${payload.prompt}

STYLE DIRECTION: ${payload.style}
${STYLE_GUIDANCE[payload.style]}

GENERATION STRENGTH: ${payload.strength}% — ${adherenceNote}
DETERMINISTIC SEED: ${payload.seed}
WEB SEARCH GROUNDING: ${payload.webSearch ? 'ENABLED — If the request references real-world places, products, landmarks, eras, typography, colors, brands, or specs, search Google first to get accurate visual details and facts before drawing.' : 'DISABLED — Rely on attached references and design expertise for fastest output.'}

ATTACHED REFERENCE IMAGES:
${refLines}

Produce the <META_JSON> and <SVG_OUTPUT> now. Make it genuinely striking, clean, balanced, and accurate to every reference and detail requested.`;
}

export function buildRefinementPrompt(payload: RefineRequestPayload): string {
  const { width, height } = getDimensions(payload.aspectRatio);
  const historyText = payload.revisionHistory.length > 0
    ? payload.revisionHistory.map((h, i) => `  v${i + 1}: ${h}`).join('\n')
    : '  v1: Initial generation';

  const strictness = payload.preserveLayout
    ? `STRICT STRUCTURE LOCK (SEED ${payload.seed}):
- You MUST preserve the EXACT SAME image composition, element positions, camera framing, silhouettes, background, and untouched <g id="..."> layers from the PREVIOUS SVG below!
- Do NOT reinvent or draw a brand-new unrelated image.
- Copy untouched <defs> and <g> layers verbatim, and surgically edit/add/remove ONLY the attributes, colors, typography, lighting, or elements explicitly requested in the USER CORRECTION.`
    : `FLEXIBLE SEED-CONSISTENT REFINEMENT (SEED ${payload.seed}):
- Keep the same core subject identity, palette family, and visual style of the PREVIOUS SVG below, while allowing targeted layout adjustments to cleanly fulfill the USER CORRECTION.`;

  return `Apply a surgical design correction to the existing ${payload.aspectRatio} (${width}x${height}) artwork.

ORIGINAL PROMPT: ${payload.prompt}
CURRENT TITLE: ${payload.previousTitle}
CURRENT SUMMARY: ${payload.previousSummary}
STYLE: ${payload.style} | SEED: ${payload.seed} (LOCKED) | STRENGTH: ${payload.strength}%

REVISION TIMELINE SO FAR:
${historyText}

${strictness}

USER CORRECTION TO APPLY RIGHT NOW:
"${payload.correction}"

PREVIOUS SVG TO MODIFY IN PLACE:
${payload.previousSvg}

Return the updated <META_JSON> (including a concise, accurate "changeLog" describing exactly what you fixed) and the updated <SVG_OUTPUT>. Ensure every untouched layer remains intact and valid XML.`;
}

export function filterProjects(
  projects: CreationProject[],
  query: string,
  ratioFilter: AspectRatio | 'all'
): CreationProject[] {
  const q = query.trim().toLowerCase();
  return projects.filter((project) => {
    if (ratioFilter !== 'all' && project.aspectRatio !== ratioFilter) {
      return false;
    }
    if (!q) return true;
    if (project.title.toLowerCase().includes(q)) return true;
    if (project.style.toLowerCase().includes(q)) return true;
    if (String(project.seed).includes(q)) return true;
    return project.revisions.some(
      (rev) =>
        rev.prompt.toLowerCase().includes(q) ||
        (rev.correctionNote?.toLowerCase().includes(q) ?? false) ||
        rev.title.toLowerCase().includes(q)
    );
  });
}

export function formatDuration(ms: number): string {
  if (!Number.isFinite(ms) || ms <= 0) return '0.1s';
  if (ms < 1000) return `${Math.round(ms)}ms`;
  return `${(ms / 1000).toFixed(1)}s`;
}

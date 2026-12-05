import type { BasePhotoRecipe, ColorSwatch } from '../types/studio.ts';

const MAX_SVG_BYTES = 450_000;

const BLOCKED_TAGS = [
  'script',
  'iframe',
  'object',
  'embed',
  'applet',
  'foreignobject',
  'audio',
  'video',
  'canvas',
  'form',
  'input',
  'button',
  'textarea',
  'select',
  'link',
  'meta',
  'base',
  'animate',
  'set',
  'animatemotion',
  'animatetransform',
  'handler',
  'listener',
];

const SAFE_DATA_IMAGE_RE = /^data:image\/(png|jpeg|jpg|webp|gif);base64,[A-Za-z0-9+/=\s]+$/i;
const SAFE_HEX_RE = /^#([0-9a-fA-F]{3}|[0-9a-fA-F]{6}|[0-9a-fA-F]{8})$/;

/**
 * Validates that a URL uses strictly http: or https: before rendering links.
 */
export function isSafeExternalUrl(raw: string): boolean {
  if (!raw || typeof raw !== 'string') return false;
  const trimmed = raw.trim();
  if (trimmed.length > 2048) return false;
  try {
    const parsed = new URL(trimmed);
    return parsed.protocol === 'http:' || parsed.protocol === 'https:';
  } catch {
    return false;
  }
}

/**
 * Validates a hex color string and returns a fallback when invalid.
 */
export function sanitizeHexColor(raw: unknown, fallback = '#0F766E'): string {
  if (typeof raw !== 'string') return fallback;
  const trimmed = raw.trim();
  return SAFE_HEX_RE.test(trimmed) ? trimmed.toUpperCase() : fallback;
}

/**
 * Sanitizes inline CSS inside a <style> block to prevent url(http:...) or expression().
 */
function sanitizeStyleContent(css: string): string {
  return css
    .replace(/@import[^;]*;?/gi, '')
    .replace(/expression\s*\([^)]*\)/gi, '')
    .replace(/behavior\s*:[^;]*;?/gi, '')
    .replace(/url\s*\(\s*(['"]?)(?!#)[^)]*\1\s*\)/gi, 'none')
    .replace(/javascript\s*:/gi, '');
}

/**
 * Strict allowlist/denylist sanitizer for generated SVG markup.
 * Also intended to be displayed inside a sandboxed <img src="blob:..."> context
 * (never injected via dangerouslySetInnerHTML).
 */
export function sanitizeSvg(
  rawSvg: string,
  expectedWidth: number,
  expectedHeight: number,
  options?: { allowBase64Images?: boolean }
): string {
  if (typeof rawSvg !== 'string' || !rawSvg.trim()) {
    throw new Error('Generated SVG payload was empty.');
  }

  let svg = rawSvg.trim();

  // Extract the first <svg ...>...</svg> block if surrounded by commentary or markdown fences
  const startIdx = svg.search(/<svg[\s>]/i);
  const endMatch = svg.toLowerCase().lastIndexOf('</svg>');
  if (startIdx === -1 || endMatch === -1 || endMatch <= startIdx) {
    throw new Error('Could not locate a valid root <svg> element.');
  }
  svg = svg.slice(startIdx, endMatch + 6);

  if (svg.length > MAX_SVG_BYTES) {
    throw new Error('Generated SVG exceeded maximum allowed size.');
  }

  // Remove XML processing instructions, DOCTYPE, CDATA scripts, and HTML comments
  svg = svg
    .replace(/<\?[\s\S]*?\?>/g, '')
    .replace(/<!DOCTYPE[\s\S]*?>/gi, '')
    .replace(/<!ENTITY[\s\S]*?>/gi, '')
    .replace(/<!--[\s\S]*?-->/g, '');

  // Strip blocked container and self-closing elements
  for (const tag of BLOCKED_TAGS) {
    const pairRe = new RegExp(`<${tag}\\b[\\s\\S]*?<\\/${tag}\\s*>`, 'gi');
    const selfRe = new RegExp(`<${tag}\\b[^>]*\\/?>`, 'gi');
    svg = svg.replace(pairRe, '').replace(selfRe, '');
  }

  // Sanitize <style> block contents
  svg = svg.replace(/<style\b([^>]*)>([\s\S]*?)<\/style\s*>/gi, (_m, _attrs, body: string) => {
    const cleaned = sanitizeStyleContent(body);
    return `<style>${cleaned}</style>`;
  });

  // Remove inline event handlers (on*="...", on*='...', on*=unquoted)
  svg = svg
    .replace(/\s+on[a-z0-9_-]+\s*=\s*"[^"]*"/gi, '')
    .replace(/\s+on[a-z0-9_-]+\s*=\s*'[^']*'/gi, '')
    .replace(/\s+on[a-z0-9_-]+\s*=\s*[^\s>]+/gi, '');

  // Strip dangerous href / xlink:href / src attributes
  const allowDataImages = options?.allowBase64Images ?? false;
  svg = svg.replace(
    /\s+(xlink:href|href|src)\s*=\s*("([^"]*)"|'([^']*)')/gi,
    (_m, attr: string, _quoted: string, dVal?: string, sVal?: string) => {
      const value = (dVal ?? sVal ?? '').trim();
      if (value.startsWith('#') && /^#[A-Za-z_][\w:.-]*$/.test(value)) {
        return ` ${attr}="${value}"`;
      }
      if (allowDataImages && SAFE_DATA_IMAGE_RE.test(value)) {
        return ` ${attr}="${value.replace(/\s+/g, '')}"`;
      }
      return '';
    }
  );

  // Neutralize javascript:, vbscript:, or external url(...) inside style/fill/filter attributes
  svg = svg.replace(
    /\s+style\s*=\s*("([^"]*)"|'([^']*)')/gi,
    (_m, _q: string, dVal?: string, sVal?: string) => {
      const cleaned = sanitizeStyleContent(dVal ?? sVal ?? '');
      return ` style="${cleaned.replace(/"/g, "'")}"`;
    }
  );

  svg = svg.replace(
    /url\(\s*(['"]?)(?!#)([^)]+)\1\s*\)/gi,
    'none'
  );

  // Ensure root <svg> has proper xmlns and clean viewBox matching target dimensions
  svg = svg.replace(/^<svg\b([^>]*)>/i, (_match, rawAttrs: string) => {
    let attrs = rawAttrs;
    if (!/\bxmlns\s*=/i.test(attrs)) {
      attrs += ' xmlns="http://www.w3.org/2000/svg"';
    }
    if (!/\bviewBox\s*=/i.test(attrs)) {
      attrs += ` viewBox="0 0 ${expectedWidth} ${expectedHeight}"`;
    }
    // Replace or attach explicit width & height for predictable PNG rasterization
    if (/\bwidth\s*=/i.test(attrs)) {
      attrs = attrs.replace(/\bwidth\s*=\s*("[^"]*"|'[^']*')/i, `width="${expectedWidth}"`);
    } else {
      attrs += ` width="${expectedWidth}"`;
    }
    if (/\bheight\s*=/i.test(attrs)) {
      attrs = attrs.replace(/\bheight\s*=\s*("[^"]*"|'[^']*')/i, `height="${expectedHeight}"`);
    } else {
      attrs += ` height="${expectedHeight}"`;
    }
    return `<svg${attrs}>`;
  });

  return svg;
}

export interface ParsedGeminiDesign {
  title: string;
  summary: string;
  changeLog?: string;
  palette: ColorSwatch[];
  baseFilter?: BasePhotoRecipe;
  svgCode: string;
}

function clamp(value: unknown, min: number, max: number, fallback: number): number {
  const num = typeof value === 'number' ? value : Number(value);
  if (!Number.isFinite(num)) return fallback;
  return Math.min(max, Math.max(min, num));
}

export function normalizeBaseFilter(raw: unknown): BasePhotoRecipe | undefined {
  if (!raw || typeof raw !== 'object') return undefined;
  const obj = raw as Record<string, unknown>;
  return {
    brightness: clamp(obj.brightness, 0.5, 1.5, 1),
    contrast: clamp(obj.contrast, 0.5, 1.6, 1),
    saturate: clamp(obj.saturate, 0, 1.8, 1),
    sepia: clamp(obj.sepia, 0, 0.6, 0),
    hueRotate: clamp(obj.hueRotate, -180, 180, 0),
    vignette: clamp(obj.vignette, 0, 0.7, 0),
    tintHex: typeof obj.tintHex === 'string' && SAFE_HEX_RE.test(obj.tintHex.trim())
      ? obj.tintHex.trim().toUpperCase()
      : undefined,
    tintOpacity: clamp(obj.tintOpacity, 0, 0.45, 0),
  };
}

export function normalizePalette(raw: unknown): ColorSwatch[] {
  if (!Array.isArray(raw)) return [];
  const result: ColorSwatch[] = [];
  for (const item of raw) {
    if (!item || typeof item !== 'object') continue;
    const obj = item as Record<string, unknown>;
    const hex = typeof obj.hex === 'string' ? obj.hex.trim() : '';
    if (!SAFE_HEX_RE.test(hex)) continue;
    const name = typeof obj.name === 'string' && obj.name.trim()
      ? obj.name.trim().slice(0, 32)
      : hex.toUpperCase();
    result.push({ name, hex: hex.toUpperCase() });
    if (result.length >= 6) break;
  }
  return result;
}

/**
 * Extracts structured metadata + sanitized SVG from Gemini's streaming output.
 * Supports either:
 *   1. Delimited tags: <META_JSON>{...}</META_JSON> + <SVG_OUTPUT><svg>...</svg></SVG_OUTPUT>
 *   2. Raw JSON envelope { title, summary, svgCode, palette, baseFilter }
 *   3. Direct ```svg ... ``` or <svg>...</svg> fallback
 */
export function parseGeminiDesignOutput(
  rawText: string,
  width: number,
  height: number,
  fallbackTitle = 'Untitled Design'
): ParsedGeminiDesign {
  if (!rawText || typeof rawText !== 'string') {
    throw new Error('Model returned an empty response.');
  }

  let title = fallbackTitle;
  let summary = '';
  let changeLog: string | undefined;
  let palette: ColorSwatch[] = [];
  let baseFilter: BasePhotoRecipe | undefined;
  let svgCandidate = '';

  // Strategy 1: Explicit <META_JSON> and <SVG_OUTPUT> markers (fastest & safest to stream!)
  const metaMatch = rawText.match(/<META_JSON>\s*([\s\S]*?)\s*<\/META_JSON>/i);
  if (metaMatch?.[1]) {
    try {
      const cleanedMeta = metaMatch[1].replace(/^```json\s*/i, '').replace(/```\s*$/i, '').trim();
      const parsed = JSON.parse(cleanedMeta) as Record<string, unknown>;
      if (typeof parsed.title === 'string' && parsed.title.trim()) {
        title = parsed.title.trim().slice(0, 80);
      }
      if (typeof parsed.summary === 'string' && parsed.summary.trim()) {
        summary = parsed.summary.trim().slice(0, 500);
      }
      if (typeof parsed.changeLog === 'string' && parsed.changeLog.trim()) {
        changeLog = parsed.changeLog.trim().slice(0, 400);
      }
      palette = normalizePalette(parsed.palette);
      baseFilter = normalizeBaseFilter(parsed.baseFilter);
    } catch {
      // Non-fatal; continue extracting SVG
    }
  }

  const svgTagMatch = rawText.match(/<SVG_OUTPUT>\s*([\s\S]*?)\s*<\/SVG_OUTPUT>/i);
  if (svgTagMatch?.[1]) {
    svgCandidate = svgTagMatch[1];
  }

  // Strategy 2: Whole-response JSON fallback
  if (!svgCandidate) {
    const fencedJson = rawText.match(/```json\s*([\s\S]*?)\s*```/i);
    const jsonSource = fencedJson?.[1] ?? (rawText.trim().startsWith('{') ? rawText.trim() : '');
    if (jsonSource) {
      try {
        const parsed = JSON.parse(jsonSource) as Record<string, unknown>;
        if (typeof parsed.svgCode === 'string') svgCandidate = parsed.svgCode;
        else if (typeof parsed.svg === 'string') svgCandidate = parsed.svg;
        if (typeof parsed.title === 'string' && parsed.title.trim()) {
          title = parsed.title.trim().slice(0, 80);
        }
        if (typeof parsed.summary === 'string' && parsed.summary.trim()) {
          summary = parsed.summary.trim().slice(0, 500);
        }
        if (typeof parsed.changeLog === 'string' && parsed.changeLog.trim()) {
          changeLog = parsed.changeLog.trim().slice(0, 400);
        }
        if (palette.length === 0) palette = normalizePalette(parsed.palette);
        if (!baseFilter) baseFilter = normalizeBaseFilter(parsed.baseFilter);
      } catch {
        // Ignore JSON parse error, fall through to raw <svg> search
      }
    }
  }

  // Strategy 3: Fenced ```svg or raw <svg> anywhere in response
  if (!svgCandidate) {
    const fencedSvg = rawText.match(/```svg\s*([\s\S]*?)\s*```/i);
    svgCandidate = fencedSvg?.[1] ?? rawText;
  }

  const svgCode = sanitizeSvg(svgCandidate, width, height, { allowBase64Images: false });

  // Extract fallback palette directly from SVG hex codes if model omitted metadata palette
  if (palette.length === 0) {
    const matches = svgCode.match(/#[0-9a-fA-F]{6}\b/g) ?? [];
    const unique = Array.from(new Set(matches.map((m) => m.toUpperCase()))).slice(0, 5);
    palette = unique.map((hex) => ({ name: hex, hex }));
  }

  return {
    title,
    summary: summary || 'Reference-guided composition generated with locked seed consistency.',
    changeLog,
    palette,
    baseFilter,
    svgCode,
  };
}

/**
 * Builds a CSS filter string from a BasePhotoRecipe for crisp preview & Canvas export.
 */
export function buildCssFilterString(filter?: BasePhotoRecipe): string {
  if (!filter) return 'none';
  const parts: string[] = [];
  if (filter.brightness !== 1) parts.push(`brightness(${filter.brightness.toFixed(2)})`);
  if (filter.contrast !== 1) parts.push(`contrast(${filter.contrast.toFixed(2)})`);
  if (filter.saturate !== 1) parts.push(`saturate(${filter.saturate.toFixed(2)})`);
  if (filter.sepia > 0) parts.push(`sepia(${filter.sepia.toFixed(2)})`);
  if (filter.hueRotate !== 0) parts.push(`hue-rotate(${Math.round(filter.hueRotate)}deg)`);
  return parts.length > 0 ? parts.join(' ') : 'none';
}

/**
 * Composes a standalone downloadable SVG wrapping an optional base photo + tint + vignette + overlay SVG.
 */
export function composeStandaloneSvg(
  overlaySvg: string,
  width: number,
  height: number,
  basePhotoDataUrl?: string,
  baseFilter?: BasePhotoRecipe
): string {
  if (!basePhotoDataUrl || !SAFE_DATA_IMAGE_RE.test(basePhotoDataUrl)) {
    return sanitizeSvg(overlaySvg, width, height, { allowBase64Images: false });
  }

  const cleanOverlay = sanitizeSvg(overlaySvg, width, height, { allowBase64Images: false });
  // Extract inner content of the overlay SVG
  const inner = cleanOverlay
    .replace(/^<svg\b[^>]*>/i, '')
    .replace(/<\/svg>\s*$/i, '');

  const cssFilter = buildCssFilterString(baseFilter);
  const tintHex = baseFilter?.tintHex ? sanitizeHexColor(baseFilter.tintHex, '#0F766E') : '';
  const tintOpacity = baseFilter?.tintOpacity ?? 0;
  const vignette = baseFilter?.vignette ?? 0;

  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${width} ${height}" width="${width}" height="${height}">
  <defs>
    <radialGradient id="fc-vignette" cx="50%" cy="50%" r="68%">
      <stop offset="45%" stop-color="#000000" stop-opacity="0" />
      <stop offset="100%" stop-color="#000000" stop-opacity="${vignette.toFixed(2)}" />
    </radialGradient>
  </defs>
  <image href="${basePhotoDataUrl.replace(/\s+/g, '')}" x="0" y="0" width="${width}" height="${height}" preserveAspectRatio="xMidYMid slice" style="filter: ${cssFilter}" />
  ${tintHex && tintOpacity > 0 ? `<rect x="0" y="0" width="${width}" height="${height}" fill="${tintHex}" fill-opacity="${tintOpacity.toFixed(2)}" />` : ''}
  ${vignette > 0 ? `<rect x="0" y="0" width="${width}" height="${height}" fill="url(#fc-vignette)" />` : ''}
  <g id="fc-overlay-layers">
    ${inner}
  </g>
</svg>`;
}

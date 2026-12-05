import type { BasePhotoRecipe, ReferenceImage, ReferenceRole } from '../types/studio';
import { buildCssFilterString, composeStandaloneSvg } from './svgSanitizer';

const MAX_EDGE_PX = 896;
const JPEG_QUALITY = 0.84;

function generateId(prefix: string): string {
  if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
    return `${prefix}_${crypto.randomUUID().slice(0, 12)}`;
  }
  return `${prefix}_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 8)}`;
}

/**
 * Downscales and compresses an uploaded image File to <= 896px on its long edge
 * for near-instant upload and faster Gemini multimodal processing.
 */
export async function compressImageFile(
  file: File,
  role: ReferenceRole = 'Subject'
): Promise<ReferenceImage> {
  if (!file.type.startsWith('image/')) {
    throw new Error(`"${file.name}" is not a supported image file.`);
  }

  const objectUrl = URL.createObjectURL(file);
  try {
    const img = await loadHtmlImage(objectUrl);
    const scale = Math.min(1, MAX_EDGE_PX / Math.max(img.naturalWidth || 1, img.naturalHeight || 1));
    const width = Math.max(1, Math.round((img.naturalWidth || 512) * scale));
    const height = Math.max(1, Math.round((img.naturalHeight || 512) * scale));

    const canvas = document.createElement('canvas');
    canvas.width = width;
    canvas.height = height;
    const ctx = canvas.getContext('2d');
    if (!ctx) throw new Error('Could not initialize image compression canvas.');

    ctx.fillStyle = '#FFFFFF';
    ctx.fillRect(0, 0, width, height);
    ctx.drawImage(img, 0, 0, width, height);

    const outMime: ReferenceImage['mimeType'] = file.type === 'image/png' && file.size < 350_000
      ? 'image/png'
      : 'image/jpeg';
    const dataUrl = outMime === 'image/png'
      ? canvas.toDataURL('image/png')
      : canvas.toDataURL('image/jpeg', JPEG_QUALITY);

    const dataBase64 = dataUrl.split(',')[1] ?? '';
    const sizeBytes = Math.round((dataBase64.length * 3) / 4);

    return {
      id: generateId('ref'),
      name: file.name.slice(0, 60) || 'reference.jpg',
      mimeType: outMime,
      dataBase64,
      previewUrl: dataUrl,
      role,
      width,
      height,
      sizeBytes,
    };
  } finally {
    URL.revokeObjectURL(objectUrl);
  }
}

/**
 * Loads a local bundled image asset URL into a compressed ReferenceImage for instant starter presets.
 */
export async function loadAssetAsReference(
  assetUrl: string,
  name: string,
  role: ReferenceRole = 'Subject'
): Promise<ReferenceImage> {
  const response = await fetch(assetUrl);
  if (!response.ok) {
    throw new Error(`Could not load starter image "${name}".`);
  }
  const blob = await response.blob();
  const file = new File([blob], name, { type: blob.type || 'image/jpeg' });
  return compressImageFile(file, role);
}

export function loadHtmlImage(src: string): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.decoding = 'async';
    img.onload = () => resolve(img);
    img.onerror = () => reject(new Error('Failed to decode image.'));
    img.src = src;
  });
}

/**
 * Creates a sandboxed Blob URL for rendering sanitized SVG inside <img> (zero JS execution).
 */
export function createSvgBlobUrl(svgCode: string): string {
  const blob = new Blob([svgCode], { type: 'image/svg+xml;charset=utf-8' });
  return URL.createObjectURL(blob);
}

/**
 * Exports a design revision (with optional base photograph + color grading + vector overlay)
 * to a sharp 2x resolution PNG Blob via HTML5 Canvas.
 */
export async function renderDesignToPngBlob(options: {
  svgCode: string;
  width: number;
  height: number;
  scale?: number;
  basePhotoDataUrl?: string;
  baseFilter?: BasePhotoRecipe;
}): Promise<Blob> {
  const scale = options.scale ?? 2;
  const targetW = options.width * scale;
  const targetH = options.height * scale;

  const canvas = document.createElement('canvas');
  canvas.width = targetW;
  canvas.height = targetH;
  const ctx = canvas.getContext('2d');
  if (!ctx) throw new Error('Unable to initialize export canvas.');

  ctx.fillStyle = '#FFFFFF';
  ctx.fillRect(0, 0, targetW, targetH);

  // Layer 1: Optional base photograph with cover crop + color grading + tint + vignette
  if (options.basePhotoDataUrl) {
    const baseImg = await loadHtmlImage(options.basePhotoDataUrl);
    const imgRatio = baseImg.naturalWidth / Math.max(1, baseImg.naturalHeight);
    const canvasRatio = targetW / targetH;
    let drawW = targetW;
    let drawH = targetH;
    let offsetX = 0;
    let offsetY = 0;
    if (imgRatio > canvasRatio) {
      drawH = targetH;
      drawW = targetH * imgRatio;
      offsetX = (targetW - drawW) / 2;
    } else {
      drawW = targetW;
      drawH = targetW / imgRatio;
      offsetY = (targetH - drawH) / 2;
    }

    ctx.save();
    ctx.filter = buildCssFilterString(options.baseFilter);
    ctx.drawImage(baseImg, offsetX, offsetY, drawW, drawH);
    ctx.restore();

    if (options.baseFilter?.tintHex && (options.baseFilter.tintOpacity ?? 0) > 0) {
      ctx.save();
      ctx.fillStyle = options.baseFilter.tintHex;
      ctx.globalAlpha = options.baseFilter.tintOpacity ?? 0;
      ctx.fillRect(0, 0, targetW, targetH);
      ctx.restore();
    }

    if ((options.baseFilter?.vignette ?? 0) > 0) {
      const grad = ctx.createRadialGradient(
        targetW / 2,
        targetH / 2,
        Math.min(targetW, targetH) * 0.28,
        targetW / 2,
        targetH / 2,
        Math.max(targetW, targetH) * 0.68
      );
      grad.addColorStop(0, 'rgba(0,0,0,0)');
      grad.addColorStop(1, `rgba(0,0,0,${(options.baseFilter?.vignette ?? 0).toFixed(2)})`);
      ctx.fillStyle = grad;
      ctx.fillRect(0, 0, targetW, targetH);
    }
  }

  // Layer 2: Sanitized vector SVG overlay/artwork
  const svgUrl = createSvgBlobUrl(options.svgCode);
  try {
    const svgImg = await loadHtmlImage(svgUrl);
    ctx.drawImage(svgImg, 0, 0, targetW, targetH);
  } finally {
    URL.revokeObjectURL(svgUrl);
  }

  return new Promise<Blob>((resolve, reject) => {
    canvas.toBlob(
      (blob) => {
        if (blob) resolve(blob);
        else reject(new Error('PNG export failed.'));
      },
      'image/png',
      1
    );
  });
}

export function createStandaloneSvgBlob(options: {
  svgCode: string;
  width: number;
  height: number;
  basePhotoDataUrl?: string;
  baseFilter?: BasePhotoRecipe;
}): Blob {
  const composed = composeStandaloneSvg(
    options.svgCode,
    options.width,
    options.height,
    options.basePhotoDataUrl,
    options.baseFilter
  );
  return new Blob([composed], { type: 'image/svg+xml;charset=utf-8' });
}

export function triggerFileDownload(blob: Blob, filename: string): void {
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

export function formatBytes(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(0)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}

export function slugifyFilename(title: string): string {
  const clean = title
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 48);
  return clean || 'fusioncanvas-design';
}

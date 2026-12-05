export type ReferenceRole = 'Subject' | 'Style' | 'Palette' | 'Layout' | 'Texture';

export interface ReferenceImage {
  id: string;
  name: string;
  mimeType: 'image/jpeg' | 'image/png' | 'image/webp' | 'image/gif';
  dataBase64: string; // raw base64 without data: prefix
  previewUrl: string; // data URL or local asset URL
  role: ReferenceRole;
  width: number;
  height: number;
  sizeBytes: number;
}

export type AspectRatio = '16:9' | '1:1' | '4:3' | '3:4' | '9:16';

export type DesignStyle =
  | 'Editorial Poster'
  | 'Photoreal Composite'
  | 'Minimalist Vector'
  | 'Architectural Study'
  | 'Product Showcase'
  | 'Technical Isometric'
  | 'Brand Identity'
  | 'UI Concept';

export type ModelId = 'gemini-4-hydrogen' | 'gemini-3.1-flash-lite';

export type SpeedMode = 'turbo' | 'balanced';

export interface GroundingSource {
  title: string;
  uri: string;
}

export interface ColorSwatch {
  name: string;
  hex: string;
}

export interface BasePhotoRecipe {
  brightness: number; // 0.5 to 1.5
  contrast: number; // 0.5 to 1.6
  saturate: number; // 0 to 1.8
  sepia: number; // 0 to 0.6
  hueRotate: number; // -180 to 180
  vignette: number; // 0 to 0.7
  tintHex?: string;
  tintOpacity?: number; // 0 to 0.45
}

export interface DesignRevision {
  id: string;
  version: number;
  createdAt: number;
  prompt: string;
  correctionNote?: string;
  title: string;
  summary: string;
  changeLog?: string;
  svgCode: string; // sanitized standalone SVG string (with viewBox matching aspectRatio)
  usesBasePhoto: boolean;
  basePhotoDataUrl?: string;
  baseFilter?: BasePhotoRecipe;
  palette: ColorSwatch[];
  sources: GroundingSource[];
  searchQueries: string[];
  searchNote?: string;
  model: ModelId;
  style: DesignStyle;
  aspectRatio: AspectRatio;
  strength: number;
  seed: number;
  durationMs: number;
  cached?: boolean;
}

export interface CreationProject {
  id: string;
  title: string;
  createdAt: number;
  updatedAt: number;
  seed: number;
  seedLocked: boolean;
  aspectRatio: AspectRatio;
  style: DesignStyle;
  model: ModelId;
  strength: number;
  useInputAsBase: boolean;
  webSearch: boolean;
  speedMode: SpeedMode;
  references: ReferenceImage[];
  revisions: DesignRevision[];
  activeRevisionId: string;
}

export interface GenerateRequestPayload {
  prompt: string;
  style: DesignStyle;
  aspectRatio: AspectRatio;
  strength: number;
  model: ModelId;
  seed: number;
  useInputAsBase: boolean;
  webSearch: boolean;
  speedMode: SpeedMode;
  references: Array<{
    name: string;
    mimeType: string;
    dataBase64: string;
    role: ReferenceRole;
  }>;
}

export interface RefineRequestPayload extends GenerateRequestPayload {
  correction: string;
  previousSvg: string;
  previousTitle: string;
  previousSummary: string;
  preserveLayout: boolean;
  revisionHistory: string[];
}

export type StreamStage =
  | 'preparing'
  | 'searching'
  | 'thinking'
  | 'composing'
  | 'finalizing';

export type ServerStreamEvent =
  | { type: 'stage'; stage: StreamStage; message: string; progress: number }
  | { type: 'thought'; delta: string }
  | { type: 'complete'; result: GeneratedDesignPayload }
  | { type: 'error'; status: number; code: string; message: string };

export interface GeneratedDesignPayload {
  title: string;
  summary: string;
  changeLog?: string;
  svgCode: string;
  baseFilter?: BasePhotoRecipe;
  palette: ColorSwatch[];
  sources: GroundingSource[];
  searchQueries: string[];
  searchNote?: string;
  seed: number;
  model: ModelId;
  durationMs: number;
  cached: boolean;
}

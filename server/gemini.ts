import {
  GoogleGenAI,
  ThinkingLevel,
  type GenerateContentResponse,
  type Part,
} from '@google/genai';
import type {
  GeneratedDesignPayload,
  GenerateRequestPayload,
  GroundingSource,
  RefineRequestPayload,
  ServerStreamEvent,
} from '../src/types/studio.ts';
import {
  buildGenerateCacheKey,
  buildGenerationPrompt,
  buildRefinementPrompt,
  buildSystemInstruction,
  getDimensions,
  getEffectiveWebSearch,
  getThinkingLevelName,
} from '../src/utils/studioLogic.ts';
import { isSafeExternalUrl, parseGeminiDesignOutput } from '../src/utils/svgSanitizer.ts';

const MAX_CACHE_ENTRIES = 36;
const responseCache = new Map<string, GeneratedDesignPayload>();

let cachedClient: GoogleGenAI | null = null;
let cachedKeyFingerprint = '';

function getGeminiClient(): GoogleGenAI | null {
  const apiKey = process.env.GEMINI_API_KEY?.trim() ?? '';
  if (!apiKey || apiKey === 'MY_GEMINI_API_KEY' || apiKey === 'YOUR_GEMINI_API_KEY') {
    return null;
  }
  const fp = `${apiKey.length}:${apiKey.slice(-4)}`;
  if (!cachedClient || cachedKeyFingerprint !== fp) {
    cachedClient = new GoogleGenAI({
      apiKey,
      httpOptions: {
        headers: {
          'User-Agent': 'aistudio-build',
        },
      },
    });
    cachedKeyFingerprint = fp;
  }
  return cachedClient;
}

function setCache(key: string, value: GeneratedDesignPayload): void {
  if (responseCache.has(key)) {
    responseCache.delete(key);
  }
  responseCache.set(key, value);
  while (responseCache.size > MAX_CACHE_ENTRIES) {
    const oldest = responseCache.keys().next().value;
    if (oldest !== undefined) responseCache.delete(oldest);
    else break;
  }
}

function resolveThinkingLevel(name: 'MINIMAL' | 'LOW' | 'MEDIUM'): ThinkingLevel {
  if (name === 'MINIMAL') return ThinkingLevel.MINIMAL;
  if (name === 'MEDIUM') return ThinkingLevel.MEDIUM;
  return ThinkingLevel.LOW;
}

function mapGeminiError(err: unknown): { status: number; code: string; message: string } {
  const rawMessage = err instanceof Error ? err.message : String(err ?? 'Unknown error');
  const lower = rawMessage.toLowerCase();

  if (lower.includes('api_key_invalid') || lower.includes('api key not valid') || lower.includes('invalid api key')) {
    return {
      status: 400,
      code: 'API_KEY_INVALID',
      message: 'The configured Gemini API key is invalid. Please check GEMINI_API_KEY in Settings > Secrets (or your .env file when self-hosting).',
    };
  }
  if (lower.includes('permission_denied') || lower.includes('403')) {
    return {
      status: 403,
      code: 'PERMISSION_DENIED',
      message: 'Access was denied for this Gemini API key. Verify your key permissions in Settings > Secrets.',
    };
  }
  if (lower.includes('resource_exhausted') || lower.includes('429') || lower.includes('quota')) {
    return {
      status: 429,
      code: 'RESOURCE_EXHAUSTED',
      message: 'Rate limit or free-tier quota reached. Wait a few seconds and try again, or switch to Gemini 3.1 Flash Lite for higher throughput.',
    };
  }
  if (lower.includes('not_found') || lower.includes('404')) {
    return {
      status: 404,
      code: 'MODEL_NOT_FOUND',
      message: 'The requested Gemini model is unavailable right now. Try switching between Gemini 4 Hydrogen and Gemini 3.1 Flash Lite.',
    };
  }
  if (lower.includes('unavailable') || lower.includes('503') || lower.includes('high demand')) {
    return {
      status: 503,
      code: 'MODEL_OVERLOADED',
      message: 'This Gemini model is experiencing a temporary high-demand spike (503). Please retry in a moment or switch to Gemini 3.1 Flash Lite.',
    };
  }
  if (lower.includes('abort')) {
    return {
      status: 499,
      code: 'ABORTED',
      message: 'Generation canceled.',
    };
  }
  return {
    status: 502,
    code: 'UPSTREAM_ERROR',
    message: rawMessage.length > 260 ? `${rawMessage.slice(0, 260)}...` : rawMessage,
  };
}

function isRetryableError(err: unknown): boolean {
  const msg = err instanceof Error ? err.message.toLowerCase() : String(err ?? '').toLowerCase();
  return (
    msg.includes('503') ||
    msg.includes('500') ||
    msg.includes('unavailable') ||
    msg.includes('econnreset') ||
    msg.includes('etimedout') ||
    msg.includes('fetch failed')
  );
}

function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

function buildContentParts(
  promptText: string,
  references: GenerateRequestPayload['references']
): Part[] {
  const parts: Part[] = [];
  for (let i = 0; i < references.length; i++) {
    const ref = references[i];
    parts.push({
      text: `[Reference Image #${i + 1} — "${ref.name}" | Role: ${ref.role}]`,
    });
    parts.push({
      inlineData: {
        mimeType: ref.mimeType,
        data: ref.dataBase64,
      },
    });
  }
  parts.push({ text: promptText });
  return parts;
}

function extractGrounding(
  chunk: GenerateContentResponse,
  sourceMap: Map<string, GroundingSource>,
  querySet: Set<string>
): void {
  const meta = chunk.candidates?.[0]?.groundingMetadata;
  if (!meta) return;

  if (Array.isArray(meta.webSearchQueries)) {
    for (const q of meta.webSearchQueries) {
      if (typeof q === 'string' && q.trim()) {
        querySet.add(q.trim());
      }
    }
  }

  if (Array.isArray(meta.groundingChunks)) {
    for (const entry of meta.groundingChunks) {
      const uri = entry.web?.uri;
      if (uri && isSafeExternalUrl(uri) && !sourceMap.has(uri)) {
        const title = entry.web?.title?.trim() || new URL(uri).hostname;
        sourceMap.set(uri, { title: title.slice(0, 120), uri });
      }
    }
  }
}

async function runStreamingSynthesis(
  params: {
    model: GenerateRequestPayload['model'];
    aspectRatio: GenerateRequestPayload['aspectRatio'];
    seed: number;
    useInputAsBase: boolean;
    webSearch: boolean;
    speedMode: GenerateRequestPayload['speedMode'];
    promptText: string;
    references: GenerateRequestPayload['references'];
    fallbackTitle: string;
    cacheKey?: string;
    isRefinement: boolean;
  },
  emit: (event: ServerStreamEvent) => void,
  signal: AbortSignal
): Promise<void> {
  const startedAt = Date.now();

  if (params.cacheKey) {
    const hit = responseCache.get(params.cacheKey);
    if (hit) {
      emit({
        type: 'stage',
        stage: 'finalizing',
        message: 'Loaded exact seed match from fast cache',
        progress: 96,
      });
      emit({
        type: 'complete',
        result: {
          ...hit,
          durationMs: Math.max(8, Date.now() - startedAt),
          cached: true,
        },
      });
      return;
    }
  }

  const ai = getGeminiClient();
  if (!ai) {
    emit({
      type: 'error',
      status: 503,
      code: 'API_KEY_MISSING',
      message: 'GEMINI_API_KEY is not configured on the server. Add your free Gemini API key in Settings > Secrets (or in .env when running locally).',
    });
    return;
  }

  const { width, height } = getDimensions(params.aspectRatio);
  let effectiveSearch = getEffectiveWebSearch(params.model, params.webSearch);
  let searchNote: string | undefined;
  const thinkingLevel = resolveThinkingLevel(getThinkingLevelName(params.model, params.speedMode));
  const systemInstruction = buildSystemInstruction(params.useInputAsBase, width, height);
  const parts = buildContentParts(params.promptText, params.references);

  emit({
    type: 'stage',
    stage: effectiveSearch ? 'searching' : 'thinking',
    message: params.isRefinement
      ? `Locking seed ${params.seed} and applying surgical fix...`
      : effectiveSearch
      ? `Inspecting ${params.references.length > 0 ? `${params.references.length} reference(s)` : 'brief'} & searching Google...`
      : `Analyzing ${params.references.length > 0 ? `${params.references.length} reference(s)` : 'prompt'} at low latency...`,
    progress: 18,
  });

  const maxAttempts = 3;
  let lastError: unknown = null;

  for (let attempt = 1; attempt <= maxAttempts; attempt++) {
    if (signal.aborted) {
      emit({ type: 'error', status: 499, code: 'ABORTED', message: 'Generation canceled.' });
      return;
    }

    const config: Record<string, unknown> = {
      systemInstruction,
      seed: params.seed,
      thinkingConfig: {
        thinkingLevel,
      },
    };

    if (effectiveSearch) {
      config.tools = [{ googleSearch: {} }];
    }

    let fullText = '';
    const sourceMap = new Map<string, GroundingSource>();
    const querySet = new Set<string>();
    let announcedComposing = false;
    let announcedMeta = false;

    try {
      const stream = await ai.models.generateContentStream({
        model: params.model,
        contents: { parts },
        config,
      });

      for await (const chunk of stream) {
        if (signal.aborted) {
          emit({ type: 'error', status: 499, code: 'ABORTED', message: 'Generation canceled.' });
          return;
        }

        extractGrounding(chunk, sourceMap, querySet);

        const textDelta = chunk.text ?? '';
        if (textDelta) {
          fullText += textDelta;
        }

        if (!announcedMeta && fullText.includes('</META_JSON>')) {
          announcedMeta = true;
          const m = fullText.match(/<META_JSON>\s*([\s\S]*?)\s*<\/META_JSON>/i);
          if (m?.[1]) {
            try {
              const metaObj = JSON.parse(m[1]) as { title?: string; summary?: string; changeLog?: string };
              const note = metaObj.changeLog || metaObj.summary || metaObj.title;
              if (note) {
                emit({ type: 'thought', delta: note });
              }
            } catch {
              // ignore partial JSON parse errors
            }
          }
          emit({
            type: 'stage',
            stage: 'composing',
            message: params.isRefinement
              ? 'Patching targeted design layers...'
              : sourceMap.size > 0
              ? `Synthesizing artwork from ${sourceMap.size} web source${sourceMap.size === 1 ? '' : 's'}...`
              : 'Streaming vector geometry and lighting...',
            progress: 54,
          });
          announcedComposing = true;
        } else if (!announcedComposing && fullText.includes('<svg')) {
          announcedComposing = true;
          emit({
            type: 'stage',
            stage: 'composing',
            message: params.isRefinement
              ? 'Patching targeted design layers...'
              : 'Streaming vector geometry and lighting...',
            progress: 62,
          });
        } else if (announcedComposing && fullText.length % 1200 < textDelta.length + 1) {
          const dynamicProgress = Math.min(90, 56 + Math.round(fullText.length / 320));
          emit({
            type: 'stage',
            stage: 'composing',
            message: params.isRefinement
              ? `Preserving layout structure (${Math.round(fullText.length / 1024)} KB)...`
              : `Rendering layers & gradients (${Math.round(fullText.length / 1024)} KB)...`,
            progress: dynamicProgress,
          });
        }
      }

      emit({
        type: 'stage',
        stage: 'finalizing',
        message: 'Validating vector geometry & sanitizing output...',
        progress: 94,
      });

      const parsed = parseGeminiDesignOutput(fullText, width, height, params.fallbackTitle);
      const result: GeneratedDesignPayload = {
        title: parsed.title,
        summary: parsed.summary,
        changeLog: parsed.changeLog,
        svgCode: parsed.svgCode,
        baseFilter: params.useInputAsBase ? parsed.baseFilter : undefined,
        palette: parsed.palette,
        sources: Array.from(sourceMap.values()).slice(0, 8),
        searchQueries: Array.from(querySet).slice(0, 6),
        searchNote,
        seed: params.seed,
        model: params.model,
        durationMs: Math.max(120, Date.now() - startedAt),
        cached: false,
      };

      if (params.cacheKey && !searchNote) {
        setCache(params.cacheKey, result);
      }

      emit({ type: 'complete', result });
      return;
    } catch (err) {
      lastError = err;
      const errMsg = err instanceof Error ? err.message.toLowerCase() : String(err ?? '').toLowerCase();
      const isQuotaOrSearchDenied =
        effectiveSearch &&
        !fullText &&
        (errMsg.includes('429') ||
          errMsg.includes('resource_exhausted') ||
          errMsg.includes('quota') ||
          errMsg.includes('google_search'));

      if (isQuotaOrSearchDenied && attempt < maxAttempts && !signal.aborted) {
        effectiveSearch = false;
        searchNote =
          'Google Search grounding quota is unavailable on this free-tier API key; generated directly using Gemini without live web citations.';
        emit({
          type: 'stage',
          stage: 'thinking',
          message: 'Search quota unavailable on free key — generating directly with Gemini...',
          progress: 24,
        });
        continue;
      }

      if (attempt < maxAttempts && !fullText && isRetryableError(err) && !signal.aborted) {
        emit({
          type: 'stage',
          stage: 'preparing',
          message: 'Transient hiccup — retrying swiftly...',
          progress: 12,
        });
        await sleep(450 * attempt);
        continue;
      }
      break;
    }
  }

  const mapped = mapGeminiError(lastError);
  emit({
    type: 'error',
    status: mapped.status,
    code: mapped.code,
    message: mapped.message,
  });
}

export async function streamGenerateDesign(
  payload: GenerateRequestPayload,
  emit: (event: ServerStreamEvent) => void,
  signal: AbortSignal
): Promise<void> {
  const promptText = buildGenerationPrompt(payload);
  const cacheKey = buildGenerateCacheKey(payload);
  const fallbackTitle = payload.prompt.split(/\s+/).slice(0, 4).join(' ');

  await runStreamingSynthesis(
    {
      model: payload.model,
      aspectRatio: payload.aspectRatio,
      seed: payload.seed,
      useInputAsBase: payload.useInputAsBase,
      webSearch: payload.webSearch,
      speedMode: payload.speedMode,
      promptText,
      references: payload.references,
      fallbackTitle,
      cacheKey,
      isRefinement: false,
    },
    emit,
    signal
  );
}

export async function streamRefineDesign(
  payload: RefineRequestPayload,
  emit: (event: ServerStreamEvent) => void,
  signal: AbortSignal
): Promise<void> {
  const promptText = buildRefinementPrompt(payload);

  await runStreamingSynthesis(
    {
      model: payload.model,
      aspectRatio: payload.aspectRatio,
      seed: payload.seed,
      useInputAsBase: payload.useInputAsBase,
      webSearch: payload.webSearch,
      speedMode: payload.speedMode,
      promptText,
      references: payload.references,
      fallbackTitle: payload.previousTitle || 'Refined Design',
      isRefinement: true,
    },
    emit,
    signal
  );
}

export function isServerKeyConfigured(): boolean {
  return getGeminiClient() !== null;
}

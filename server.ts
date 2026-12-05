import 'dotenv/config';
import express, { type Request, type Response } from 'express';
import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';
import {
  isServerKeyConfigured,
  streamGenerateDesign,
  streamRefineDesign,
} from './server/gemini.ts';
import {
  MODEL_CATALOG,
  validateGenerateInput,
  validateRefineInput,
} from './src/utils/studioLogic.ts';
import type { ServerStreamEvent } from './src/types/studio.ts';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const PORT = Number(process.env.PORT) || 3000;
const IS_PROD = process.env.NODE_ENV === 'production';

// Lightweight sliding-window per-IP rate limiter for AI endpoints
const RATE_WINDOW_MS = 60_000;
const RATE_MAX_REQUESTS = 30;
const ipHits = new Map<string, number[]>();

function checkRateLimit(ip: string): boolean {
  const now = Date.now();
  const prev = ipHits.get(ip) ?? [];
  const recent = prev.filter((ts) => now - ts < RATE_WINDOW_MS);
  if (recent.length >= RATE_MAX_REQUESTS) {
    ipHits.set(ip, recent);
    return false;
  }
  recent.push(now);
  ipHits.set(ip, recent);
  if (ipHits.size > 2000) {
    for (const [k, v] of ipHits.entries()) {
      if (v.length === 0 || now - v[v.length - 1] > RATE_WINDOW_MS) {
        ipHits.delete(k);
      }
    }
  }
  return true;
}

function initSse(res: Response): (event: ServerStreamEvent) => void {
  res.status(200);
  res.setHeader('Content-Type', 'text/event-stream; charset=utf-8');
  res.setHeader('Cache-Control', 'no-cache, no-transform');
  res.setHeader('Connection', 'keep-alive');
  res.setHeader('X-Accel-Buffering', 'no');
  res.flushHeaders?.();

  return (event: ServerStreamEvent) => {
    if (res.writableEnded) return;
    res.write(`data: ${JSON.stringify(event)}\n\n`);
  };
}

async function startServer(): Promise<void> {
  const app = express();
  app.set('trust proxy', 1);

  // Baseline security headers (omitting X-Frame-Options so iframe preview works cleanly)
  app.use((_req, res, next) => {
    res.setHeader('X-Content-Type-Options', 'nosniff');
    res.setHeader('Referrer-Policy', 'strict-origin-when-cross-origin');
    next();
  });

  app.use(express.json({ limit: '24mb' }));

  app.get('/api/health', (_req: Request, res: Response) => {
    res.json({
      ok: true,
      configured: isServerKeyConfigured(),
      models: Object.values(MODEL_CATALOG),
    });
  });

  app.post('/api/generate', async (req: Request, res: Response) => {
    const clientIp = req.ip || 'unknown';
    if (!checkRateLimit(clientIp)) {
      res.status(429).json({
        code: 'RATE_LIMITED',
        message: 'Too many generation requests. Please pause a moment and try again.',
      });
      return;
    }

    const validated = validateGenerateInput(req.body);
    if (!validated.ok) {
      res.status(400).json({ code: 'INVALID_INPUT', message: validated.error });
      return;
    }

    const controller = new AbortController();
    res.on('close', () => {
      if (!res.writableEnded) controller.abort();
    });

    const emit = initSse(res);
    emit({
      type: 'stage',
      stage: 'preparing',
      message: 'Preparing reference payload...',
      progress: 8,
    });

    try {
      await streamGenerateDesign(validated.data, emit, controller.signal);
    } catch (err) {
      emit({
        type: 'error',
        status: 500,
        code: 'INTERNAL_ERROR',
        message: err instanceof Error ? err.message : 'Unexpected server error.',
      });
    } finally {
      if (!res.writableEnded) {
        res.end();
      }
    }
  });

  app.post('/api/refine', async (req: Request, res: Response) => {
    const clientIp = req.ip || 'unknown';
    if (!checkRateLimit(clientIp)) {
      res.status(429).json({
        code: 'RATE_LIMITED',
        message: 'Too many refinement requests. Please pause a moment and try again.',
      });
      return;
    }

    const validated = validateRefineInput(req.body);
    if (!validated.ok) {
      res.status(400).json({ code: 'INVALID_INPUT', message: validated.error });
      return;
    }

    const controller = new AbortController();
    res.on('close', () => {
      if (!res.writableEnded) controller.abort();
    });

    const emit = initSse(res);
    emit({
      type: 'stage',
      stage: 'preparing',
      message: `Locking seed ${validated.data.seed} and current layer tree...`,
      progress: 10,
    });

    try {
      await streamRefineDesign(validated.data, emit, controller.signal);
    } catch (err) {
      emit({
        type: 'error',
        status: 500,
        code: 'INTERNAL_ERROR',
        message: err instanceof Error ? err.message : 'Unexpected server error.',
      });
    } finally {
      if (!res.writableEnded) {
        res.end();
      }
    }
  });

  // Handle oversized JSON payloads cleanly
  app.use((err: unknown, _req: Request, res: Response, next: (e?: unknown) => void) => {
    if (
      err &&
      typeof err === 'object' &&
      'type' in err &&
      (err as { type?: string }).type === 'entity.too.large'
    ) {
      res.status(413).json({
        code: 'PAYLOAD_TOO_LARGE',
        message: 'Uploaded reference images exceed the maximum request size. Try fewer or smaller images.',
      });
      return;
    }
    next(err);
  });

  if (!IS_PROD) {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve(__dirname, 'dist');
    app.use(express.static(distDir, { maxAge: '1h' }));
    app.use((req: Request, res: Response, next) => {
      if (req.method !== 'GET' || req.path.startsWith('/api/')) {
        next();
        return;
      }
      const indexFile = path.join(distDir, 'index.html');
      if (fs.existsSync(indexFile)) {
        res.sendFile(indexFile);
      } else {
        res.status(404).send('Build output not found. Run npm run build first.');
      }
    });
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`FusionCanvas server running on http://localhost:${PORT}`);
  });
}

startServer().catch((err) => {
  console.error('Failed to start FusionCanvas server:', err);
  process.exit(1);
});

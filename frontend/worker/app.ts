import { Hono } from 'hono';
import { cors } from 'hono/cors';
import { secureHeaders } from 'hono/secure-headers';
import {
  ALLOWED_IMAGE_TYPES,
  MAX_AUDIO_BYTES,
  MAX_IMAGE_BYTES,
  getConfig,
} from './config';
import { checkDbHealth, createDbClient, type DbClient } from './db';
import { createAuthMiddleware, userIdOf } from './middleware/auth';
import { GeminiImageParsingService } from './services/imageParsing/GeminiImageParsingService';
import { MockImageParsingService } from './services/imageParsing/MockImageParsingService';
import type { ImageParsingService } from './services/imageParsing/types';
import { TextParserService } from './services/transaction/TextParserService';
import { TransactionService } from './services/transaction/TransactionService';
import {
  createTransactionSchema,
  parseTextSchema,
  updateTransactionSchema,
} from './services/transaction/types';
import { GeminiTranscriptionService } from './services/transcription/GeminiTranscriptionService';
import { MockTranscriptionService } from './services/transcription/MockTranscriptionService';
import type { TranscriptionService } from './services/transcription/types';
import type { AppEnv, WorkerBindings } from './types';
import { arrayBufferToBase64 } from './utils/base64';

export interface AppDeps {
  getDb?: ((env: WorkerBindings) => DbClient) | undefined;
  getTranscriptionService?: ((env: WorkerBindings) => TranscriptionService) | undefined;
  getImageParsingService?: ((env: WorkerBindings) => ImageParsingService) | undefined;
  verifyToken?: ((token: string, env: WorkerBindings) => Promise<string | undefined>) | undefined;
  skipEnsureProfile?: boolean | undefined;
}

function defaultTranscriptionService(env: WorkerBindings): TranscriptionService {
  const apiKey = env.GEMINI_API_KEY?.trim();
  if (apiKey) {
    return new GeminiTranscriptionService(apiKey, env.GEMINI_MODEL?.trim() || undefined);
  }
  console.warn(
    JSON.stringify({ message: 'GEMINI_API_KEY missing; falling back to MockTranscriptionService' })
  );
  return new MockTranscriptionService();
}

function defaultImageParsingService(env: WorkerBindings): ImageParsingService {
  const apiKey = env.GEMINI_API_KEY?.trim();
  if (apiKey) {
    return new GeminiImageParsingService(apiKey, env.GEMINI_MODEL?.trim() || undefined);
  }
  console.warn(
    JSON.stringify({ message: 'GEMINI_API_KEY missing; falling back to MockImageParsingService' })
  );
  return new MockImageParsingService();
}

export function createApp(deps: AppDeps = {}): Hono<AppEnv> {
  const app = new Hono<AppEnv>();

  const resolveDb = (env: WorkerBindings): DbClient =>
    deps.getDb ? deps.getDb(env) : createDbClient(env);

  const resolveTranscription = (env: WorkerBindings): TranscriptionService =>
    deps.getTranscriptionService
      ? deps.getTranscriptionService(env)
      : defaultTranscriptionService(env);

  const resolveImageParsing = (env: WorkerBindings): ImageParsingService =>
    deps.getImageParsingService
      ? deps.getImageParsingService(env)
      : defaultImageParsingService(env);

  app.use('/health', secureHeaders());
  app.use('/api/*', secureHeaders());

  app.use(
    '/api/*',
    cors({
      origin: (origin, c) => {
        if (!origin) return undefined;
        const reqOrigin = new URL(c.req.url).origin;
        if (origin === reqOrigin) return origin;
        const allowed = getConfig(c.env).corsOrigins;
        return allowed.includes(origin) ? origin : null;
      },
    })
  );

  // Health check (public)
  app.get('/health', async (c) => {
    try {
      const db = resolveDb(c.env);
      await checkDbHealth(db);
      return c.json({ status: 'ok', database: 'up', time: new Date().toISOString() }, 200);
    } catch (error: any) {
      return c.json(
        {
          status: 'degraded',
          database: 'down',
          message: error?.message || 'Database check failed',
        },
        503
      );
    }
  });

  // Everything under /api requires a valid Supabase access token.
  app.use(
    '/api/*',
    createAuthMiddleware({
      getDb: deps.getDb,
      verifyToken: deps.verifyToken,
      skipEnsureProfile: deps.skipEnsureProfile,
    })
  );

  // -------------------------------------------------------------
  // Voice & Text Parsing Endpoints
  // -------------------------------------------------------------

  app.post('/api/voice/parse', async (c) => {
    try {
      const body = await c.req.parseBody();
      const audio = body['audio'];
      if (!(audio instanceof Blob)) {
        return c.json({ error: 'No audio file uploaded' }, 400);
      }

      if (audio.size > MAX_AUDIO_BYTES) {
        return c.json(
          { error: 'File terlalu besar. Maksimal 10 MB untuk audio dan 8 MB untuk gambar.' },
          413
        );
      }

      const audioBase64 = arrayBufferToBase64(new Uint8Array(await audio.arrayBuffer()));
      const service = resolveTranscription(c.env);
      const result = await service.transcribe(audioBase64, audio.type || 'audio/webm');
      return c.json(result);
    } catch (error: any) {
      console.error(
        JSON.stringify({ message: 'Transcription error', error: error?.message || String(error) })
      );
      return c.json(
        { error: 'Transcription processing failed', message: error?.message },
        500
      );
    }
  });

  app.post('/api/text/parse', async (c) => {
    try {
      const rawBody = await c.req.json().catch(() => undefined);
      const parsedBody = parseTextSchema.safeParse(rawBody);
      if (!parsedBody.success) {
        return c.json(
          { error: 'Invalid input', details: parsedBody.error.format() },
          400
        );
      }

      const result = TextParserService.parse(parsedBody.data.text);
      return c.json(result);
    } catch (error: any) {
      console.error(
        JSON.stringify({ message: 'Text parsing error', error: error?.message || String(error) })
      );
      return c.json({ error: 'Text parsing failed' }, 500);
    }
  });

  app.post('/api/image/parse', async (c) => {
    try {
      const body = await c.req.parseBody();
      const image = body['image'];
      if (!(image instanceof Blob)) {
        return c.json({ error: 'No image file uploaded' }, 400);
      }

      if (!ALLOWED_IMAGE_TYPES.includes(image.type.toLowerCase())) {
        return c.json(
          { error: 'Format gambar tidak didukung. Gunakan PNG, JPEG, atau WebP.' },
          415
        );
      }

      if (image.size > MAX_IMAGE_BYTES) {
        return c.json(
          { error: 'File terlalu besar. Maksimal 10 MB untuk audio dan 8 MB untuk gambar.' },
          413
        );
      }

      const imageBase64 = arrayBufferToBase64(new Uint8Array(await image.arrayBuffer()));
      const service = resolveImageParsing(c.env);
      const result = await service.parseImage(imageBase64, image.type);
      return c.json(result);
    } catch (error: any) {
      console.error(
        JSON.stringify({
          message: 'Screenshot parsing error',
          error: error?.message || String(error),
        })
      );
      return c.json(
        { error: 'Screenshot processing failed', message: error?.message },
        500
      );
    }
  });

  // -------------------------------------------------------------
  // Transaction CRUD Endpoints
  // -------------------------------------------------------------

  app.post('/api/transactions', async (c) => {
    try {
      const userId = userIdOf(c);
      const rawBody = await c.req.json().catch(() => undefined);
      const validation = createTransactionSchema.safeParse(rawBody);

      if (!validation.success) {
        return c.json(
          {
            error: 'Validation failed',
            details: validation.error.issues.map((issue) => issue.message).join(', '),
          },
          400
        );
      }

      const db = resolveDb(c.env);
      const result = await TransactionService.create(db, userId, validation.data);
      return c.json(result, 201);
    } catch (error: any) {
      console.error(
        JSON.stringify({
          message: 'Create transaction error',
          error: error?.message || String(error),
        })
      );
      if (error?.code === 'POSSIBLE_DUPLICATE') {
        return c.json(
          {
            code: error.code,
            message: error.message,
            isWarning: true,
          },
          409
        );
      }
      return c.json({ error: error?.message || 'Failed to create transaction' }, 500);
    }
  });

  app.get('/api/transactions', async (c) => {
    try {
      const userId = userIdOf(c);
      const { month, type, limit, offset } = c.req.query();
      const db = resolveDb(c.env);

      const list = await TransactionService.list(db, userId, {
        month,
        type: type as 'INCOME' | 'EXPENSE' | undefined,
        limit: limit ? parseInt(limit, 10) : undefined,
        offset: offset ? parseInt(offset, 10) : undefined,
      });

      return c.json(list);
    } catch (error: any) {
      console.error(
        JSON.stringify({
          message: 'List transactions error',
          error: error?.message || String(error),
        })
      );
      return c.json({ error: 'Failed to retrieve transactions' }, 500);
    }
  });

  app.get('/api/transactions/recent', async (c) => {
    try {
      const userId = userIdOf(c);
      const db = resolveDb(c.env);
      const recent = await TransactionService.getRecent(db, userId);
      return c.json(recent);
    } catch (error: any) {
      console.error(
        JSON.stringify({
          message: 'Recent transactions error',
          error: error?.message || String(error),
        })
      );
      return c.json({ error: 'Failed to retrieve recent transactions' }, 500);
    }
  });

  app.get('/api/summary', async (c) => {
    try {
      const userId = userIdOf(c);
      const month = c.req.query('month');
      const db = resolveDb(c.env);

      const summary = await TransactionService.getSummary(db, userId, month);
      return c.json(summary);
    } catch (error: any) {
      console.error(
        JSON.stringify({
          message: 'Summary calculation error',
          error: error?.message || String(error),
        })
      );
      return c.json({ error: 'Failed to retrieve summary' }, 500);
    }
  });

  app.patch('/api/transactions/:id', async (c) => {
    try {
      const userId = userIdOf(c);
      const id = c.req.param('id');
      const rawBody = await c.req.json().catch(() => undefined);
      const validation = updateTransactionSchema.safeParse(rawBody);

      if (!validation.success) {
        return c.json(
          {
            error: 'Validation failed',
            details: validation.error.issues.map((issue) => issue.message).join(', '),
          },
          400
        );
      }

      const db = resolveDb(c.env);
      const updated = await TransactionService.update(db, userId, id, validation.data);
      return c.json(updated);
    } catch (error: any) {
      console.error(
        JSON.stringify({
          message: 'Update transaction error',
          error: error?.message || String(error),
        })
      );
      if (error?.statusCode === 409) {
        return c.json({ code: error.code, message: error.message }, 409);
      }
      if (error?.statusCode === 404) {
        return c.json({ error: error.message }, 404);
      }
      return c.json({ error: error?.message || 'Failed to update transaction' }, 500);
    }
  });

  app.delete('/api/transactions/:id', async (c) => {
    try {
      const userId = userIdOf(c);
      const id = c.req.param('id');
      const db = resolveDb(c.env);

      const deleted = await TransactionService.delete(db, userId, id);
      return c.json({ message: 'Transaction deleted successfully', transaction: deleted });
    } catch (error: any) {
      console.error(
        JSON.stringify({
          message: 'Delete transaction error',
          error: error?.message || String(error),
        })
      );
      if (error?.statusCode === 404) {
        return c.json({ error: error.message }, 404);
      }
      return c.json({ error: error?.message || 'Failed to delete transaction' }, 500);
    }
  });

  app.post('/api/transactions/:id/restore', async (c) => {
    try {
      const userId = userIdOf(c);
      const id = c.req.param('id');
      const db = resolveDb(c.env);

      const restored = await TransactionService.restore(db, userId, id);
      return c.json({ message: 'Transaction restored successfully', transaction: restored });
    } catch (error: any) {
      console.error(
        JSON.stringify({
          message: 'Restore transaction error',
          error: error?.message || String(error),
        })
      );
      if (error?.statusCode === 404) {
        return c.json({ error: error.message }, 404);
      }
      return c.json({ error: error?.message || 'Failed to restore transaction' }, 500);
    }
  });

  app.all('/api/*', (c) => c.json({ error: 'Endpoint tidak ditemukan.' }, 404));

  app.onError((err, c) => {
    console.error(
      JSON.stringify({
        message: 'Unhandled error',
        path: c.req.path,
        error: err instanceof Error ? err.message : String(err),
      })
    );
    return c.json({ error: 'Terjadi kesalahan pada server.' }, 500);
  });

  return app;
}

export const app = createApp();

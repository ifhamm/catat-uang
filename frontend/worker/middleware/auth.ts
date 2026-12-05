import type { Context, MiddlewareHandler } from 'hono';
import { createRemoteJWKSet, jwtVerify } from 'jose';
import { getConfig } from '../config';
import { createDbClient, ensureProfile, type DbClient } from '../db';
import type { AppEnv, WorkerBindings } from '../types';

type AuthMode = 'asymmetric' | 'symmetric';

interface CachedAuthResolver {
  mode: AuthMode;
  jwks: ReturnType<typeof createRemoteJWKSet> | null;
}

export interface AuthMiddlewareOptions {
  getDb?: ((env: WorkerBindings) => DbClient) | undefined;
  verifyToken?: ((token: string, env: WorkerBindings) => Promise<string | undefined>) | undefined;
  skipEnsureProfile?: boolean | undefined;
}

/**
 * Reads the authenticated user id out of a Hono request context.
 * Handlers only run behind `requireAuth`, so a missing value is a programming error.
 */
export function userIdOf(c: Context<AppEnv>): string {
  const userId = c.get('userId');
  if (!userId) {
    throw new Error('Missing authenticated user — requireAuth must run before this handler.');
  }
  return userId;
}

async function resolveAuthMode(supabaseUrl: string): Promise<CachedAuthResolver> {
  const issuer = `${supabaseUrl}/auth/v1`;
  const jwksUri = `${issuer}/.well-known/jwks.json`;

  try {
    const res = await fetch(jwksUri, { signal: AbortSignal.timeout(10_000) });
    if (!res.ok) throw new Error(`HTTP ${res.status}`);

    const body = (await res.json()) as { keys?: unknown[] };
    const keyCount = Array.isArray(body.keys) ? body.keys.length : 0;

    if (keyCount > 0) {
      return {
        mode: 'asymmetric',
        jwks: createRemoteJWKSet(new URL(jwksUri)),
      };
    }

    console.warn(
      JSON.stringify({
        message: 'Auth ready: no asymmetric signing keys found — falling back to Supabase Auth server validation.',
      })
    );
    return { mode: 'symmetric', jwks: null };
  } catch (err) {
    console.warn(
      JSON.stringify({
        message: 'Auth ready: JWKS preflight failed — falling back to Supabase Auth server validation.',
        error: err instanceof Error ? err.message : String(err),
      })
    );
    return { mode: 'symmetric', jwks: null };
  }
}

async function verifyViaJwks(
  token: string,
  issuer: string,
  jwks: ReturnType<typeof createRemoteJWKSet>
): Promise<string | undefined> {
  const { payload } = await jwtVerify(token, jwks, {
    algorithms: ['RS256', 'RS384', 'RS512', 'ES256', 'ES384', 'ES512'],
    issuer,
    audience: 'authenticated',
  });

  return typeof payload.sub === 'string' ? payload.sub : undefined;
}

async function verifyViaAuthServer(
  token: string,
  issuer: string,
  supabaseKey: string
): Promise<string | undefined> {
  const res = await fetch(`${issuer}/user`, {
    headers: {
      apikey: supabaseKey,
      Authorization: `Bearer ${token}`,
    },
    signal: AbortSignal.timeout(10_000),
  });

  if (!res.ok) throw new Error(`Auth server rejected token (HTTP ${res.status})`);

  const user = (await res.json()) as { id?: string };
  return user.id;
}

/**
 * Hono middleware that requires a valid Supabase access token and stores `userId` via `c.set()`.
 */
export function createAuthMiddleware(
  options: AuthMiddlewareOptions = {}
): MiddlewareHandler<AppEnv> {
  const resolverCache = new Map<string, CachedAuthResolver>();
  const knownProfiles = new Set<string>();

  return async (c, next) => {
    const header = c.req.header('authorization') || '';
    const token = header.startsWith('Bearer ') ? header.slice(7).trim() : '';

    if (!token) {
      return c.json(
        { error: 'Unauthorized', message: 'Token autentikasi tidak ditemukan.' },
        401
      );
    }

    try {
      let userId: string | undefined;

      if (options.verifyToken) {
        userId = await options.verifyToken(token, c.env);
      } else {
        const { supabaseUrl, supabaseKey } = getConfig(c.env);
        if (!supabaseUrl) {
          throw new Error(
            'SUPABASE_URL is not configured. Set SUPABASE_URL (or DATABASE_URL) in the environment.'
          );
        }

        const issuer = `${supabaseUrl}/auth/v1`;
        let resolver = resolverCache.get(supabaseUrl);
        if (!resolver) {
          resolver = await resolveAuthMode(supabaseUrl);
          resolverCache.set(supabaseUrl, resolver);
        }

        userId =
          resolver.mode === 'asymmetric' && resolver.jwks
            ? await verifyViaJwks(token, issuer, resolver.jwks)
            : await verifyViaAuthServer(token, issuer, supabaseKey);
      }

      if (!userId) {
        return c.json({ error: 'Unauthorized', message: 'Token tidak valid.' }, 401);
      }

      c.set('userId', userId);

      if (!options.skipEnsureProfile && !knownProfiles.has(userId)) {
        try {
          const db = options.getDb ? options.getDb(c.env) : createDbClient(c.env);
          await ensureProfile(db, userId);
          knownProfiles.add(userId);
        } catch (err) {
          console.warn(
            JSON.stringify({
              message: `Failed to ensure profile for ${userId}`,
              error: err instanceof Error ? err.message : String(err),
            })
          );
        }
      }

      await next();
    } catch (err) {
      console.warn(
        JSON.stringify({
          message: 'Auth rejected',
          error: err instanceof Error ? err.message : String(err),
        })
      );
      return c.json(
        { error: 'Unauthorized', message: 'Sesi tidak valid atau sudah kedaluwarsa.' },
        401
      );
    }
  };
}

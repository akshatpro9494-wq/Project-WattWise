import express from 'express';
import bundledFirebaseConfig from '../../firebase-applet-config.json' with { type: "json" };
import { aiAnalyzeRequestSchema } from '../engine/aiValidation.js';
import {
  getPublicAiStatus,
  readAiServerConfig,
  runProviderAiAnalysis,
} from './aiAdapter.js';
import { createServerRateLimiter, type AsyncRateLimiter } from './rateLimit.js';

export interface FirebasePublicConfig {
  projectId: string;
  apiKey: string;
  firestoreDatabaseId: string;
}

/**
 * Loads non-secret Firebase public web configuration with zero local filesystem I/O,
 * making the Express app safe across both long-running Cloud Run servers and Vercel
 * serverless functions. Optional server env overrides take precedence over the bundled file.
 */
export function resolveFirebasePublicConfig(
  env: Record<string, string | undefined> = process.env
): FirebasePublicConfig | null {
  const raw = bundledFirebaseConfig as Partial<FirebasePublicConfig>;
  const projectId = (env.FIREBASE_PROJECT_ID || env.VITE_FIREBASE_PROJECT_ID || raw.projectId || '').trim();
  const apiKey = (env.FIREBASE_API_KEY || env.VITE_FIREBASE_API_KEY || raw.apiKey || '').trim();
  const firestoreDatabaseId = (
    env.FIREBASE_DATABASE_ID ||
    env.VITE_FIREBASE_DATABASE_ID ||
    raw.firestoreDatabaseId ||
    '(default)'
  ).trim();

  if (!projectId || !apiKey) return null;
  return { projectId, apiKey, firestoreDatabaseId };
}

async function verifyFirebaseIdToken(
  idToken: string,
  fbConfig: FirebasePublicConfig,
  fetchImpl: typeof fetch = fetch
): Promise<{ uid: string; emailVerified: boolean } | null> {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 8_000);
  try {
    const res = await fetchImpl(
      `https://identitytoolkit.googleapis.com/v1/accounts:lookup?key=${encodeURIComponent(fbConfig.apiKey)}`,
      {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ idToken }),
        redirect: 'manual',
        signal: controller.signal,
      }
    );
    if (!res.ok) return null;
    const data = (await res.json()) as {
      users?: Array<{ localId?: string; emailVerified?: boolean; disabled?: boolean }>;
    };
    const user = data.users?.[0];
    if (!user?.localId || user.disabled) return null;
    return { uid: user.localId, emailVerified: user.emailVerified === true };
  } catch {
    return null;
  } finally {
    clearTimeout(timer);
  }
}

async function verifyWorkspaceMembership(
  idToken: string,
  siteId: string,
  uid: string,
  fbConfig: FirebasePublicConfig,
  fetchImpl: typeof fetch = fetch
): Promise<boolean> {
  const dbId = encodeURIComponent(fbConfig.firestoreDatabaseId || '(default)');
  const safeSiteId = encodeURIComponent(siteId);
  const safeUid = encodeURIComponent(uid);
  const url = `https://firestore.googleapis.com/v1/projects/${encodeURIComponent(fbConfig.projectId)}/databases/${dbId}/documents/sites/${safeSiteId}/members/${safeUid}`;

  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 8_000);
  try {
    const res = await fetchImpl(url, {
      method: 'GET',
      headers: { Authorization: `Bearer ${idToken}` },
      redirect: 'manual',
      signal: controller.signal,
    });
    if (!res.ok) return false;
    const doc = (await res.json()) as {
      fields?: { role?: { stringValue?: string } };
    };
    const role = doc.fields?.role?.stringValue;
    return role === 'owner' || role === 'admin' || role === 'member' || role === 'viewer';
  } catch {
    return false;
  } finally {
    clearTimeout(timer);
  }
}

export interface CreateApiAppOptions {
  env?: Record<string, string | undefined>;
  rateLimiter?: AsyncRateLimiter;
  fetchImpl?: typeof fetch;
}

/**
 * Shared Express application factory used by:
 * - /server.ts (AI Studio dev & Google Cloud Run production server)
 * - /api/index.ts (Vercel Node.js serverless function)
 */
export function createApiApp(options: CreateApiAppOptions = {}): express.Express {
  const env = options.env ?? process.env;
  const fetchImpl = options.fetchImpl ?? fetch;
  const rateLimiter = options.rateLimiter ?? createServerRateLimiter(env, 60_000, fetchImpl);
  const fbConfig = resolveFirebasePublicConfig(env);
  const app = express();

  app.disable('x-powered-by');
  app.set('trust proxy', 1);

  // Baseline security headers (intentionally omits X-Frame-Options: DENY for AI Studio iframe preview)
  app.use((req, res, next) => {
    res.setHeader('X-Content-Type-Options', 'nosniff');
    res.setHeader('Referrer-Policy', 'strict-origin-when-cross-origin');
    res.setHeader('Permissions-Policy', 'camera=(), microphone=(), geolocation=()');
    if (
      env.NODE_ENV === 'production' &&
      (req.secure || req.headers['x-forwarded-proto'] === 'https')
    ) {
      res.setHeader('Strict-Transport-Security', 'max-age=31536000; includeSubDomains');
    }
    next();
  });

  app.use(express.json({ limit: '32kb' }));

  // Handle oversized / malformed JSON safely without leaking stack traces
  app.use(
    (
      err: { status?: number; type?: string },
      _req: express.Request,
      res: express.Response,
      next: express.NextFunction
    ) => {
      if (err && (err.status === 400 || err.status === 413 || err.type === 'entity.too.large')) {
        res.status(err.status ?? 400).json({
          ok: false,
          code: 'INVALID_REQUEST',
          error:
            err.status === 413
              ? 'Request payload exceeds the 32 KB limit.'
              : 'Request body must be valid JSON.',
        });
        return;
      }
      next(err);
    }
  );

  // Lightweight non-secret health probe for Cloud Run & Vercel monitoring
  app.get('/api/health', (_req, res) => {
    res.setHeader('Cache-Control', 'no-store');
    res.json({ ok: true, service: 'WattWise', version: '1.0.0' });
  });

  // Public non-secret AI status endpoint (never exposes keys, endpoints, or internal errors)
  app.get('/api/ai/status', (_req, res) => {
    const config = readAiServerConfig(env);
    res.setHeader('Cache-Control', 'no-store');
    res.json(getPublicAiStatus(config, rateLimiter.backend));
  });

  // Authenticated, workspace-authorized, rate-limited optional external AI endpoint
  app.post('/api/ai/analyze', async (req, res) => {
    res.setHeader('Cache-Control', 'no-store');

    // 1. Require Firebase Bearer token (blocks anonymous demo users)
    const authHeader = req.headers.authorization;
    if (!authHeader || !authHeader.startsWith('Bearer ')) {
      res.status(401).json({
        ok: false,
        code: 'UNAUTHENTICATED',
        error:
          'Sign in with a verified account and open a saved workspace to use optional AI explanations. Anonymous demo mode uses deterministic analysis only.',
      });
      return;
    }
    const idToken = authHeader.slice(7).trim();
    if (!idToken || idToken.length > 8192) {
      res.status(401).json({
        ok: false,
        code: 'UNAUTHENTICATED',
        error: 'Invalid authentication token.',
      });
      return;
    }

    if (!fbConfig) {
      res.status(503).json({
        ok: false,
        code: 'AI_NOT_CONFIGURED',
        error: 'Firebase authentication configuration is unavailable on this server.',
      });
      return;
    }

    // 2. Validate structured request payload before contacting upstream services
    const parsedReq = aiAnalyzeRequestSchema.safeParse(req.body);
    if (!parsedReq.success) {
      res.status(400).json({
        ok: false,
        code: 'INVALID_REQUEST',
        error: 'Invalid analysis request payload.',
      });
      return;
    }
    const { siteId, task, language, payload } = parsedReq.data;

    // 3. Verify Firebase ID token & email_verified status
    const identity = await verifyFirebaseIdToken(idToken, fbConfig, fetchImpl);
    if (!identity) {
      res.status(401).json({
        ok: false,
        code: 'UNAUTHENTICATED',
        error: 'Your session token could not be verified. Please sign in again.',
      });
      return;
    }
    if (!identity.emailVerified) {
      res.status(403).json({
        ok: false,
        code: 'FORBIDDEN',
        error: 'Verify your email address before requesting external AI explanations.',
      });
      return;
    }

    // 4. Verify workspace membership authoritatively via Firestore REST with caller's token
    const isMember = await verifyWorkspaceMembership(
      idToken,
      siteId,
      identity.uid,
      fbConfig,
      fetchImpl
    );
    if (!isMember) {
      res.status(403).json({
        ok: false,
        code: 'FORBIDDEN',
        error: 'You do not have access to this workspace.',
      });
      return;
    }

    // 5. Enforce per-user and per-workspace rate limits (distributed when Redis is configured)
    const config = readAiServerConfig(env);
    const userLimit = await rateLimiter.check(`user:${identity.uid}`, config.maxRequestsPerMinute);
    if (!userLimit.allowed) {
      res.setHeader('Retry-After', String(userLimit.retryAfterSeconds));
      res.status(429).json({
        ok: false,
        code: 'RATE_LIMITED',
        retryAfterSeconds: userLimit.retryAfterSeconds,
        error: `Rate limit reached. Please wait ${userLimit.retryAfterSeconds}s before requesting another AI explanation.`,
      });
      return;
    }

    const siteLimit = await rateLimiter.check(
      `site:${siteId}`,
      config.maxRequestsPerMinute * 2
    );
    if (!siteLimit.allowed) {
      res.setHeader('Retry-After', String(siteLimit.retryAfterSeconds));
      res.status(429).json({
        ok: false,
        code: 'RATE_LIMITED',
        retryAfterSeconds: siteLimit.retryAfterSeconds,
        error: `Workspace AI request limit reached. Please wait ${siteLimit.retryAfterSeconds}s.`,
      });
      return;
    }

    // 6. Execute provider-independent AI adapter (returns 503 cleanly when unconfigured)
    const outcome = await runProviderAiAnalysis({
      config,
      task,
      language,
      payload,
      fetchImpl: options.fetchImpl,
    });
    res.status(outcome.status).json(outcome.body);
  });

  // Consistent JSON 404 for unknown API paths (never falls through to SPA HTML)
  app.use('/api', (_req, res) => {
    res.setHeader('Cache-Control', 'no-store');
    res.status(404).json({
      ok: false,
      code: 'NOT_FOUND',
      error: 'API endpoint not found.',
    });
  });

  return app;
}

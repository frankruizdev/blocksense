import path from 'node:path';
import { fileURLToPath } from 'node:url';
import cors from 'cors';
import express, { type NextFunction, type Request, type Response } from 'express';
import helmet from 'helmet';
import { PRESETS } from '../../shared/presets.js';
import type { AuditRequest, PatchApplyRequest } from '../../shared/types.js';
import {
  createAnthropicClient,
  buildHaikuPrompt,
  parseHaikuIssues,
  type AnthropicClient,
} from './anthropic.js';
import {
  auditDeterministic,
  buildAuditResponse,
  demoAudit,
  markupByteLength,
  MAX_MARKUP_BYTES,
} from './auditor.js';
import { buildDemoAiIssues } from './demo-patches.js';
import { applyIssuePatches } from './patcher.js';
import { LiveCallRateLimiter } from './rate-limit.js';

const here = path.dirname(fileURLToPath(import.meta.url));

export interface AppOptions {
  anthropic?: AnthropicClient;
  rateLimiter?: LiveCallRateLimiter;
  serverApiKey?: string;
  staticDir?: string;
}

function allowedOrigins(): string[] {
  const origins = [
    'http://localhost:3000',
    'http://localhost:5173',
    'http://127.0.0.1:3000',
    'http://127.0.0.1:5173',
    'https://blocksense.onrender.com',
  ];
  if (process.env.RENDER_EXTERNAL_URL) {
    origins.push(process.env.RENDER_EXTERNAL_URL.replace(/\/$/, ''));
  }
  if (process.env.CORS_ORIGIN) {
    origins.push(process.env.CORS_ORIGIN);
  }
  return origins;
}

function clientIp(req: Request): string {
  const forwarded = req.headers['x-forwarded-for'];
  if (typeof forwarded === 'string' && forwarded.trim()) {
    return forwarded.split(',')[0]?.trim() || req.ip || 'unknown';
  }
  return req.ip || 'unknown';
}

function readByok(req: Request): string | undefined {
  const header = req.headers['x-anthropic-api-key'];
  if (typeof header === 'string' && header.trim()) {
    return header.trim();
  }
  return undefined;
}

function isAuditRequest(body: unknown): body is AuditRequest {
  if (!body || typeof body !== 'object') {
    return false;
  }
  const value = body as Record<string, unknown>;
  return typeof value.markup === 'string' && (value.mode === 'demo' || value.mode === 'live-ai');
}

function isPatchRequest(body: unknown): body is PatchApplyRequest {
  if (!body || typeof body !== 'object') {
    return false;
  }
  const value = body as Record<string, unknown>;
  return typeof value.markup === 'string' && Array.isArray(value.issueIds) && value.issueIds.every((id) => typeof id === 'string');
}

export function createApp(options: AppOptions = {}) {
  const app = express();
  const anthropic = options.anthropic ?? createAnthropicClient();
  const rateLimiter = options.rateLimiter ?? new LiveCallRateLimiter();
  const serverApiKey = options.serverApiKey ?? process.env.ANTHROPIC_API_KEY ?? '';
  const staticDir = options.staticDir ?? path.resolve(here, '../../../dist');

  app.disable('x-powered-by');
  app.set('trust proxy', 1);
  app.use(helmet());
  app.use(
    cors({
      origin(origin, callback) {
        if (!origin || allowedOrigins().includes(origin)) {
          callback(null, true);
          return;
        }
        callback(new Error('Origin not allowed'));
      },
    }),
  );
  app.use(express.json({ limit: '32kb' }));

  app.get('/api/health', (_req, res) => {
    res.json({
      status: 'ok',
      aiAvailable: Boolean(serverApiKey),
      dailyCapRemaining: rateLimiter.remainingDay(),
    });
  });

  app.post('/api/audit', async (req, res) => {
    if (!isAuditRequest(req.body)) {
      res.status(400).json({ error: 'Request must include markup and mode.' });
      return;
    }

    const request = req.body;
    if (markupByteLength(request.markup) > MAX_MARKUP_BYTES) {
      res.status(413).json({ error: 'Markup exceeds the 25KB limit.' });
      return;
    }

    if (request.mode === 'demo') {
      res.json(demoAudit(request));
      return;
    }

    const byok = readByok(req);
    const ip = clientIp(req);
    let remainingHour: number | undefined;

    if (!byok) {
      const limit = rateLimiter.snapshot(ip);
      remainingHour = limit.remainingHour;
      if (!limit.allowed) {
        res.status(429).json({
          error: 'Demo live-AI limit reached for this hour. Stage 1 deterministic checks still run live—switch to Instant Demo Mode or enter your own Anthropic API key to run additional live audits.',
          remainingLiveCallsHour: limit.remainingHour,
        });
        return;
      }
    }

    const apiKey = byok ?? serverApiKey;
    if (!apiKey) {
      res.status(503).json({ error: 'Live AI is unavailable because no Anthropic API key is configured.' });
      return;
    }

    try {
      const deterministic = auditDeterministic(request.markup);
      const prompt = buildHaikuPrompt(request.markup, deterministic.issues);
      const completion = await anthropic.createMessage(apiKey, prompt);
      const haikuIssues = parseHaikuIssues(completion.content, request.markup);
      if (!haikuIssues) {
        res.status(502).json({
          error: 'The AI response did not pass block-patch schema validation, so nothing was changed. Stage 1 deterministic findings remain active.',
        });
        return;
      }

      if (!byok) {
        const consumed = rateLimiter.consume(ip);
        remainingHour = consumed.remainingHour;
      }

      res.json(buildAuditResponse(request, haikuIssues, byok ? 'byok' : 'live-ai', remainingHour));
    } catch {
      res.status(502).json({ error: 'Live AI audit failed. Stage 1 deterministic findings remain available in Instant Demo Mode.' });
    }
  });

  app.post('/api/patch', (req, res) => {
    if (!isPatchRequest(req.body)) {
      res.status(400).json({ error: 'Request must include markup and issueIds.' });
      return;
    }
    if (markupByteLength(req.body.markup) > MAX_MARKUP_BYTES) {
      res.status(413).json({ error: 'Markup exceeds the 25KB limit.' });
      return;
    }

    const markup = req.body.markup;
    const deterministic = auditDeterministic(markup).issues;
    const demoIssues = PRESETS.flatMap((preset) =>
      preset.markup.trim() === markup.trim() ? buildDemoAiIssues(preset.id, markup) : [],
    );
    res.json(applyIssuePatches(markup, [...deterministic, ...demoIssues], req.body.issueIds));
  });

  app.use(express.static(staticDir));
  app.get(/^(?!\/api\/).*/, (_req, res, next) => {
    res.sendFile(path.join(staticDir, 'index.html'), (error) => {
      if (error) {
        next();
      }
    });
  });

  app.use((error: Error, _req: Request, res: Response, _next: NextFunction) => {
    if (error.message === 'Origin not allowed') {
      res.status(403).json({ error: 'Origin not allowed' });
      return;
    }
    res.status(400).json({ error: 'Invalid request.' });
  });

  return app;
}

import { describe, expect, it, vi } from 'vitest';
import { PRESETS } from '../../shared/presets.js';
import type { AnthropicClient } from '../src/anthropic.js';
import { createByokRateLimiter, LiveCallRateLimiter } from '../src/rate-limit.js';
import { flattenBlocks, parseBlocks } from '../src/parser.js';
import { withServer } from './helpers.js';

const VALID_BYOK = 'sk-ant-test-byok-key-1234567890';

function validHaikuJson(markup: string): string {
  const block = flattenBlocks(parseBlocks(markup)).find((item) => item.name === 'core/paragraph');
  return JSON.stringify({
    issues: [
      {
        id: 'live-intro',
        blockIndex: block?.index,
        blockName: 'core/paragraph',
        severity: 'info',
        category: 'seo',
        rule: 'ai-clarify-intro',
        title: 'Clarify the opening',
        explanation: 'Name the problem in the first paragraph.',
        originalMarkup: block?.originalMarkup,
        patchedMarkup: block?.originalMarkup,
        autoFixable: true,
      },
    ],
  });
}

function delayedClient(impl: AnthropicClient['createMessage']): AnthropicClient {
  return { createMessage: vi.fn(impl) };
}

async function postAudit(
  baseUrl: string,
  markup: string,
  headers: Record<string, string> = {},
): Promise<Response> {
  return fetch(`${baseUrl}/api/audit`, {
    method: 'POST',
    headers: { 'content-type': 'application/json', ...headers },
    body: JSON.stringify({ markup, mode: 'live-ai' }),
  });
}

describe('sandbox security hardening', () => {
  it('lets only five concurrent live-ai calls from one ip reach the mock', async () => {
    const markup = PRESETS[0]?.markup ?? '';
    const anthropic = delayedClient(async () => {
      await new Promise((resolve) => setTimeout(resolve, 40));
      return { content: validHaikuJson(markup) };
    });
    await withServer({ anthropic, serverApiKey: 'server-key', rateLimiter: new LiveCallRateLimiter() }, async (baseUrl) => {
      const responses = await Promise.all(Array.from({ length: 20 }, () => postAudit(baseUrl, markup)));
      const statuses = responses.map((response) => response.status);
      expect(statuses.filter((status) => status === 200)).toHaveLength(5);
      expect(statuses.filter((status) => status === 429)).toHaveLength(15);
      expect(anthropic.createMessage).toHaveBeenCalledTimes(5);
    });
  });

  it('counts invalid upstream schema against the hourly quota', async () => {
    const markup = PRESETS[0]?.markup ?? '';
    const anthropic = delayedClient(async () => ({ content: '{"nope":true}' }));
    await withServer({ anthropic, serverApiKey: 'server-key', rateLimiter: new LiveCallRateLimiter() }, async (baseUrl) => {
      for (let i = 0; i < 5; i += 1) {
        const response = await postAudit(baseUrl, markup);
        expect(response.status).toBe(502);
      }
      const blocked = await postAudit(baseUrl, markup);
      expect(blocked.status).toBe(429);
      expect(anthropic.createMessage).toHaveBeenCalledTimes(5);
    });
  });

  it('counts thrown upstream errors against the hourly quota', async () => {
    const markup = PRESETS[0]?.markup ?? '';
    const anthropic = delayedClient(async () => {
      throw new Error('upstream failed');
    });
    await withServer({ anthropic, serverApiKey: 'server-key', rateLimiter: new LiveCallRateLimiter() }, async (baseUrl) => {
      for (let i = 0; i < 5; i += 1) {
        const response = await postAudit(baseUrl, markup);
        expect(response.status).toBe(502);
      }
      const blocked = await postAudit(baseUrl, markup);
      expect(blocked.status).toBe(429);
      expect(anthropic.createMessage).toHaveBeenCalledTimes(5);
    });
  });

  it('ignores spoofed x-forwarded-for values from the same direct connection', async () => {
    const markup = PRESETS[0]?.markup ?? '';
    const anthropic = delayedClient(async () => ({ content: validHaikuJson(markup) }));
    await withServer({ anthropic, serverApiKey: 'server-key', rateLimiter: new LiveCallRateLimiter() }, async (baseUrl) => {
      for (let i = 0; i < 5; i += 1) {
        const response = await postAudit(baseUrl, markup, { 'X-Forwarded-For': `203.0.113.${i}` });
        expect(response.status).toBe(200);
      }
      for (let i = 5; i < 8; i += 1) {
        const response = await postAudit(baseUrl, markup, { 'X-Forwarded-For': `198.51.100.${i}` });
        expect(response.status).toBe(429);
      }
      expect(anthropic.createMessage).toHaveBeenCalledTimes(5);
    });
  });

  it('rejects a malformed byok header without calling the mock', async () => {
    const markup = PRESETS[0]?.markup ?? '';
    const anthropic = delayedClient(async () => ({ content: validHaikuJson(markup) }));
    await withServer({ anthropic, serverApiKey: 'server-key' }, async (baseUrl) => {
      const response = await postAudit(baseUrl, markup, { 'X-Anthropic-Api-Key': 'not-a-valid-key' });
      const body = await response.json();
      expect(response.status).toBe(400);
      expect(JSON.stringify(body)).not.toContain('not-a-valid-key');
      expect(anthropic.createMessage).not.toHaveBeenCalled();
    });
  });

  it('limits byok live-ai calls to twenty per ip per hour', async () => {
    const markup = PRESETS[0]?.markup ?? '';
    const anthropic = delayedClient(async () => ({ content: validHaikuJson(markup) }));
    await withServer(
      { anthropic, serverApiKey: '', byokRateLimiter: createByokRateLimiter() },
      async (baseUrl) => {
        for (let i = 0; i < 20; i += 1) {
          const response = await postAudit(baseUrl, markup, { 'X-Anthropic-Api-Key': VALID_BYOK });
          expect(response.status).toBe(200);
        }
        const blocked = await postAudit(baseUrl, markup, { 'X-Anthropic-Api-Key': VALID_BYOK });
        expect(blocked.status).toBe(429);
        expect(anthropic.createMessage).toHaveBeenCalledTimes(20);
      },
    );
  });

  it('rejects localhost cors origins in production', async () => {
    await withServer({ nodeEnv: 'production' }, async (baseUrl) => {
      const response = await fetch(`${baseUrl}/api/health`, {
        headers: { Origin: 'http://localhost:5173' },
      });
      expect(response.status).toBe(403);
    });
  });
});

import { describe, expect, it, vi } from 'vitest';
import { PRESETS } from '../../shared/presets.js';
import type { AnthropicClient } from '../src/anthropic.js';
import { LiveCallRateLimiter } from '../src/rate-limit.js';
import { flattenBlocks, parseBlocks } from '../src/parser.js';
import { withServer } from './helpers.js';

function mockClient(content: string): AnthropicClient {
  return {
    createMessage: vi.fn(async () => ({ content })),
  };
}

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

describe('sandbox api', () => {
  it('reports health without requiring a key', async () => {
    await withServer({ serverApiKey: '' }, async (baseUrl) => {
      const response = await fetch(`${baseUrl}/api/health`);
      const body = await response.json();
      expect(response.status).toBe(200);
      expect(body).toEqual({ status: 'ok', aiAvailable: false, dailyCapRemaining: 40 });
    });
  });

  it('runs a demo audit without calling anthropic', async () => {
    const anthropic = mockClient('{}');
    const preset = PRESETS[0];
    await withServer({ anthropic, serverApiKey: 'server-key' }, async (baseUrl) => {
      const response = await fetch(`${baseUrl}/api/audit`, {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({ markup: preset?.markup, mode: 'demo', presetId: preset?.id }),
      });
      const body = await response.json();
      expect(response.status).toBe(200);
      expect(body.summary.mode).toBe('demo');
      expect(body.issues.length).toBeGreaterThan(0);
      expect(anthropic.createMessage).not.toHaveBeenCalled();
    });
  });

  it('applies a deterministic patch', async () => {
    const preset = PRESETS[0];
    await withServer({}, async (baseUrl) => {
      const auditResponse = await fetch(`${baseUrl}/api/audit`, {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({ markup: preset?.markup, mode: 'demo', presetId: preset?.id }),
      });
      const audit = await auditResponse.json();
      const issue = audit.issues.find((item: { rule: string }) => item.rule === 'heading-skip');
      const patchResponse = await fetch(`${baseUrl}/api/patch`, {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({ markup: preset?.markup, issueIds: [issue.id] }),
      });
      const patch = await patchResponse.json();
      expect(patch.appliedCount).toBe(1);
      expect(patch.patchedDocument).toContain('<!-- wp:heading');
    });
  });

  it('rejects markup over 25KB', async () => {
    await withServer({}, async (baseUrl) => {
      const response = await fetch(`${baseUrl}/api/audit`, {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({ markup: 'x'.repeat(26 * 1024), mode: 'demo' }),
      });
      expect(response.status).toBe(413);
    });
  });

  it('uses a mocked haiku response for live-ai and byok', async () => {
    const markup = PRESETS[0]?.markup ?? '';
    const anthropic = mockClient(validHaikuJson(markup));
    await withServer({ anthropic, serverApiKey: 'server-key' }, async (baseUrl) => {
      const live = await fetch(`${baseUrl}/api/audit`, {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({ markup, mode: 'live-ai' }),
      });
      const liveBody = await live.json();
      expect(live.status).toBe(200);
      expect(liveBody.summary.mode).toBe('live-ai');
      expect(liveBody.issues.some((issue: { source: string }) => issue.source === 'claude-haiku')).toBe(true);

      const byok = await fetch(`${baseUrl}/api/audit`, {
        method: 'POST',
        headers: {
          'content-type': 'application/json',
          'X-Anthropic-Api-Key': 'sk-ant-test-byok-key-1234567890',
        },
        body: JSON.stringify({ markup, mode: 'live-ai' }),
      });
      const byokBody = await byok.json();
      expect(byok.status).toBe(200);
      expect(byokBody.summary.mode).toBe('byok');
      expect(anthropic.createMessage).toHaveBeenCalledTimes(2);
      expect(anthropic.createMessage).toHaveBeenNthCalledWith(2, 'sk-ant-test-byok-key-1234567890', expect.any(String));
    });
  });

  it('enforces the hourly live-ai cap for server-key calls', async () => {
    const markup = PRESETS[0]?.markup ?? '';
    const anthropic = mockClient(validHaikuJson(markup));
    const rateLimiter = new LiveCallRateLimiter();
    await withServer({ anthropic, serverApiKey: 'server-key', rateLimiter }, async (baseUrl) => {
      for (let i = 0; i < 5; i += 1) {
        const response = await fetch(`${baseUrl}/api/audit`, {
          method: 'POST',
          headers: { 'content-type': 'application/json' },
          body: JSON.stringify({ markup, mode: 'live-ai' }),
        });
        expect(response.status).toBe(200);
      }
      const blocked = await fetch(`${baseUrl}/api/audit`, {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({ markup, mode: 'live-ai' }),
      });
      expect(blocked.status).toBe(429);
    });
  });

  it('enforces the global daily live-ai cap for server-key calls', async () => {
    const markup = PRESETS[0]?.markup ?? '';
    const anthropic = mockClient(validHaikuJson(markup));
    const rateLimiter = new LiveCallRateLimiter();
    for (let i = 0; i < 40; i += 1) {
      rateLimiter.consume(`203.0.113.${i}`);
    }
    await withServer({ anthropic, serverApiKey: 'server-key', rateLimiter }, async (baseUrl) => {
      const blocked = await fetch(`${baseUrl}/api/audit`, {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({ markup, mode: 'live-ai' }),
      });
      expect(blocked.status).toBe(429);
      const health = await fetch(`${baseUrl}/api/health`);
      const body = await health.json();
      expect(body.dailyCapRemaining).toBe(0);
    });
  });

  it('falls back when mocked haiku output fails schema validation', async () => {
    const anthropic = mockClient('{"nope":true}');
    await withServer({ anthropic, serverApiKey: 'server-key' }, async (baseUrl) => {
      const response = await fetch(`${baseUrl}/api/audit`, {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({ markup: PRESETS[0]?.markup, mode: 'live-ai' }),
      });
      expect(response.status).toBe(502);
    });
  });
});

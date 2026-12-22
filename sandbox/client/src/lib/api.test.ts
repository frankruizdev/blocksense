import { afterEach, describe, expect, it, vi } from 'vitest';
import { auditMarkup } from './api';
import { getPreset } from './presets';

describe('live audit client', () => {
  afterEach(() => {
    vi.restoreAllMocks();
  });

  it('sends the BYOK header only for live audits and never logs the key', async () => {
    const log = vi.spyOn(console, 'log').mockImplementation(() => undefined);
    const fetchSpy = vi.spyOn(globalThis, 'fetch').mockResolvedValue(new Response(JSON.stringify({
      summary: { score: 80, blockCount: 7, errorCount: 0, warningCount: 1, infoCount: 0, mode: 'byok' },
      issues: [],
      patchedDocument: getPreset('blog-post').markup,
    }), { status: 200, headers: { 'Content-Type': 'application/json' } }));

    await auditMarkup({ markup: getPreset('blog-post').markup, mode: 'live-ai', presetId: 'blog-post' }, 'sk-ant-secret');

    expect(fetchSpy).toHaveBeenCalledTimes(1);
    const init = fetchSpy.mock.calls[0][1] as RequestInit;
    expect((init.headers as Record<string, string>)['X-Anthropic-Api-Key']).toBe('sk-ant-secret');
    expect(log.mock.calls.flat().join(' ')).not.toContain('sk-ant-secret');
  });

  it('returns demo results without calling fetch', async () => {
    const fetchSpy = vi.spyOn(globalThis, 'fetch');
    const result = await auditMarkup({ markup: getPreset('blog-post').markup, mode: 'demo', presetId: 'blog-post' });
    expect(fetchSpy).not.toHaveBeenCalled();
    expect(result.summary.mode).toBe('demo');
    expect(result.summary.blockCount).toBe(11);
  });
});

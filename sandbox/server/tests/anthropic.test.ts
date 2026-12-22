import { describe, expect, it } from 'vitest';
import { PRESETS } from '../../shared/presets.js';
import { buildHaikuPrompt, parseHaikuIssues } from '../src/anthropic.js';
import { auditDeterministic } from '../src/auditor.js';
import { flattenBlocks, parseBlocks } from '../src/parser.js';

describe('claude haiku helpers', () => {
  it('builds a constrained prompt with deterministic findings', () => {
    const markup = PRESETS[0]?.markup ?? '';
    const prompt = buildHaikuPrompt(markup, auditDeterministic(markup).issues);
    expect(prompt).toContain('Return ONLY JSON');
    expect(prompt).toContain('heading-skip');
    expect(prompt).toContain(markup.slice(0, 24));
  });

  it('accepts a schema-valid haiku payload', () => {
    const markup = PRESETS[0]?.markup ?? '';
    const block = flattenBlocks(parseBlocks(markup)).find((item) => item.name === 'core/paragraph');
    const raw = JSON.stringify({
      issues: [
        {
          id: 'intro',
          blockIndex: block?.index,
          blockName: 'core/paragraph',
          severity: 'info',
          category: 'seo',
          rule: 'ai-clarify-intro',
          title: 'Tighten the opening',
          explanation: 'Lead with the publishing problem.',
          originalMarkup: block?.originalMarkup,
          patchedMarkup: block?.originalMarkup,
          autoFixable: true,
        },
      ],
    });
    const issues = parseHaikuIssues(raw, markup);
    expect(issues).toHaveLength(1);
    expect(issues?.[0]?.source).toBe('claude-haiku');
    expect(issues?.[0]?.id).toBe('haiku-intro');
  });

  it('rejects malformed haiku output', () => {
    expect(parseHaikuIssues('not-json', PRESETS[0]?.markup ?? '')).toBeNull();
    expect(parseHaikuIssues('{"issues":[{"id":1}]}', PRESETS[0]?.markup ?? '')).toBeNull();
  });
});

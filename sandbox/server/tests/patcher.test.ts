import { describe, expect, it } from 'vitest';
import { PRESETS } from '../../shared/presets.js';
import { auditDeterministic, demoAudit } from '../src/auditor.js';
import { applyIssuePatches } from '../src/patcher.js';
import { parseBlocks } from '../src/parser.js';

describe('patch applicator', () => {
  it('applies an auto-fixable heading skip and keeps valid block comments', () => {
    const markup = PRESETS[0]?.markup ?? '';
    const issue = auditDeterministic(markup).issues.find((item) => item.rule === 'heading-skip');
    expect(issue).toBeTruthy();
    const result = applyIssuePatches(markup, auditDeterministic(markup).issues, [issue?.id ?? '']);
    expect(result.appliedCount).toBe(1);
    expect(result.patchedDocument).toContain('<!-- wp:heading');
    expect(result.patchedDocument).toContain('<h2');
    expect(parseBlocks(result.patchedDocument).length).toBeGreaterThan(0);
  });

  it('removes an empty paragraph block', () => {
    const markup = PRESETS[0]?.markup ?? '';
    const issues = auditDeterministic(markup).issues;
    const empty = issues.find((item) => item.rule === 'empty-block');
    const result = applyIssuePatches(markup, issues, [empty?.id ?? '']);
    expect(result.appliedCount).toBe(1);
    expect(result.patchedDocument).not.toContain('<p></p>');
  });

  it('builds a patched document for demo mode', () => {
    const preset = PRESETS[0];
    const response = demoAudit({ markup: preset?.markup ?? '', mode: 'demo', presetId: preset?.id });
    expect(response.summary.mode).toBe('demo');
    expect(response.issues.some((issue) => issue.source === 'claude-haiku')).toBe(true);
    expect(response.patchedDocument).toContain('<!-- wp:');
    expect(response.summary.score).toBeGreaterThanOrEqual(0);
    expect(response.summary.score).toBeLessThanOrEqual(100);
  });
});

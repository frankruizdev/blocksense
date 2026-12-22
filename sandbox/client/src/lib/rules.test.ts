import { describe, expect, it } from 'vitest';
import { runDemoAudit } from './demo';
import { applyIssuePatches } from './patch';
import { getPreset } from './presets';
import { runStage1 } from './rules';
import { passedCount } from './score';

describe('stage 1 rules and demo patches', () => {
  it('flags the blog post preset with two errors, one warning, and four passes', () => {
    const markup = getPreset('blog-post').markup;
    const result = runStage1(markup);
    expect(result.blockCount).toBe(11);
    expect(result.issues.filter((issue) => issue.severity === 'error')).toHaveLength(2);
    expect(result.issues.filter((issue) => issue.severity === 'warning')).toHaveLength(1);
    expect(result.issues.some((issue) => issue.rule === 'missing-alt' && issue.blockIndex === 5)).toBe(true);
    expect(result.issues.some((issue) => issue.rule === 'heading-skip' && issue.blockIndex === 3)).toBe(true);
    expect(result.issues.some((issue) => issue.rule === 'empty-block' && issue.blockIndex === 10)).toBe(true);
    expect(passedCount(result.checks)).toBe(4);
  });

  it('builds demo patches and applies them without leftover target issues', () => {
    const markup = getPreset('blog-post').markup;
    const demo = runDemoAudit(markup);
    const patches = demo.issues.filter((issue) => issue.source === 'claude-haiku');
    expect(patches.length).toBeGreaterThanOrEqual(2);
    const applied = applyIssuePatches(markup, patches.filter((issue) => issue.rule === 'missing-alt' || issue.rule === 'heading-skip'));
    expect(applied.appliedCount).toBe(2);
    expect(applied.patchedDocument).toContain('alt="Describe the image for screen reader users"');
    expect(applied.patchedDocument).toContain('<h2 class="wp-block-heading">Why heading order still matters</h2>');
    const after = runStage1(applied.patchedDocument);
    expect(after.issues.some((issue) => issue.rule === 'missing-alt')).toBe(false);
    expect(after.issues.some((issue) => issue.rule === 'heading-skip')).toBe(false);
  });

  it('finds landing page contrast or landmark gaps and woocommerce duplicate headings', () => {
    const landing = runStage1(getPreset('landing-page').markup);
    expect(landing.issues.some((issue) => issue.rule === 'missing-landmark' || issue.rule === 'contrast-hint' || issue.rule === 'deep-nesting')).toBe(true);
    const product = runStage1(getPreset('woocommerce-product').markup);
    expect(product.issues.some((issue) => issue.rule === 'duplicate-heading')).toBe(true);
    expect(product.issues.some((issue) => issue.rule === 'missing-alt')).toBe(true);
  });
});

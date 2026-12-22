import { describe, expect, it } from 'vitest';
import { runDemoAudit } from './demo';
import { applyIssuePatches } from './patch';
import { getPreset } from './presets';
import { runStage1 } from './rules';
import { passedCount } from './score';

describe('stage 1 rules and demo patches', () => {
  it('flags the blog post preset with two errors, two warnings, and three passes', () => {
    const markup = getPreset('blog-post').markup;
    const result = runStage1(markup);
    expect(result.blockCount).toBe(7);
    expect(result.issues.filter((issue) => issue.severity === 'error')).toHaveLength(2);
    expect(result.issues.filter((issue) => issue.severity === 'warning')).toHaveLength(2);
    expect(result.issues.some((issue) => issue.rule === 'missing-alt' && issue.blockIndex === 3)).toBe(true);
    expect(result.issues.some((issue) => issue.rule === 'heading-skip' && issue.blockIndex === 4)).toBe(true);
    expect(result.issues.some((issue) => issue.rule === 'empty-block' && issue.blockIndex === 6)).toBe(true);
    expect(result.issues.some((issue) => issue.rule === 'deep-nesting' && issue.blockIndex === 7)).toBe(true);
    expect(passedCount(result.checks)).toBe(3);
  });

  it('builds demo patches and applies them without leftover target issues', () => {
    const markup = getPreset('blog-post').markup;
    const demo = runDemoAudit(markup);
    const patches = demo.issues.filter((issue) => issue.source === 'claude-haiku');
    expect(patches.length).toBeGreaterThanOrEqual(2);
    const applied = applyIssuePatches(markup, patches.filter((issue) => issue.rule === 'missing-alt' || issue.rule === 'heading-skip'));
    expect(applied.appliedCount).toBe(2);
    expect(applied.patchedDocument).toContain('alt="Block pattern grid preview showing header, hero, and three-column card areas."');
    expect(applied.patchedDocument).toContain('<h2 class="wp-block-heading">Registering Custom Pattern Categories</h2>');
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

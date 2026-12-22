import { describe, expect, it } from 'vitest';
import { PRESETS } from '../../shared/presets.js';
import { auditDeterministic } from '../src/auditor.js';

function rulesFor(markup: string): string[] {
  return auditDeterministic(markup).issues.map((issue) => issue.rule);
}

describe('deterministic audit rules', () => {
  it('flags heading skips, empty alt text, empty links, and stacked spacers in the blog preset', () => {
    const rules = rulesFor(PRESETS[0]?.markup ?? '');
    expect(rules).toContain('heading-skip');
    expect(rules).toContain('image-empty-alt');
    expect(rules).toContain('link-empty-href');
    expect(rules).toContain('link-malformed');
    expect(rules).toContain('orphan-spacer');
    expect(rules).toContain('empty-block');
  });

  it('flags deep nesting, contrast, missing h1, and weak alt text in the landing preset', () => {
    const rules = rulesFor(PRESETS[1]?.markup ?? '');
    expect(rules).toContain('deep-nesting');
    expect(rules).toContain('contrast-hint');
    expect(rules).toContain('missing-h1');
    expect(rules).toContain('image-weak-alt');
    expect(rules).toContain('link-empty-text');
  });

  it('flags missing alt, duplicate headings, and heading skips in the product preset', () => {
    const rules = rulesFor(PRESETS[2]?.markup ?? '');
    expect(rules).toContain('image-missing-alt');
    expect(rules).toContain('duplicate-heading');
    expect(rules).toContain('heading-skip');
    expect(rules).toContain('image-weak-alt');
    expect(rules).toContain('link-malformed');
    expect(rules).toContain('link-empty-text');
  });

  it('returns no heading skip for a clean ladder', () => {
    const markup = `<!-- wp:heading {"level":1} -->
<h1 class="wp-block-heading">Clean title</h1>
<!-- /wp:heading -->

<!-- wp:heading {"level":2} -->
<h2 class="wp-block-heading">Section</h2>
<!-- /wp:heading -->

<!-- wp:paragraph -->
<p>Enough copy to describe the section for readers who scan the outline and the body together.</p>
<!-- /wp:paragraph -->`;
    expect(rulesFor(markup)).not.toContain('heading-skip');
    expect(rulesFor(markup)).not.toContain('missing-h1');
  });
});

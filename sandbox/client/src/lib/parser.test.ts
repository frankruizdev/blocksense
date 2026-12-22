import { describe, expect, it } from 'vitest';
import { flattenBlocks, headingLevel, imageAlt, nestingDepth, parseBlocks } from './parser';
import { getPreset } from './presets';

describe('parseBlocks', () => {
  it('parses nested gutenberg comments and json attrs', () => {
    const markup = `<!-- wp:group {"layout":{"type":"constrained"}} -->
<div class="wp-block-group"><!-- wp:heading {"level":2} -->
<h2>Hello</h2>
<!-- /wp:heading --></div>
<!-- /wp:group -->`;
    const roots = parseBlocks(markup);
    expect(roots).toHaveLength(1);
    expect(roots[0].name).toBe('core/group');
    expect(roots[0].innerBlocks).toHaveLength(1);
    expect(roots[0].innerBlocks[0].name).toBe('core/heading');
    expect(headingLevel(roots[0].innerBlocks[0])).toBe(2);
    expect(roots[0].topLevelIndex).toBe(1);
    expect(roots[0].innerBlocks[0].topLevelIndex).toBe(1);
  });

  it('parses self-closing blocks', () => {
    const roots = parseBlocks('<!-- wp:spacer {"height":"24px"} /-->');
    expect(roots).toHaveLength(1);
    expect(roots[0].selfClosing).toBe(true);
    expect(roots[0].name).toBe('core/spacer');
  });

  it('reads empty image alt text from the blog preset', () => {
    const roots = parseBlocks(getPreset('blog-post').markup);
    const image = flattenBlocks(roots).find((block) => block.name === 'core/image');
    expect(image).toBeTruthy();
    expect(imageAlt(image!)).toBe('');
    expect(roots).toHaveLength(11);
    expect(nestingDepth(roots[10])).toBeGreaterThanOrEqual(2);
  });
});

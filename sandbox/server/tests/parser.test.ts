import { describe, expect, it } from 'vitest';
import { flattenBlocks, parseBlocks } from '../src/parser.js';

const SAMPLE = `<!-- wp:heading {"level":1} -->
<h1 class="wp-block-heading">Title</h1>
<!-- /wp:heading -->

<!-- wp:group -->
<div class="wp-block-group">
<!-- wp:paragraph -->
<p>Nested copy</p>
<!-- /wp:paragraph -->
</div>
<!-- /wp:group -->

<!-- wp:separator /-->
`;

describe('parseBlocks', () => {
  it('parses nested gutenberg comments and self-closing blocks', () => {
    const roots = parseBlocks(SAMPLE);
    expect(roots).toHaveLength(3);
    expect(roots[0]?.name).toBe('core/heading');
    expect(roots[0]?.attrs.level).toBe(1);
    expect(roots[1]?.name).toBe('core/group');
    expect(roots[1]?.innerBlocks[0]?.name).toBe('core/paragraph');
    expect(roots[1]?.innerBlocks[0]?.depth).toBe(1);
    expect(roots[2]?.selfClosing).toBe(true);
  });

  it('assigns document-order indexes across nested blocks', () => {
    const flat = flattenBlocks(parseBlocks(SAMPLE));
    expect(flat.map((block) => block.name)).toEqual([
      'core/heading',
      'core/group',
      'core/paragraph',
      'core/separator',
    ]);
    expect(flat.map((block) => block.index)).toEqual([0, 1, 2, 3]);
  });

  it('keeps nested json attributes intact', () => {
    const markup = `<!-- wp:heading {"style":{"color":{"text":"#ffffff"}}} -->
<h2 class="wp-block-heading">Styled</h2>
<!-- /wp:heading -->`;
    const [block] = parseBlocks(markup);
    expect(block?.attrs).toEqual({ style: { color: { text: '#ffffff' } } });
  });
});

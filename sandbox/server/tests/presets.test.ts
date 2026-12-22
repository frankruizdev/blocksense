import { describe, expect, it } from 'vitest';
import { getPreset, PRESETS } from '../../shared/presets.js';
import { parseBlocks } from '../src/parser.js';

describe('presets', () => {
  it('exposes the three sample documents', () => {
    expect(PRESETS.map((preset) => preset.id)).toEqual([
      'blog-post',
      'landing-page',
      'woocommerce-product',
    ]);
  });

  it('stores parseable gutenberg markup for every preset', () => {
    for (const preset of PRESETS) {
      expect(preset.markup).toContain('<!-- wp:');
      expect(parseBlocks(preset.markup).length).toBeGreaterThan(3);
      expect(getPreset(preset.id)?.title).toBe(preset.title);
    }
  });
});

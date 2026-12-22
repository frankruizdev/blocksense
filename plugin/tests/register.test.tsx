import { describe, expect, it } from 'vitest';
import { registered } from './mocks/wordpress-plugins';
import '../src/index';

describe('plugin registration', () => {
  it('registers the blocksense sidebar plugin', () => {
    expect(registered.some((item) => item.name === 'blocksense')).toBe(true);
  });
});

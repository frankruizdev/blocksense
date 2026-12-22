import { defineConfig } from 'vitest/config';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const rootDir = path.dirname(fileURLToPath(import.meta.url));

export default defineConfig({
  resolve: {
    alias: {
      '@wordpress/plugins': path.resolve(rootDir, 'tests/mocks/wordpress-plugins.ts'),
      '@wordpress/editor': path.resolve(rootDir, 'tests/mocks/wordpress-editor.tsx'),
      '@wordpress/edit-post': path.resolve(rootDir, 'tests/mocks/wordpress-editor.tsx'),
      '@wordpress/components': path.resolve(rootDir, 'tests/mocks/wordpress-components.tsx'),
      '@wordpress/data': path.resolve(rootDir, 'tests/mocks/wordpress-data.ts'),
      '@wordpress/blocks': path.resolve(rootDir, 'tests/mocks/wordpress-blocks.ts'),
      '@wordpress/block-editor': path.resolve(rootDir, 'tests/mocks/wordpress-block-editor.ts'),
      '@wordpress/api-fetch': path.resolve(rootDir, 'tests/mocks/wordpress-api-fetch.ts'),
      '@wordpress/element': path.resolve(rootDir, 'tests/mocks/wordpress-element.ts'),
      '@wordpress/i18n': path.resolve(rootDir, 'tests/mocks/wordpress-i18n.ts'),
    },
  },
  test: {
    environment: 'jsdom',
    globals: true,
    setupFiles: [path.resolve(rootDir, 'tests/setup.ts')],
  },
});

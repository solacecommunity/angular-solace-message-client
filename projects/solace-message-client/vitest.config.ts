import {createRequire} from 'node:module';
import {defineConfig} from 'vitest/config';

export default defineConfig({
  test: {
    globals: true,
    experimental: {
      // Opt in to cross-file .only without affecting the IDE's exact test-name filters.
      preParse: process.env['PRE_PARSE'] === '1',
    },
  },
  resolve: {
    // Angular vitest looks at the es2020, module, and main entrypoint and not browser. Use the browser entrypoint explicitly.
    alias: {
      solclientjs: createRequire(import.meta.url).resolve('solclientjs/lib-browser/solclient.js'),
    },
  },
});

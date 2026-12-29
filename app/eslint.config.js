import js from '@eslint/js';
import globals from 'globals';

export default [
  // Not our code: vendored libraries and the output of wasm-pack.
  { ignores: ['public/vendor/', 'public/wasm/'] },
  js.configs.recommended,
  {
    files: ['*.js', 'src/**/*.js', 'test/**/*.js'],
    languageOptions: { globals: globals.node },
  },
  {
    files: ['public/js/**/*.js'],
    languageOptions: { globals: globals.browser },
  },
];

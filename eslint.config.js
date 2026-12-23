import js from '@eslint/js'
import globals from 'globals'
// Its peer range stops at ESLint 9, but its rules work on 10. package.json overrides the range;
// drop the override once eslint-plugin-react allows 10.
import react from 'eslint-plugin-react'
import reactHooks from 'eslint-plugin-react-hooks'
import reactRefresh from 'eslint-plugin-react-refresh'

export default [
  { 
    ignores: [
      '.netlify/**',
      'dist', 
      'node_modules', 
      'netlify/functions/**/*.cjs',
      // Browser-suite output (Playwright reports, traces, screenshots).
      'test-results/**',
      'playwright-report/**',
      // Taste canvases (extract-taste): vendored canvas.js/annotate.js, never edited.
      'taste/**',
    ] 
  },
  {
    files: ['**/*.{js,jsx}'],
    languageOptions: {
      ecmaVersion: 2020,
      globals: {
        ...globals.browser,
        ...globals.node,
        process: 'readonly'
      },
      parserOptions: {
        ecmaVersion: 'latest',
        ecmaFeatures: { jsx: true },
        sourceType: 'module',
      },
    },
    settings: { react: { version: '19.3' } },
    plugins: {
      react,
      'react-hooks': reactHooks,
      'react-refresh': reactRefresh,
    },
    rules: {
      ...js.configs.recommended.rules,
      ...react.configs.recommended.rules,
      ...react.configs['jsx-runtime'].rules,
      ...reactHooks.configs.recommended.rules,
      'react/jsx-no-target-blank': 'off',
      'react-refresh/only-export-components': 'warn',
      'react/prop-types': 'off',
      'react/no-unescaped-entities': 'off',
      'no-unused-vars': ['warn', { argsIgnorePattern: '^_', varsIgnorePattern: '^(React|_)' }],
      'no-case-declarations': 'off',
      'no-restricted-imports': ['error', {
        paths: [{ name: 'motion/react', importNames: ['motion'], message: 'Use `m`: `motion` adds 15 KB gzipped to every page (see LazyMotion in App.jsx).' }],
      }],
      'react/no-unknown-property': 'off',
      'react-hooks/exhaustive-deps': 'warn'
    },
  },
  {
    files: ['netlify/**/*.js'],
    languageOptions: {
      globals: { Netlify: 'readonly' },
    },
  },
  {
    // Playwright fixtures call their own use(), which isn't React's hook.
    files: ['tests/e2e/**/*.js'],
    rules: { 'react-hooks/rules-of-hooks': 'off' },
  },
]

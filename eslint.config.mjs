import { createConfigForNuxt } from '@nuxt/eslint-config/flat'
import vueI18n from '@intlify/eslint-plugin-vue-i18n'
import prettierConfig from 'eslint-config-prettier'

export default createConfigForNuxt({
  features: {
    stylistic: false,
    tooling: true,
    typescript: {
      strict: true,
    },
  },
  dirs: {
    src: ['.', 'app', 'server'],
  },
}).append(
  {
    files: ['**/*.{js,mjs,cjs,ts,vue}'],
    rules: {
      'vue/multi-word-component-names': 'off',
      'no-empty': ['error', { allowEmptyCatch: true }],
      '@typescript-eslint/no-explicit-any': 'warn',
      '@typescript-eslint/no-unused-vars': [
        'warn',
        {
          argsIgnorePattern: '^_',
          varsIgnorePattern: '^_',
          caughtErrorsIgnorePattern: '^_',
        },
      ],
    },
  },
  ...vueI18n.configs.recommended,
  {
    settings: {
      'vue-i18n': {
        localeDir: './locales/*.{json,json5,yaml,yml}',
        messageSyntaxVersion: '^11.0.0',
      },
    },
    rules: {
      '@intlify/vue-i18n/no-raw-text': 'off',
      '@intlify/vue-i18n/no-missing-keys': 'warn',
    },
  },
  prettierConfig,
  {
    ignores: [
      'node_modules/',
      '.nuxt/',
      '.output/',
      '.vite/',
      'dist/',
      'build/',
      'gap/',
      'android/',
      'ios/',
      'locales-gen/',
      'i18n/locales/',
      'i18n/locales-gen/',
      'locales/',
      'public/',
      'playwright-report/',
      'test-results/',
      'screenshots/',
      '**/*.gen.*',
      '**/*.min.*',
    ],
  },
)

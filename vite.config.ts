import { configDefaults, defineConfig } from 'vite-plus'
import { WxtVitest } from 'wxt/testing/vitest-plugin'

export default defineConfig({
  fmt: {
    endOfLine: 'lf',
    jsxSingleQuote: true,
    printWidth: 100,
    semi: false,
    singleQuote: true,
    sortImports: true,
    sortPackageJson: true,
    sortTailwindcss: true,
    tabWidth: 2,
    trailingComma: 'es5',
  },
  lint: {
    categories: {
      correctness: 'error',
    },
    env: {
      builtin: true,
    },
    jsPlugins: [
      {
        name: 'vite-plus',
        specifier: 'vite-plus/oxlint-plugin',
      },
    ],
    options: {
      typeAware: true,
      typeCheck: true,
    },
    plugins: ['typescript', 'unicorn', 'oxc'],
    rules: {
      'sort-imports': ['error', { ignoreDeclarationSort: true }],
      'sort-keys': 'error',
      'sort-vars': 'error',
      'vite-plus/prefer-vite-plus-imports': 'error',
    },
  },
  plugins: [WxtVitest()],
  staged: {
    '*': 'vp check --fix',
  },
  test: {
    environment: 'happy-dom',
    exclude: [...configDefaults.exclude],
    globals: true,
    includeSource: ['lib/**/*.ts'],
    pool: 'forks',
    setupFiles: ['./tests/setup.ts'],
  },
})

import { defineConfig } from 'oxlint';

import { fileURLToPath } from 'node:url';

import eslintPluginBetterTailwindcss from 'eslint-plugin-better-tailwindcss';
import { getDefaultSelectors } from 'eslint-plugin-better-tailwindcss/defaults';
import { SelectorKind } from 'eslint-plugin-better-tailwindcss/types';

const selectors = [
  ...getDefaultSelectors(),
  {
    kind: SelectorKind.Attribute,
    match: [{ type: 'objectValues' }],
    name: '^classNames$',
  },
];

// 独立模板直接读取本项目的 Tailwind 入口，不依赖 vben monorepo 路径。
const entryPoint = fileURLToPath(new URL('./src/style.css', import.meta.url));

const settings = {
  entryPoint,
  selectors,
};

export default defineConfig({
  plugins: [
    'eslint',
    'import',
    'node',
    'oxc',
    'typescript',
    'unicorn',
    'vitest',
    'vue',
  ],
  categories: {
    correctness: 'error',
    suspicious: 'warn',
  },
  jsPlugins: [
    {
      name: 'command',
      specifier: 'eslint-plugin-command',
    },
    {
      name: 'eslint-comments',
      specifier: '@eslint-community/eslint-plugin-eslint-comments',
    },
    {
      name: 'better-tailwindcss',
      specifier: 'eslint-plugin-better-tailwindcss',
    },
  ],
  overrides: [
    // R1-A：平台外壳（src/components/core/**、src/layouts/**）固定用 Tier-1 的内部设计系统
    // `@/components/ui`（等价于 vben 的 @vben-core/shadcn-ui），见 ARCHITECTURE.md §2.2。
    // 外壳允许 import `@/components/ui/*`，但**不允许**直接依赖任何具体 UI 库或 reka-ui：
    // 契约/原语细节必须留在 src/components/ui 内部，否则换库时外壳会被动漏水。
    {
      files: [
        'src/components/core/**/*.{cjs,cts,js,jsx,mjs,mts,ts,tsx,vue}',
        'src/layouts/**/*.{cjs,cts,js,jsx,mjs,mts,ts,tsx,vue}',
      ],
      rules: {
        'no-restricted-imports': [
          'error',
          {
            paths: [
              {
                message:
                  '平台外壳请从 @/components/ui 导入原语，不要直接用 reka-ui。',
                name: 'reka-ui',
              },
              {
                message:
                  '通知请用 @/components/ui/sonner 或 platform 的 notification 封装。',
                name: 'vue-sonner',
              },
              {
                message:
                  '平台外壳固定使用 shadcn（@/components/ui），不要直接依赖其他 UI 库。',
                name: 'naive-ui',
              },
              {
                message:
                  '平台外壳固定使用 shadcn（@/components/ui），不要直接依赖其他 UI 库。',
                name: 'element-plus',
              },
              {
                message:
                  '平台外壳固定使用 shadcn（@/components/ui），不要直接依赖其他 UI 库图标。',
                name: '@element-plus/icons-vue',
              },
            ],
          },
        ],
      },
    },
    // R1-B：除内部设计系统、平台外壳与业务视图外，其余代码（api/store/utils/router…）
    // 不允许依赖任何 UI 库——UI 依赖只应该出现在"库实现层 / 外壳 / 页面"三处。
    // 注意：
    //  - views 必须排除在这里，页面直接使用当前 UI 库是 Vben 模式的既定设计。
    //  - App.vue 与 src/theme/** 是组合根/主题适配层：生成非默认库产物时它们必须
    //    引入该库的 Provider 与主题（例如 naive 产物的 NConfigProvider），所以豁免。
    {
      excludeFiles: [
        'src/App.vue',
        // 每 UI 库适配层（templates/<ui>/files/src/components/crud）与 src/components/ui
        // 同类：它存在的目的就是直接用目标库实现同一套语义组件。
        'src/components/crud/**',
        'src/components/ui/**',
        'src/components/core/**',
        'src/layouts/**',
        'src/theme/**',
        'src/views/**',
      ],
      files: ['src/**/*.{cjs,cts,js,jsx,mjs,mts,ts,tsx,vue}'],
      rules: {
        'no-restricted-imports': [
          'error',
          {
            paths: [
              {
                message: 'UI 原语只应出现在 src/components/ui 内部。',
                name: 'reka-ui',
              },
              {
                message: '通知只应经 @/components/ui/sonner 暴露。',
                name: 'vue-sonner',
              },
              {
                message:
                  'UI 库只应出现在外壳与页面，不要在业务逻辑层直接依赖。',
                name: 'naive-ui',
              },
              {
                message:
                  'UI 库只应出现在外壳与页面，不要在业务逻辑层直接依赖。',
                name: 'element-plus',
              },
              {
                message: 'UI 库图标只应出现在外壳与页面。',
                name: '@element-plus/icons-vue',
              },
            ],
            patterns: [
              {
                group: ['@/components/ui', '@/components/ui/*'],
                message: '只有平台外壳与页面可以使用 UI 原语。',
              },
            ],
          },
        ],
      },
    },
    {
      files: ['*.d.ts', '**/*.d.ts'],
      rules: {
        'import/no-unassigned-import': 'off',
        'typescript/triple-slash-reference': 'off',
      },
    },
    {
      files: [
        '**/__tests__/**/*.js',
        '**/__tests__/**/*.cjs',
        '**/__tests__/**/*.mjs',
        '**/__tests__/**/*.jsx',
        '**/__tests__/**/*.ts',
        '**/__tests__/**/*.cts',
        '**/__tests__/**/*.mts',
        '**/__tests__/**/*.tsx',
        '**/*.spec.js',
        '**/*.spec.cjs',
        '**/*.spec.mjs',
        '**/*.spec.jsx',
        '**/*.spec.ts',
        '**/*.spec.cts',
        '**/*.spec.mts',
        '**/*.spec.tsx',
        '**/*.test.js',
        '**/*.test.cjs',
        '**/*.test.mjs',
        '**/*.test.jsx',
        '**/*.test.ts',
        '**/*.test.cts',
        '**/*.test.mts',
        '**/*.test.tsx',
        '**/*.bench.js',
        '**/*.bench.cjs',
        '**/*.bench.mjs',
        '**/*.bench.jsx',
        '**/*.bench.ts',
        '**/*.bench.cts',
        '**/*.bench.mts',
        '**/*.bench.tsx',
        '**/*.benchmark.js',
        '**/*.benchmark.cjs',
        '**/*.benchmark.mjs',
        '**/*.benchmark.jsx',
        '**/*.benchmark.ts',
        '**/*.benchmark.cts',
        '**/*.benchmark.mts',
        '**/*.benchmark.tsx',
      ],
      rules: {
        'no-console': 'off',
      },
    },
  ],
  rules: {
    'command/command': 'error',

    'eslint/no-underscore-dangle': 'off',
    'eslint-comments/no-aggregating-enable': 'error',
    'eslint-comments/no-duplicate-disable': 'error',
    'eslint-comments/no-unlimited-disable': 'error',
    'eslint-comments/no-unused-enable': 'error',

    'import/consistent-type-specifier-style': ['error', 'prefer-top-level'],
    'import/first': 'error',
    'import/no-duplicates': 'error',
    'import/no-mutable-exports': 'error',
    'import/no-named-as-default': 'off',
    'import/no-named-as-default-member': 'off',
    'import/no-named-default': 'error',
    'import/no-self-import': 'error',
    'import/no-unassigned-import': 'off',
    'import/no-webpack-loader-syntax': 'error',

    'accessor-pairs': [
      'error',
      {
        enforceForClassMembers: true,
        setWithoutGet: true,
      },
    ],
    'array-callback-return': 'error',
    'block-scoped-var': 'error',
    'default-case-last': 'error',
    eqeqeq: ['error', 'always'],
    'eslint/no-unreachable': 'error',
    'new-cap': [
      'error',
      {
        capIsNew: false,
        newIsCap: true,
        properties: true,
      },
    ],
    'no-alert': 'error',
    'no-array-constructor': 'error',
    'no-caller': 'error',
    'no-case-declarations': 'error',
    'no-console': ['error', { allow: ['log', 'warn', 'error'] }],
    'no-control-regex': 'off',
    'no-debugger': 'error',
    'no-empty': ['error', { allowEmptyCatch: true }],
    'no-fallthrough': 'error',
    'no-new-func': 'error',
    'no-object-constructor': 'error',
    'no-new-native-nonconstructor': 'error',
    'no-labels': ['error', { allowLoop: false, allowSwitch: false }],
    'no-lone-blocks': 'error',
    'no-multi-str': 'error',
    'no-nonoctal-decimal-escape': 'error',
    'no-proto': 'error',
    'no-prototype-builtins': 'error',
    'no-redeclare': ['error', { builtinGlobals: false }],
    'no-regex-spaces': 'error',
    'no-self-compare': 'error',
    'no-sequences': 'error',
    'no-shadow': 'off',
    'no-shadow-restricted-names': 'error',
    'eslint/no-empty-function': [
      'error',
      {
        allow: ['arrowFunctions', 'functions', 'methods'],
      },
    ],
    'no-template-curly-in-string': 'error',
    'no-throw-literal': 'error',
    'no-unused-expressions': [
      'error',
      {
        allowShortCircuit: true,
        allowTaggedTemplates: true,
        allowTernary: true,
      },
    ],
    'eslint/no-unused-vars': [
      'error',
      {
        argsIgnorePattern: '^_',
        varsIgnorePattern: '^_',
      },
    ],
    'no-var': 'error',
    'no-eval': 'error',
    'no-iterator': 'error',
    'no-new-wrappers': 'error',
    'no-restricted-globals': [
      'error',
      { message: 'Use `globalThis` instead.', name: 'global' },
      { message: 'Use `globalThis` instead.', name: 'self' },
      { message: 'Use `globalThis` instead.', name: 'window' },
      { message: 'Use `globalThis` instead.', name: 'frames' },
    ],
    'no-useless-call': 'error',
    'no-useless-computed-key': 'error',
    'no-useless-constructor': 'error',
    'no-useless-return': 'error',
    'prefer-const': [
      'error',
      {
        destructuring: 'all',
        ignoreReadBeforeAssign: true,
      },
    ],
    'prefer-exponentiation-operator': 'error',
    'prefer-promise-reject-errors': 'error',
    'prefer-rest-params': 'error',
    'prefer-spread': 'error',
    'prefer-template': 'error',
    'symbol-description': 'error',
    'unicode-bom': ['error', 'never'],
    'use-isnan': [
      'error',
      {
        enforceForIndexOf: true,
        enforceForSwitchCase: true,
      },
    ],
    'valid-typeof': [
      'error',
      {
        requireStringLiterals: true,
      },
    ],
    'vars-on-top': 'error',
    yoda: ['error', 'never'],

    'node/no-exports-assign': 'error',
    'node/no-new-require': 'error',
    'node/no-path-concat': 'error',

    'jest/no-conditional-expect': 'off',
    'jest/require-to-throw-message': 'off',
    'vitest/consistent-test-it': [
      'error',
      {
        fn: 'it',
        withinDescribe: 'it',
      },
    ],
    'vitest/hoisted-apis-on-top': 'off',
    'vitest/no-focused-tests': 'error',
    'vitest/no-identical-title': 'error',
    'vitest/no-import-node-test': 'error',
    'vitest/prefer-hooks-in-order': 'error',
    'vitest/prefer-lowercase-title': 'error',
    'vitest/require-mock-type-parameters': 'off',

    // 以下 9 条需要类型信息（`oxlint --type-aware` + oxlint-tsgolint）。
    // 只启用"少量违规、能真的抓出 bug、修复不引入风格争论"的子集；
    // no-unsafe-type-assertion（47 处）等噪声大的规则保持关闭，原因见
    // docs/vben-comparison-2026-11-26.md 的第 4 批记录。
    'typescript/ban-ts-comment': 'error',
    'typescript/await-thenable': 'error',
    'typescript/no-base-to-string': 'error',
    'typescript/no-duplicate-type-constituents': 'off',
    'typescript/no-floating-promises': 'off',
    'typescript/no-misused-spread': 'error',
    'typescript/no-non-null-assertion': 'error',
    'typescript/no-redundant-type-constituents': 'error',
    'typescript/no-unnecessary-boolean-literal-compare': 'off',
    'typescript/no-unnecessary-type-assertion': 'off',
    'typescript/no-unnecessary-type-arguments': 'off',
    'typescript/no-unnecessary-template-expression': 'off',
    'typescript/no-unsafe-enum-comparison': 'off',
    'typescript/no-unsafe-type-assertion': 'off',
    'typescript/no-var-requires': 'error',
    'typescript/restrict-template-expressions': 'error',
    'typescript/triple-slash-reference': 'error',
    'typescript/unbound-method': 'error',

    'unicorn/consistent-function-scoping': 'off',
    'unicorn/no-process-exit': 'error',
    'unicorn/no-single-promise-in-promise-methods': 'off',
    'unicorn/no-useless-spread': 'off',
    'unicorn/prefer-global-this': 'off',
    'unicorn/prefer-module': 'error',

    'vue/prefer-import-from-vue': 'error',

    ...eslintPluginBetterTailwindcss.configs.recommended.rules,
    'better-tailwindcss/enforce-consistent-class-order': [
      'error',
      {
        detectComponentClasses: true,
        unknownClassOrder: 'asc',
        unknownClassPosition: 'start',
      },
    ],
    // Let Prettier own wrapping decisions to avoid ping-pong formatting.
    'better-tailwindcss/enforce-consistent-line-wrapping': 'off',
    'better-tailwindcss/no-unknown-classes': 'off',
  },
  env: {
    builtin: true,
    browser: true,
    es2021: true,
    node: true,
  },
  globals: {
    document: 'readonly',
    navigator: 'readonly',
    window: 'readonly',
  },
  ignorePatterns: [
    '**/dist/**',
    '**/node_modules/**',
    'docs/**',
    '**/*.json',
    '**/*.md',
    '**/*.svg',
    '**/*.yaml',
    '**/*.yml',
    'src/components/ui/**/*',
  ],
  settings: {
    'better-tailwindcss': settings,
    'eslint-plugin-better-tailwindcss': settings,
  },
});

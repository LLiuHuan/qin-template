import { defineConfig } from 'oxfmt';

export default defineConfig({
  ignorePatterns: ['.history/**'],
  printWidth: 80,
  proseWrap: 'never',
  semi: true,
  singleQuote: true,
  sortTailwindcss: {
    attributes: [':class', 'v-bind:class'],
    functions: ['clsx', 'cn', 'cva', 'twMerge', 'twJoin'],
  },
  sortPackageJson: true,
  trailingComma: 'all',
  overrides: [
    {
      files: [
        '*.json',
        '*.json5',
        '*.jsonc',
        '*.code-workspace',
        '**/*.json',
        '**/*.json5',
        '**/*.jsonc',
        '**/*.code-workspace',
      ],
      options: {
        trailingComma: 'none',
      },
    },
  ],
});

import { defineConfig, globalIgnores } from 'eslint/config';
import nextVitals from 'eslint-config-next/core-web-vitals';
import nextTs from 'eslint-config-next/typescript';
import prettier from 'eslint-config-prettier/flat';
import betterTailwind from 'eslint-plugin-better-tailwindcss';

/**
 * Layer rules (architecture.md): UI -> API route -> controller -> service -> repository -> Prisma.
 * Lower layers never import higher ones; the engine and the server core never import the app or a module's UI.
 */
const layerZones = [
  {
    target: './src/modules/**/*.repository.ts',
    from: './src/modules/**/*.{service,controller,actions}.ts',
    message: 'Repositories must not import services, controllers or actions.',
  },
  {
    target: './src/modules/**/*.service.ts',
    from: './src/modules/**/*.{controller,actions}.ts',
    message: 'Services must not import controllers or actions.',
  },
  {
    target: './src/modules/scraper/engine',
    from: ['./src/app', './src/components', './src/server/http', './src/providers', './src/hooks'],
    message: 'The scraper engine is framework-free.',
  },
  {
    target: './src/modules/scraper/engine',
    from: './src/modules',
    except: ['./scraper/engine'],
    message: 'The scraper engine depends on no feature module.',
  },
  {
    target: './src/server',
    from: ['./src/app', './src/components'],
    message: 'The server core must not import UI.',
  },
  {
    target: './src/components/ui',
    from: ['./src/modules', './src/server'],
    message: 'Design-system components contain no business logic.',
  },
];

const eslintConfig = defineConfig([
  ...nextVitals,
  ...nextTs,
  {
    files: ['**/*.{ts,tsx}'],
    rules: {
      '@typescript-eslint/no-explicit-any': 'error',
      '@typescript-eslint/consistent-type-imports': ['error', { fixStyle: 'inline-type-imports' }],
      '@typescript-eslint/no-unused-vars': ['error', { argsIgnorePattern: '^_', varsIgnorePattern: '^_' }],
      'max-lines-per-function': ['error', { max: 150, skipBlankLines: true, skipComments: true }],
      'no-console': ['error', { allow: ['warn', 'error'] }],
      eqeqeq: ['error', 'smart'],
      'import/no-restricted-paths': ['error', { zones: layerZones }],
    },
  },
  {
    // Correctness rules only (unknown, conflicting, duplicate, deprecated classes): class order is Prettier's job
    // (prettier-plugin-tailwindcss), so the stylistic rules stay off.
    ...betterTailwind.configs.correctness,
    files: ['src/**/*.{ts,tsx}'],
    settings: { 'better-tailwindcss': { entryPoint: 'src/app/globals.css' } },
  },
  {
    files: ['src/components/**/*.tsx', 'src/app/**/*.tsx', 'src/modules/**/components/**/*.tsx'],
    rules: { 'max-lines': ['error', { max: 200, skipBlankLines: true, skipComments: true }] },
  },
  {
    // Ported verbatim from the CLI scraper, whose behaviour the owner relies on: kept byte-compatible with it.
    files: ['src/modules/scraper/engine/**/*.ts'],
    rules: {
      '@typescript-eslint/consistent-type-imports': 'off',
      '@typescript-eslint/no-non-null-assertion': 'off',
      'no-console': 'off',
      'prefer-const': 'off',
    },
  },
  {
    files: ['scripts/**/*.ts', 'prisma/**/*.ts'],
    rules: { 'no-console': 'off' },
  },
  globalIgnores([
    '.next/**',
    'out/**',
    'build/**',
    'dist/**',
    'next-env.d.ts',
    'src/generated/**',
    '.impeccable/**',
    '.agents/**',
    '.claude/**',
    '.cursor/**',
    '.codex/**',
    '.opencode/**',
    'legacy-cli/**',
  ]),
  prettier,
]);

export default eslintConfig;

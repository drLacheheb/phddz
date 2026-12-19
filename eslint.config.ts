import js from '@eslint/js'
import tanstackQuery from '@tanstack/eslint-plugin-query'
import vitest from '@vitest/eslint-plugin'
import { defineConfig, globalIgnores } from 'eslint/config'
import eslintPluginAstro from 'eslint-plugin-astro'
import playwright from 'eslint-plugin-playwright'
import reactHooks from 'eslint-plugin-react-hooks'
import reactRefresh from 'eslint-plugin-react-refresh'
import simpleImportSort from 'eslint-plugin-simple-import-sort'
import tseslint from 'typescript-eslint'

import { testLength } from './test-length.config.ts'

const reactHooksPlugin = {
  meta: reactHooks.meta,
  rules: reactHooks.rules
}

const typeCheckedConfigs = [
  ...tseslint.configs.strictTypeChecked,
  ...tseslint.configs.stylisticTypeChecked
].map((config) => ({
  ...config,
  files: ['**/*.ts', '**/*.tsx'],
  ignores: ['**/*.config.*', '**/*.d.ts']
}))

export default defineConfig(
  // Only compiled / generated output files are excluded; zero authored source files are ignored
  globalIgnores([
    '**/dist/**',
    '**/build/**',
    '**/.astro/**',
    '**/.nitro/**',
    '**/.output/**',
    '**/.tanstack/**',
    '**/public/**',
    '**/routeTree.gen.ts',
    '**/playwright-report/**',
    '**/lighthouse-report/**',
    '**/.lighthouseci/**',
    '**/test-results/**'
  ]),
  js.configs.recommended,
  ...typeCheckedConfigs,
  ...eslintPluginAstro.configs.recommended,
  {
    files: ['**/*.ts', '**/*.tsx', '**/*.js', '**/*.mjs', '**/*.astro'],
    plugins: {
      'simple-import-sort': simpleImportSort
    },
    rules: {
      eqeqeq: ['error', 'always'],
      'no-restricted-syntax': [
        'error',
        {
          selector: 'ImportNamespaceSpecifier',
          message: 'Namespace imports (import * as) are banned. Use explicit named imports instead.'
        },
        {
          selector:
            'CallExpression[callee.property.name="serial"][callee.object.property.name="describe"]',
          message: 'Seed each Playwright test through fixtures so it can run independently.'
        }
      ],
      'simple-import-sort/imports': 'error',
      'simple-import-sort/exports': 'error'
    }
  },
  {
    files: ['**/*.ts', '**/*.tsx'],
    ignores: ['**/*.config.*', '**/*.d.ts'],
    languageOptions: {
      parser: tseslint.parser,
      parserOptions: {
        projectService: true,
        tsconfigRootDir: import.meta.dirname
      }
    },
    plugins: {
      '@typescript-eslint': tseslint.plugin
    },
    rules: {
      '@typescript-eslint/no-deprecated': 'error',
      '@typescript-eslint/consistent-type-imports': [
        'error',
        { prefer: 'type-imports', fixStyle: 'inline-type-imports' }
      ],
      '@typescript-eslint/switch-exhaustiveness-check': 'error',
      '@typescript-eslint/no-misused-promises': [
        'error',
        { checksVoidReturn: { attributes: false } }
      ],
      '@typescript-eslint/no-unused-vars': [
        'error',
        {
          argsIgnorePattern: '^_',
          varsIgnorePattern: '^_',
          caughtErrorsIgnorePattern: '^_'
        }
      ]
    }
  },
  {
    // Clean Code function, clarity, and anti clutter rules across our application & contract code
    files: [
      'apps/**/*.{ts,tsx}',
      'e2e/**/*.ts',
      'scripts/release/**/*.ts',
      'packages/astro-compress/**/*.ts',
      'packages/contracts/**/*.{ts,tsx}',
      'packages/i18n/**/*.{ts,tsx}'
    ],
    ignores: ['**/*.config.*', '**/*.d.ts'],
    rules: {
      complexity: ['error', 10],
      curly: ['error', 'all'],
      'max-classes-per-file': ['error', 1],
      'max-depth': ['error', 3],
      'max-lines': ['error', { max: 300, skipBlankLines: true, skipComments: true }],
      'max-params': ['error', 3],
      'no-console': ['error', { allow: ['info', 'warn', 'error'] }],
      'no-else-return': 'error',
      'no-nested-ternary': 'error',
      'no-param-reassign': 'error',
      'no-shadow': 'off',
      '@typescript-eslint/no-shadow': 'error'
    }
  },
  {
    files: [
      'apps/*/test/**/*.ts',
      'packages/*/test/**/*.ts',
      'e2e/**/*.ts',
      'scripts/release/**/*.ts'
    ],
    ignores: ['**/*.config.*'],
    plugins: { tests: { rules: { length: testLength } } },
    rules: { 'tests/length': 'error' }
  },
  {
    files: ['apps/*/test/unit/**/*.spec.ts', 'apps/*/test/integration/**/*.spec.ts'],
    plugins: { vitest },
    rules: {
      'vitest/no-focused-tests': 'error',
      'vitest/no-disabled-tests': 'error',
      'vitest/no-identical-title': 'error',
      'vitest/valid-expect': 'error',
      'vitest/expect-expect': 'error',
      'vitest/no-conditional-expect': 'error'
    }
  },
  {
    files: ['e2e/**/*.spec.ts', 'e2e/**/*.bench.ts'],
    plugins: { playwright },
    rules: {
      'playwright/no-focused-test': 'error',
      'playwright/no-skipped-test': 'error',
      'playwright/no-identical-title': 'error',
      'playwright/missing-playwright-await': 'error',
      'playwright/no-wait-for-timeout': 'error',
      'playwright/no-page-pause': 'error',
      'playwright/no-unused-locators': 'error',
      'playwright/no-unsafe-references': 'error',
      'playwright/no-conditional-expect': 'error',
      'playwright/valid-expect': 'error'
    }
  },
  {
    files: ['e2e/**/*.spec.ts'],
    rules: {
      'playwright/expect-expect': [
        'error',
        {
          assertFunctionNames: [
            'expect',
            'expectValidSeoPage',
            'expectSsrHtmlContains',
            'auditRouteAcrossViewports',
            'auditAdminRouteOnMobile'
          ]
        }
      ]
    }
  },
  {
    // Clean Code function length on pure TypeScript logic (excluding test describe suites)
    files: [
      'apps/api/src/**/*.ts',
      'apps/admin/src/**/*.ts',
      'apps/student/src/**/*.ts',
      'apps/students-tanstack/src/**/*.ts',
      'packages/astro-compress/src/**/*.ts',
      'packages/contracts/src/**/*.ts',
      'packages/i18n/src/**/*.ts'
    ],
    ignores: ['**/*.d.ts'],
    rules: {
      'max-lines-per-function': ['error', { max: 40, skipBlankLines: true, skipComments: true }]
    }
  },
  {
    // Clean Code file length cap for Astro pages and layouts
    files: ['apps/student/src/**/*.astro'],
    rules: {
      'max-lines': ['error', { max: 300, skipBlankLines: true, skipComments: true }]
    }
  },
  {
    // Clean Code component length cap for React TSX files
    files: [
      'apps/admin/src/**/*.tsx',
      'apps/student/src/**/*.tsx',
      'apps/students-tanstack/src/**/*.tsx'
    ],
    rules: {
      'max-lines-per-function': ['error', { max: 120, skipBlankLines: true, skipComments: true }]
    }
  },
  {
    files: ['packages/ui/src/**/*.{ts,tsx}', 'packages/i18n/src/**/*.{ts,tsx}'],
    plugins: {
      'react-hooks': reactHooksPlugin
    },
    rules: {
      'react-hooks/rules-of-hooks': 'error',
      'react-hooks/exhaustive-deps': 'error'
    }
  },
  {
    files: [
      'apps/admin/src/**/*.{ts,tsx}',
      'apps/student/src/**/*.tsx',
      'apps/students-tanstack/src/**/*.{ts,tsx}'
    ],
    extends: [tanstackQuery.configs['flat/recommended']],
    plugins: {
      'react-hooks': reactHooksPlugin,
      'react-refresh': reactRefresh
    },
    rules: {
      ...reactHooks.configs.recommended.rules,
      'react-refresh/only-export-components': ['error', { allowConstantExport: false }]
    }
  },
  {
    // TanStack Router route files export `Route` and throw typed `Redirect` / `NotFoundError` objects
    files: ['apps/admin/src/routes/**/*.tsx', 'apps/students-tanstack/src/routes/**/*.{ts,tsx}'],
    rules: {
      'react-refresh/only-export-components': 'off',
      '@typescript-eslint/only-throw-error': [
        'error',
        {
          allow: [
            { from: 'package', package: '@tanstack/router-core', name: 'Redirect' },
            { from: 'package', package: '@tanstack/router-core', name: 'NotFoundError' }
          ]
        }
      ]
    }
  },
  {
    // Clean Architecture boundary: domain stays pure and framework free
    files: ['apps/api/src/domain/**/*.ts'],
    rules: {
      'no-restricted-imports': [
        'error',
        {
          patterns: [
            {
              group: [
                '**/application/**',
                '**/infrastructure/**',
                '**/presentation/**',
                'drizzle-orm',
                'drizzle-orm/*',
                'postgres',
                '@electric-sql/pglite',
                '@electric-sql/pglite/*',
                'hono',
                'hono/*',
                'better-auth',
                'better-auth/*',
                '**/auth',
                '**/auth.*',
                '**/container',
                '**/container.*'
              ],
              message: 'Domain layer must not import from outer layers or frameworks.'
            }
          ]
        }
      ]
    }
  },
  {
    // Clean Architecture boundary: application depends only on domain and ports
    files: ['apps/api/src/application/**/*.ts'],
    rules: {
      'no-restricted-imports': [
        'error',
        {
          patterns: [
            {
              group: [
                '**/infrastructure/**',
                '**/presentation/**',
                'drizzle-orm',
                'drizzle-orm/*',
                'postgres',
                '@electric-sql/pglite',
                '@electric-sql/pglite/*',
                'hono',
                'hono/*',
                'better-auth',
                'better-auth/*',
                '**/auth',
                '**/auth.*',
                '**/container',
                '**/container.*'
              ],
              message:
                'Application layer must depend on ports, not infrastructure or HTTP frameworks.'
            }
          ]
        }
      ]
    }
  },
  {
    // Clean Architecture boundary: astro-compress policies remain pure and framework-free
    files: ['packages/astro-compress/src/policy/**/*.ts'],
    rules: {
      'no-restricted-imports': [
        'error',
        {
          patterns: [
            {
              group: [
                'node:*',
                'fastify',
                'fastify/*',
                '@fastify/*',
                'astro',
                'astro/*',
                '**/node/**',
                '**/fastify/**',
                '**/astro/**'
              ],
              message: 'Policy layer must stay pure and independent of Node I/O and frameworks.'
            }
          ]
        }
      ]
    }
  },
  {
    // Clean Architecture boundary: astro-compress Node adapters must not import frameworks
    files: ['packages/astro-compress/src/node/**/*.ts'],
    rules: {
      'no-restricted-imports': [
        'error',
        {
          patterns: [
            {
              group: [
                'fastify',
                'fastify/*',
                '@fastify/*',
                'astro',
                'astro/*',
                '**/fastify/**',
                '**/astro/**'
              ],
              message: 'Node layer must depend only on policy and Node built-ins.'
            }
          ]
        }
      ]
    }
  },
  {
    // Clean Architecture boundary: astro-compress Fastify transport must not depend on Astro or FS
    files: ['packages/astro-compress/src/fastify/**/*.ts'],
    rules: {
      'no-restricted-imports': [
        'error',
        {
          patterns: [
            {
              group: ['astro', 'astro/*', '**/astro/**', 'node:fs', 'node:fs/promises'],
              message:
                'Fastify transport layer must depend on ports and policy, not Astro or filesystem I/O.'
            }
          ]
        }
      ]
    }
  },
  {
    // Non-src config files & ambient .d.ts files (linted for syntax, eqeqeq, imports without TS projectService)
    files: ['**/*.config.*', '**/*.d.ts'],
    ...tseslint.configs.disableTypeChecked,
    languageOptions: {
      parser: tseslint.parser
    }
  },
  {
    files: ['**/*.d.ts'],
    rules: {
      'no-unused-vars': 'off'
    }
  },
  {
    files: ['**/*.astro', '**/*.astro/*.ts', '**/*.astro/*.js'],
    ...tseslint.configs.disableTypeChecked
  }
)

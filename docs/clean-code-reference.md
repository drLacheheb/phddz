# Reference: _Clean Code_ (Robert C. Martin)

Chapter by chapter summary of Robert C. Martin's _**Clean Code: A Handbook of Agile Software Craftsmanship**_, paired with the automated rules and review practices enforced across `phddz`.

## Chapter by Chapter Summary

1. **Chapter 1: Clean Code.** Bad code compounds into permanent drag. Code is read far more than written; follow the _Boy Scout Rule_ (leave every file slightly cleaner than you found it).
2. **Chapter 2: Meaningful Names.** Choose intention revealing, pronounceable, searchable names without misleading abbreviations or prefixes. Stick to one term per domain concept (e.g., _épreuve_ / `ExamPaper`, `CoursePack`, `Material`, `Submission`).
3. **Chapter 3: Functions.** Keep functions small, make each do **one thing** at a single level of abstraction, limit parameters (`0` to `2`, max `3`, avoid boolean flag arguments), and avoid hidden side effects.
4. **Chapter 4: Comments.** Do not comment bad code; rewrite it clearly instead. Avoid redundant, obsolete, noisy, or commented out code. Keep only rare _why_ explanations or warnings.
5. **Chapter 5: Formatting.** Maintain consistent vertical grouping (keep related lines close, separate distinct concepts) and uniform horizontal formatting across the whole repository via automated formatting.
6. **Chapter 6: Objects & Data Structures.** Objects hide data and expose behavior; DTOs and contracts expose plain data without behavior. Follow the _Law of Demeter_ (do not chain deep through object internals).
7. **Chapter 7: Error Handling.** Separate happy path logic from error handling, attach clear context, never swallow unexpected infrastructure failures silently, and avoid returning vague error codes.
8. **Chapter 8: Boundaries.** Isolate third party libraries and I/O behind clean ports and adapters (`IFileStorageGateway`, Drizzle repositories) and verify boundary behavior with focused tests.
9. **Chapter 9: Unit Tests.** Keep test code as clean as production code and follow **F.I.R.S.T.**: _Fast, Independent, Repeatable, Self validating, Timely_.
10. **Chapter 10: Classes.** Keep classes small with a **Single Responsibility (SRP)**, high cohesion, and **Open/Closed** extension through interfaces.
11. **Chapter 11: Systems.** Separate constructing the application (`container.ts` DI wiring) from using it inside domain and use cases.
12. **Chapter 12: Emergence (Kent Beck's 4 Rules of Simple Design).** Runs all tests, contains no duplication (DRY), expresses developer intent, and minimizes unnecessary classes and methods.
13. **Chapter 13: Concurrency.** Keep shared mutable state minimal, isolate concurrent operations, and guard critical boundaries (such as concurrent uploads or disk writes).
14. **Chapter 14: Successive Refinement.** Clean design rarely appears on the first draft; refactor incrementally while keeping tests green at every step.
15. **Chapter 15: JUnit Internals.** Case study refactoring a mature framework module by exposing intent, eliminating cryptic prefixes, and simplifying branching.
16. **Chapter 16: Refactoring SerialDate.** Case study showing how test coverage exposes edge case bugs, dead code, and naming inconsistencies.
17. **Chapter 17: Smells and Heuristics.** Comprehensive checklist covering **Comments (`C1` to `C5`)**, **Environment (`E1`, `E2`)**, **Functions (`F1` to `F4`)**, **General (`G1` to `G36`)**, **Names (`N1` to `N7`)**, and **Tests (`T1` to `T9`)**.

## How Clean Code Is Enforced in `phddz`

| Clean Code Principle / Smell                                                                     | Automated or Repository Enforcement                                                                                                                                                                                                                                                                               |
| :----------------------------------------------------------------------------------------------- | :---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| **Ch. 3, Ch. 5, Ch. 10 (`F1`, `F2`, `G16`, `G28`, `G30`, Small functions, files & SRP classes)** | `eslint.config.ts`: `max-lines` (`300`), `max-lines-per-function` (`40` on backend/shared TS, `120` on React TSX), `max-classes-per-file` (`1`), `max-params` (`3`), `max-depth` (`3`), `complexity` (`10`), `curly`, `no-param-reassign`, `no-nested-ternary`, `no-else-return`, `@typescript-eslint/no-shadow`. |
| **Ch. 4 & `G12` (No clutter or stray logs)**                                                     | `no-console` warning (allowing `info`, `warn`, `error`), `noUnusedLocals`, `noUnusedParameters`, strict `@typescript-eslint/no-unused-vars` with `caughtErrorsIgnorePattern: "^_"`.                                                                                                                               |
| **Ch. 5 & `G11` (Consistent formatting)**                                                        | `.prettierrc.json` + `pnpm format` / `pnpm format:check` + `simple-import-sort` across `.ts`, `.tsx`, and config files.                                                                                                                                                                                           |
| **Ch. 7 (Proper error handling)**                                                                | `no-floating-promises`, `no-misused-promises`, `strictTypeChecked`, explicit `ENOENT` checking in `LocalFileStorageGateway` so unexpected disk errors never get swallowed.                                                                                                                                        |
| **Ch. 8 & Ch. 11 (Clean boundaries & DI)**                                                       | Hexagonal ports (`application/ports/`), centralized `container.ts`, and ESLint `no-restricted-imports` blocking `drizzle-orm`, `@libsql/client`, `hono`, `better-auth`, `auth`, `container`, and outer layers from `domain/` and `application/`.                                                                  |
| **Ch. 9, `E1`, `E2`, `T1`, `T5`, `T8`, `T9` (Single step build & fast tests)**                   | Single command `pnpm build`, `pnpm test` (Vitest and `node:test`), `pnpm test:coverage` (`@vitest/coverage-v8`), isolated `Fake*` mocks in `apps/api/test/mocks/`.                                                                                                                                                |
| **`G4` (No overridden safeties)**                                                                | Zero source files ignored in `eslint.config.ts`, zero `import * as` namespace imports, strict `tsconfig.json` flags (`noUncheckedIndexedAccess`, `erasableSyntaxOnly`, `exactOptionalPropertyTypes` on API/contracts).                                                                                            |
| **`G5` & `G25` (No duplication or magic numbers)**                                               | Centralized `apps/api/src/infrastructure/config/env.ts` and named constants (`DEFAULT_PORT`, `FIVE_MINUTES_MS`, `TWENTY_FOUR_HOURS_MS`).                                                                                                                                                                          |

### Test code

`pnpm typecheck` includes ESLint with zero warnings allowed. TypeScript tests, fixtures, and browser helpers have a 300-line file limit, complexity 10, nesting depth 3, and at most 3 parameters. Use braces and avoid shadowed names. The local `tests/length` rule counts lines containing code: 40 for functions and hooks, 60 for `it`, `it.each`, and `test` callbacks. Suite declarations group cases; the file limit still applies and each nested function is checked separately.

Vitest and Playwright rules reject focused, skipped, duplicate, and assertion-free cases. The browser rules also check missing awaits, unused locators, and hard-coded Playwright sleeps. CI treats a passing retry as flaky and fails the run. See [testing standards](testing-reference.md) for fixture selection and isolated runs.

### Repository automation

Use TypeScript for automation involving control flow, process management, retries, resource cleanup, or configuration. Keep shell commands in package scripts and CI to simple invocations. Scripts that Node runs directly use erasable TypeScript and explicit `.ts` extensions on local imports. The same ESLint limits, strict type checks, and Prettier checks apply to the E2E runners and their helpers.

Pass command arguments as arrays and supply credentials through the environment. Bound readiness checks, clean up acquired resources in `finally`, and preserve the original failure when cleanup also fails. Cover these paths with `pnpm test:automation`.

## Code Review Checklist (Rules Tooling Cannot Check Alone)

- **Names (`Ch. 2`, `N1` to `N7`):** Use domain language from `docs/epics/` (`ExamPaper`, `CoursePack`, `Material`, `University`, `Submission`) consistently without cryptic abbreviations.
- **Single Responsibility (`Ch. 3`, `Ch. 10`, `F3`):** Split functions taking boolean flag arguments into two clear functions instead.
- **Comments (`Ch. 4`, `C1` to `C5`):** Delete commented out code and obvious restatements; only comment non obvious _why_ decisions.
- **Duplication (`G5`):** Whenever the same parsing, validation, or domain rule appears twice, extract it into a shared helper or `packages/contracts`.
- **Boundary Tests (`T5`, `T6`):** Always write tests for empty inputs, missing files, duplicate names, invalid uploads, and permission boundaries alongside happy paths.

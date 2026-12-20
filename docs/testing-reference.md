# Reference: Testing Craft (_Clean Craftsmanship_ & _Unit Testing_)

Chapter by chapter reference combining Robert C. Martin's _**Clean Craftsmanship: Disciplines, Standards, and Ethics**_ (2021) and Vladimir Khorikov's _**Unit Testing Principles, Practices, and Patterns**_ (2020), paired with the concrete testing standards enforced in `phddz`.

## 1. _Clean Craftsmanship_ (Robert C. Martin)

### Part I: The Disciplines

1. **Chapter 1: Craftsmanship.** Establishes the five core engineering disciplines: Test Driven Development, Refactoring, Simple Design, Collaborative Programming, and Acceptance Tests.
2. **Chapter 2: Test Driven Development (TDD).** Defines the Three Laws of TDD: write no production code until a failing test requires it, write only enough test to fail, and write only enough production code to pass.
3. **Chapter 3: Advanced TDD.** Covers Arrange Act Assert (AAA), BDD style, state machines, all five Test Doubles (Dummy, Stub, Spy, Mock, Fake), and balancing the Classic (Chicago) and Mockist (London) schools.
4. **Chapter 4: Test Design.** Teaches testing databases and GUIs through Humble Objects, solving the Fragile Test Problem by breaking 1 to 1 structural coupling between tests and classes, and applying the Transformation Priority Premise (TPP).
5. **Chapter 5: Refactoring.** Keeps code clean continuously through small safe transformations (Rename, Extract Method, Extract Variable) protected by fast tests.
6. **Chapter 6: Simple Design.** Enforces YAGNI, test coverage as an asymptotic goal, expressive naming, minimal duplication, and compact units.
7. **Chapter 7: Collaborative Programming.** Encourages pairing and shared code ownership so knowledge spreads across the team.
8. **Chapter 8: Acceptance Tests.** Automates end to end verification of business requirements inside a Continuous Build (CI) that runs on every push.

### Part II: Standards & Part III: Ethics

9. **Chapter 9: Productivity.** Clean design and reliable tests keep velocity stable instead of degrading over time.
10. **Chapter 10: Quality.** Automate verification at every boundary rather than relying on manual QA bug hunting.
11. **Chapter 11: Courage.** Give honest estimates, push back on shortcuts that break quality, and keep learning continuously.
12. **Chapter 12: Harm.** Do no harm to function or structure; prove correctness repeatedly through automated tests.
13. **Chapter 13: Integrity.** Work in small verifiable increments and improve code steadily.
14. **Chapter 14: Teamwork.** Collaborate openly, respect teammates, and uphold professional engineering standards.

## 2. _Unit Testing Principles, Practices, and Patterns_ (Vladimir Khorikov)

### Part 1: The Bigger Picture

1. **Chapter 1: The Goal of Unit Testing.** Enable sustainable growth. Low coverage is a reliable warning sign, while high coverage alone proves nothing without meaningful assertions on core behavior.
2. **Chapter 2: What Is a Unit Test?** Fast, isolated, and verifies a single unit of observable behavior. Favors the **Classical school** (real collaborators, replacing only shared out of process dependencies) over the London school (mocking every internal dependency).
3. **Chapter 3: The Anatomy of a Unit Test.** Strict single Arrange Act Assert (AAA) per test, explicit factory helpers instead of shared mutable `beforeEach` setup, plain domain English test names, and parameterized tests (`it.each`) for boundary inputs.

### Part 2: Making Your Tests Work for You

4. **Chapter 4: The Four Pillars of a Good Unit Test.**
   - **Protection against regressions:** Catches real defects in non trivial logic.
   - **Resistance to refactoring:** Zero false positives when internals change without breaking behavior.
   - **Fast feedback:** Runs in milliseconds so tests run constantly.
   - **Maintainability:** Short, self contained, and easy to read.
5. **Chapter 5: Mocks and Test Fragility.** Mocks verify outgoing side effects; Stubs provide inputs. Never assert interactions against Stubs, and mock only unmanaged external boundaries.
6. **Chapter 6: Styles of Unit Testing.** Ranked from strongest to most fragile: (1) Output based (pure functions), (2) State based (check resulting state), (3) Communication based (verify calls on mocks).
7. **Chapter 7: Refactoring Toward Valuable Unit Tests.** Separate complex pure logic (unit tested) from thin Humble Object orchestrators (integration tested).

### Part 3: Integration Testing & Part 4: Anti Patterns

8. **Chapter 8: Why Integration Testing?** Use unit tests for thorough edge case coverage of pure business rules, and integration tests for real boundary interactions with managed dependencies (database, filesystem, HTTP).
9. **Chapter 9: Mocking Best Practices.** Mock only unmanaged third party systems at the very edge; never mock your own database when testing repositories or endpoints.
10. **Chapter 10: Testing the Database.** Apply real migrations to an isolated database instance, verify real SQL queries, foreign keys, unique constraints, and transactions, and leave zero shared state between tests.
11. **Chapter 11: Unit Testing Anti Patterns.** Never test private methods, never expose private state or add test only branches in production code, never duplicate domain logic inside assertions, and inject deterministic dates instead of relying on ambient `new Date()`.

## 3. Testing Standards Applied in `phddz`

| Principle                                           | Concrete Practice in `phddz`                                                                                                                                                                                                    |
| :-------------------------------------------------- | :------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| **Classical School & Output / State Style**         | Domain logic and pure helpers use output based tests (`ExamDomain.spec.ts`, `apps/admin/test/`); use cases use state based tests with in memory Fakes (`apps/api/test/mocks/`) and zero mocks.                                  |
| **Strict Single AAA & Factory Helpers**             | Each `it(...)` performs one Arrange, one Act, and focused assertions. Tests build isolated fixtures via explicit factory helpers rather than shared mutable `beforeEach` variables.                                             |
| **Parameterized Boundary Tests & Fixed Time**       | Boundary validation (`2017` to current year, invalid PDFs, form validation) uses `it.each(...)` with explicit `referenceDate` inputs so tests never flake across year boundaries.                                               |
| **Real Database & HTTP Integration Tests (PGlite)** | `apps/api/test/integration/` boots isolated in memory `PGlite` databases with real Drizzle migrations to verify SQL joins, Postgres `23505` unique constraints, `ON DELETE RESTRICT`, `pg_advisory_xact_lock`, and Hono routes. |
| **Critical Failure & Rollback Coverage**            | Storage rollback on database failure (`PublishExamPaperUseCase`, `UpdateExamPaperUseCase`), missing files, and race conditions have dedicated regression tests.                                                                 |
| **Browser E2E & WCAG Accessibility (`Playwright`)** | `e2e/tests/` drives the built Student and Admin apps in desktop and mobile Chromium. Axe checks WCAG 2.1 AA in light and dark themes. The mobile audits cover 360px and 390px in English and Arabic.                            |
| **Continuous Build (CI)**                           | `.github/workflows/ci.yml` checks formatting, types, lint, Vitest, builds, browser journeys, cross-browser PDF behavior, production delivery, and Lighthouse on pull requests and pushes to `main`.                             |

## 4. Running one scenario

Build once with `pnpm build` before browser tests. Examples:

```sh
pnpm --filter api test CoursePackUseCases -t 'rejects an incomplete reorder'
pnpm test:e2e --project=chromium --grep 'gives companion exams distinct titles'
pnpm test:e2e --project=mobile-chromium --grep 'filters packs and previews sheets'
pnpm test:pdf --project=webkit --grep 'retries one failed page'
```

### Choosing fixtures

- Import `test` from `e2e/fixtures/test.ts` for Student and Admin journeys. Each case starts a fresh API process with migrated in-memory PGlite, local temporary storage, and isolated rate limits. The two preview servers use a fixed API port, so keep one worker. Desktop and mobile can run separately.
- Use `page` for anonymous browsing and first-account setup. `adminRequest` creates the curator and signs in through HTTP. `adminPage` copies that session to the browser. `archive` publishes a catalog through the authenticated request context while keeping the Student browser anonymous. Seed categories before visiting pages that load them.
- Keep the steps of a single interaction together, including Back, retry, and cleanup assertions. Give independent behaviors separate test cases. Each case must work when selected alone. Use `it.each` for input boundaries and explicit factories for records with relationships.
- `e2e/pdf/test.ts` publishes one read-only PDF per worker. Simulate network and canvas failures within a single page. Preserve checks for painted pixels, bounded canvas memory, intermediate dismissal frames, scrollbar compensation, and reduced motion. `pnpm test:pdf` covers Chromium, Firefox, and WebKit. `pnpm test:production` also checks headers and assets against the container images and PostgreSQL.
- `e2e/helpers/mobile/` and `e2e/helpers/ux/` contain browser-side DOM checks. `browser-audit.ts` bundles their imports with esbuild once per worker so each audit observes a single layout. Keep Node and Playwright dependencies outside those modules.

### Testing the TanStack Student app

Astro remains the default Student runtime. After `pnpm build`, use the same Playwright suites with the Nitro build:

```bash
pnpm --filter students-tanstack test
STUDENT_RUNTIME=tanstack pnpm test:e2e
STUDENT_RUNTIME=tanstack pnpm test:pdf
```

The browser fixtures start a fresh Nitro server alongside each disposable API to isolate the sitemap cache. The TanStack E2E suite uses ports 4101, 4174 and 4323. Both runtimes share the PDF suite's ports, so run the PDF commands separately. The Nitro tests cover sitemap failures and recovery, query freshness after navigation, and delivery of compressed HTML while the source is still open.

Set `PUBLIC_SITE_URL` to the browser origin when running the app manually (default `http://localhost:5175` for development). Set `API_INTERNAL_URL` for the API and configure `STUDENT_TRUSTED_PROXY` only when using a trusted reverse proxy.

## 5. Production verification

`pnpm test:automation` runs the `node:test` cases in `e2e/production/` and `scripts/release/` without a container engine. `pnpm test` includes these checks. The tests exercise process cancellation, HTTP readiness, project isolation, cleanup, release eligibility and image identity. Lighthouse shares the command and readiness helpers in `e2e/helpers/`.

Install Playwright Chromium and Docker Compose 2.24.4+ (`!override` support). For Podman, make `docker-compose` available as its Compose provider and enable the Podman API socket. Choose one engine:

```sh
pnpm test:production
# Or use Podman:
CONTAINER_ENGINE=podman pnpm test:production
```

`e2e/production/run.ts` builds the three production images once. It merges `e2e/production/compose.test.yml` into `docker-compose.dokploy.yml` in two disposable projects. Each has random credentials, private networks and isolated volumes. Only Admin (`127.0.0.1:4183`) and Student (`127.0.0.1:4332`) publish ports. Run one production suite at a time. Never apply these overrides to a live project.

1. The `compose.local.yml` override runs PostgreSQL 17 and the three apps with filesystem storage and an in-memory cache.
2. The same images run with PostgreSQL, Redis and RustFS. After publication, the runner checks that the shared catalog generation has no expiry. After recreating the containers, it compares the published exam ID and PDF checksum, then removes the test volumes.

Both projects use Compose health checks, `nginx -t`, Admin's `/api/health` and Student's `/robots.txt`. Chromium runs `rendering.spec.ts` and `production.spec.ts` against each stack to verify Brotli and gzip negotiation, conditional requests, PDF rendering, byte ranges, worker assets and caching. A multipart test sends two 25 MiB files with the public Origin and checks their recorded sizes. The regular cross-browser PDF suite also covers transitions, recovery and virtualization.

### Student adapter upgrade checks

- Run `pnpm --filter astro-compress test` after updating Astro, Fastify or its plugins. The streaming tests withhold the last HTML chunk until the client receives the shell. Keep the request abort listener attached until the response finishes or disconnects.
- Run `pnpm build`, then `pnpm test:e2e e2e/tests/student`. Test the built entrypoint as well as `pnpm --filter student preview`. Verify that a single preview app initializes on demand and the standalone process shuts down on `SIGTERM`. Check both language cookies, `Vary: Cookie, Accept-Encoding`, static validators, origin-only forms and a rejected foreign origin.
- When changing the proxy or scaling, verify address handling through the actual ingress. Submit from two separate clients and confirm they have independent quotas. Direct requests carrying different forwarded addresses must still share the socket peer's limit. Replace one replica at a time, repeat the check, and verify a catalog mutation is visible through both replicas.
- For performance comparisons use the same seeded archive, CPU and memory limits, browser build and cache state. Compare at least three cold and warm Chromium runs per profile: unrestricted, 20 Mbps/30 ms, 5 Mbps/80 ms and 1.6 Mbps/100 ms. Record median TTFB, FCP, LCP, transferred bytes and click-to-`astro:page-load` time. Include proxy resource use when measuring a proxied baseline. Run load and large-upload tests separately from browser timing.

### Local comparison, 19 December 2026

Three-run Chromium medians in milliseconds, **Astro + Nginx / Astro + Fastify**. The comparison used the previous Student image (`c1725a19f4b7`) with a reconstructed Nginx configuration (two workers, gzip level 5, buffering off) and the Fastify build with Brotli. Both used the same seeded PostgreSQL archive, Redis, RustFS and two API replicas. Each Student container had a 512 MiB limit; the baseline proxy had 64 MiB. Requests used loopback HTTP without Traefik. Each fresh browser context loaded the homepage, followed the exams link without hovering and repeated the sequence with a warm cache.

| Network          | Cold TTFB | Cold FCP and LCP | Cold navigation |  Warm FCP |  Warm LCP | Warm navigation |
| ---------------- | --------: | ---------------: | --------------: | --------: | --------: | --------------: |
| Local            |   11 / 14 |          64 / 60 |         35 / 47 |   44 / 44 |   44 / 44 |         28 / 21 |
| 20 Mbps, 30 ms   |   31 / 31 |        144 / 136 |         74 / 59 |   64 / 68 |   64 / 68 |         24 / 24 |
| 5 Mbps, 80 ms    |   81 / 81 |        316 / 292 |       124 / 125 | 112 / 104 | 136 / 136 |         18 / 27 |
| 1.6 Mbps, 100 ms | 101 / 101 |        556 / 492 |       198 / 188 | 172 / 152 | 196 / 172 |         22 / 26 |

Cold homepage transfer fell from about 360 kB to 313 kB. HTML and CSS alone fell from 347,524 uncompressed bytes to 47,860 with Brotli (86.2% reduction). Median local PDF opening time was 446 / 390 ms. Navigation results varied by profile. Warm FCP at 20 Mbps increased by 4 ms (6.25%), exceeding the 5% regression target.

A separate local sample of 240 homepage requests with eight concurrent clients measured 152 / 122 requests per second and 10.1 / 16.4 CPU ms per request. Container memory after the run was 80.6 / 80.1 MiB; recorded peaks were 89.7 / 102.9 MiB (baseline includes the proxy, with peaks summed). Student image size was 203 / 229 MB. Use these samples to guide load testing on the target hardware; throughput and timing depend on the data, compression settings and host.

### CI and troubleshooting

CI runs shared quality checks in parallel with native verification on `ubuntu-24.04` (AMD64) and `ubuntu-24.04-arm` (ARM64). [Docker Bake](../docker-bake.hcl) builds all three Dockerfiles with separate cache scopes per application and architecture. `pnpm test:production --archives` loads `dist/{api,admin,student}.tar` once for both stacks and extracts their OCI layouts under `dist/verified/`. Missing archives fail verification. Compose cannot rebuild or pull replacement application images.

Only CI runs for published stable GitHub releases transfer the verified layouts to the publisher. It checks release status again before merging the images without rebuilding or emulation. Production automation tests cover tag validation, release eligibility and both index members. See the [deployment guide](deployment-reference.md#publish-a-release-manually) for manual releases and retries.

- If the engine check fails, run `docker info` or `podman info` with the same user. For binding failures, check both loopback ports.
- On startup failure, inspect the reported service logs and failing endpoint. Browser failure artifacts are under `test-results/production/`.
- On success, failure, `SIGINT`, or `SIGTERM`, the runner attempts to remove its containers, anonymous volumes, and network. Built images remain available for reuse. After a forced kill or engine failure, inspect `ps -a` and `network ls` with the selected engine. Remove only resources matching that run's `phddz-preview-<uuid>` prefix.

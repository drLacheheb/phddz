# PhDDZ

An open, self-hosted archive of Algerian PhD entrance exams (_Concours de Doctorat_) and university course materials, built for speed, bilingual access (English and Arabic RTL), and long-term preservation.

## Why PhDDZ

Preparing for Algerian PhD entrance exams often means hunting through broken Drive links, low-quality scans, and scattered posts. PhDDZ brings past exams and structured university course packs together in one fast, searchable, permanently hosted archive with zero logins or paywalls.

## Features

- **PhD Entrance Exams Archive (`/exams`):** Filterable archive organized by Algerian university, year (2017 onward), specialty, coefficient (`Coeff 1` and `Coeff 3`), language (`FR` / `EN`), and canonical materials, with instant in-browser PDF preview, paired companion exam discovery, and clean descriptive download URLs (`/files/...`).
- **Course Packs (`/courses`):** Semester-indexed packs (`S1` to `S10`, `LMD` and `Ing` tracks) grouping ordered _Cours_, _TD_, and _TP_ PDF sheets with instant inline reading and downloads.
- **Material Hubs (`/materials`):** Unified study hubs linking every exam paper and course pack for a given material.
- **Instant Search & Bilingual UX:** Full English and Arabic (RTL) support, light/dark themes, alias-aware instant search, and WCAG-verified responsive layouts across desktop and mobile.
- **Community Contributions (`/contribute`):** Guided public drop box supporting file uploads, text/link notes, or both, isolated strictly inside a private admin review inbox.
- **Private Admin Curation Studio (`apps/admin`):** Better Auth protected workspace with one-time initial setup (`/setup`), canonical taxonomy and alias management, exam publishing, course pack sheet ordering, and submission triage with ZIP export and safe file purging.
- **Production Scaling & SEO:** PostgreSQL B-tree indexing, SQL-level pagination/facets, zero-dependency Redis response caching with instant O(1) invalidation on admin updates, distributed rate limiting, S3-compatible object storage (local disk in dev, RustFS/R2/S3 in prod), multi-replica support, clean slug URLs, JSON-LD, and automatic sharded sitemaps.

## Monorepo Structure

| Path                 | Description                                                                                               |
| -------------------- | --------------------------------------------------------------------------------------------------------- |
| `apps/api`           | Hono + Drizzle ORM (PGlite in dev, PostgreSQL in prod) + Better Auth backend following Clean Architecture |
| `apps/student`       | Astro SSR public archive optimized for fast reads, SEO, and edge caching                                  |
| `apps/admin`         | React + TanStack Router + TanStack Query private curation studio (served via unprivileged Nginx in prod)  |
| `packages/contracts` | Shared Zod schemas, pagination helpers, slug utilities, and TypeScript contracts                          |
| `packages/i18n`      | Shared SSR-safe `i18next` configuration, RTL helpers, and common EN/AR dictionaries                       |
| `packages/ui`        | Shared monochrome shadcn/ui design system and brand assets                                                |
| `e2e`                | Playwright end-to-end, mobile layout, SEO, and axe-core accessibility suites                              |

## Quick Start (Local Development)

Local development runs out of the box with embedded **PGlite** and **local file storage** (no Docker, PostgreSQL, Redis, or S3 required).

### Prerequisites

- Node.js `>= 22`
- `pnpm` (`12.x`)

### Setup

```bash
# 1. Install dependencies
pnpm install

# 2. Copy environment template
cp .env.example .env

# 3. Apply database migrations to local PGlite
pnpm db:migrate

# 4. Start API (4000), Admin (5173), and Student (5174) in parallel
pnpm dev
```

Visit:

- **Student archive:** `http://localhost:5174`
- **Admin studio:** `http://localhost:5173` (first visit redirects to `/setup` to create the initial admin account)
- **API health check:** `http://localhost:4000/api/health`

## Common Scripts

```bash
# Development
pnpm dev                  # Run API, Student, and Admin concurrently
pnpm db:generate          # Generate Drizzle SQL migrations from schema changes
pnpm db:migrate           # Apply pending database migrations
pnpm db:studio            # Open Drizzle Studio

# Quality & Verification
pnpm format               # Format workspace with Prettier
pnpm format:check         # Verify Prettier formatting
pnpm lint                 # Run ESLint with --max-warnings=0
pnpm typecheck            # Run workspace tsc, astro check, e2e tsc, and ESLint
pnpm test                 # Run all Vitest unit and PGlite integration tests
pnpm test:e2e             # Run Playwright E2E, mobile, SEO, and WCAG suites
pnpm build                # Build API, Student, and Admin production bundles
```

## Production Deployment (Docker & Dokploy)

The repository ships two Compose stacks:

- [`docker-compose.dokploy.yml`](./docker-compose.dokploy.yml): Production stack for **Dokploy** (Traefik + automatic Let's Encrypt HTTPS). Includes `postgres:17-alpine`, `redis:7-alpine`, `rustfs` (self-hosted S3), `api`, `student`, and `admin`.
- [`docker-compose.yml`](./docker-compose.yml): Local/self-hosted Docker Compose stack with optional `--profile s3` (RustFS) and `--profile redis` profiles.

### Deploying on Dokploy

1. Create a **Compose** service in Dokploy pointing at this repository with Compose Path `./docker-compose.dokploy.yml`.
2. Configure the required variables in Dokploy's **Environment** tab:
   ```env
   POSTGRES_PASSWORD=<strong-password>
   S3_ACCESS_KEY_ID=<strong-access-key>
   S3_SECRET_ACCESS_KEY=<strong-secret-key>
   BETTER_AUTH_SECRET=<random-32+-char-secret>
   BETTER_AUTH_URL=https://admin.yourdomain.com
   PUBLIC_SITE_URL=https://yourdomain.com
   ALLOWED_ORIGINS=https://yourdomain.com,https://admin.yourdomain.com
   ```
3. Map your two domains in Dokploy's **Domains** tab (Traefik handles TLS automatically):
   - `yourdomain.com` -> service `student`, container port `4321`
   - `admin.yourdomain.com` -> service `admin`, container port `8080`
4. _(Optional)_ Scale stateless services horizontally by setting replica counts in Dokploy's **Environment** tab (keep `API_REPLICAS * DB_POOL_MAX < 90` for default PostgreSQL connection limits):
   ```env
   API_REPLICAS=2
   STUDENT_REPLICAS=2
   ADMIN_REPLICAS=1
   DB_POOL_MAX=20
   ```

All `api`, `student`, and `admin` containers are stateless: startup migrations are serialized via PostgreSQL advisory locks, catalog caching and rate limits are shared via Redis, files are stored in S3 (`rustfs` or any S3-compatible provider like Cloudflare R2 / Backblaze B2), and Admin Nginx dynamically re-resolves `api` replicas through Docker DNS.

## Key Environment Variables

See [`.env.example`](./.env.example) for the complete annotated list:

| Variable                                               | Default                    | Purpose                                                                          |
| ------------------------------------------------------ | -------------------------- | -------------------------------------------------------------------------------- |
| `DATABASE_URL`                                         | `../../data/pglite`        | PGlite directory in dev or `postgres://...` URL in prod                          |
| `DB_POOL_MAX`                                          | `20`                       | Max PostgreSQL pool connections per API replica                                  |
| `AUTO_MIGRATE`                                         | `false` (`true` in Docker) | Run advisory-locked Drizzle migrations on API boot                               |
| `STORAGE_DRIVER`                                       | `local` (`s3` in Dokploy)  | `local` filesystem or `s3` (RustFS / R2 / B2 / AWS S3)                           |
| `REDIS_URL`                                            | _(empty)_                  | Optional Redis URL for shared catalog cache, rate limits, and auth session cache |
| `CATALOG_CACHE_TTL_SECONDS`                            | `300`                      | TTL for cached public catalog JSON responses                                     |
| `BETTER_AUTH_SECRET`                                   | _(dev fallback)_           | Signing secret for admin sessions (32+ chars in prod)                            |
| `API_REPLICAS` / `STUDENT_REPLICAS` / `ADMIN_REPLICAS` | `1`                        | Horizontal replica counts in `docker-compose.dokploy.yml`                        |

## Documentation

Engineering and UX reference guides live under [`docs/`](./docs):

- Architecture & Clean Code: [`docs/clean-architecture-reference.md`](./docs/clean-architecture-reference.md), [`docs/clean-code-reference.md`](./docs/clean-code-reference.md)
- UI, UX & Testing Standards: [`docs/ui-design-reference.md`](./docs/ui-design-reference.md), [`docs/ux-reference.md`](./docs/ux-reference.md), [`docs/testing-reference.md`](./docs/testing-reference.md)
- Product Epics & Git Conventions: [`docs/epics/`](./docs/epics), [`docs/git-commit-guidelines.md`](./docs/git-commit-guidelines.md)

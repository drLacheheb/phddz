<div align="center">

<img src="packages/ui/public/icon-192.png" width="84" alt="PhDDZ logo" />

# PhDDZ

**Open, self-hosted archive of Algerian PhD entrance exams (_Concours de Doctorat_) and university course packs built with Astro, Hono, React, and PostgreSQL.**

[![CI](https://github.com/drLacheheb/phddz/actions/workflows/ci.yml/badge.svg)](https://github.com/drLacheheb/phddz/actions/workflows/ci.yml)
[![TypeScript](https://img.shields.io/badge/TypeScript-6.0-3178C6?logo=typescript&logoColor=white)](https://www.typescriptlang.org/)
[![Astro](https://img.shields.io/badge/Astro-7.2-BC52EE?logo=astro&logoColor=white)](https://astro.build/)
[![Hono](https://img.shields.io/badge/Hono-5.0-E36002?logo=hono&logoColor=white)](https://hono.dev/)
[![React](https://img.shields.io/badge/React-19.2-61DAFB?logo=react&logoColor=black)](https://react.dev/)
[![Docker](https://img.shields.io/badge/Deploy-Docker%20%7C%20Dokploy-2496ED?logo=docker&logoColor=white)](#production-deployment-dokploy)

</div>

---

**PhDDZ** replaces broken Drive links, low-quality phone scans, and scattered posts with a fast, structured, permanently hosted archive for Algerian students preparing for doctoral entrance exams. Public reading requires zero accounts or paywalls, runs in English and Arabic (RTL) with Light and Dark themes, and pairs a high-speed Astro SSR storefront with a private React curation studio and a Clean Architecture Hono API.

## Screenshots

<div align="center">
<table>
  <tr>
    <td align="center" width="50%">
      <img src="docs/screenshots/student-home-light.png" alt="PhDDZ Discovery Hub in Light Mode" width="420" /><br />
      <sub><b>Discovery Hub (Light Mode)</b>: Live archive counts, instant search, and quick entry points</sub>
    </td>
    <td align="center" width="50%">
      <img src="docs/screenshots/student-exams-dark.png" alt="PhDDZ Exams Archive in Dark Mode" width="420" /><br />
      <sub><b>PhD Exams Archive (Dark Mode)</b>: Faceted filtering by university, specialty, material, coeff, year, and language</sub>
    </td>
  </tr>
  <tr>
    <td align="center" width="50%">
      <img src="docs/screenshots/student-courses-arabic-rtl.png" alt="PhDDZ Course Packs in Arabic RTL" width="420" /><br />
      <sub><b>Course Packs (Arabic RTL)</b>: Full bilingual right-to-left interface with S1 to S10 semester and Cours/TD/TP filters</sub>
    </td>
    <td align="center" width="50%">
      <img src="docs/screenshots/student-material-hub.png" alt="PhDDZ Material Hub" width="420" /><br />
      <sub><b>Material Hub</b>: Unified study page linking past doctoral exams and university course packs per material</sub>
    </td>
  </tr>
  <tr>
    <td align="center" width="50%">
      <img src="docs/screenshots/admin-exams-studio.png" alt="PhDDZ Admin Curation Studio" width="420" /><br />
      <sub><b>Admin Curation Studio</b>: Protected taxonomy, exam publishing, and course sheet management</sub>
    </td>
    <td align="center" width="50%">
      <img src="docs/screenshots/admin-inbox-drawer.png" alt="PhDDZ Admin Submissions Inbox" width="420" /><br />
      <sub><b>Submissions Inbox</b>: Private contribution triage drawer with link copy, ZIP export, and safe file cleanup</sub>
    </td>
  </tr>
</table>
</div>

## Features

- **PhD Entrance Exams Archive (`/exams`)**
  - Organizes Algerian _Concours de Doctorat_ papers by university, year (2017 onward), specialty, coefficient (`Coeff 1` and `Coeff 3`), language (`FR` / `EN`), and canonical materials.
  - Instant in-browser PDF preview, automatic companion paper pairing (`Coeff 1` and `Coeff 3`), clean descriptive `/files/...` download URLs, and byte-range PDF streaming.
- **University Course Packs (`/courses`) & Material Hubs (`/materials`)**
  - Groups ordered _Cours_, _TD_, and _TP_ sheets across semesters (`S1` to `S10`) and tracks (`LMD` and `Ing`).
  - Automatically links every exam paper and course pack under canonical **Material Hubs** with multi-language search aliases (French, English, Arabic, and shorthand).
- **Zero-Friction Bilingual UX & SEO**
  - Full English and Arabic (RTL) localization, Light and Dark themes, instant alias-aware search, and strict mobile-first accessibility verified with `axe-core`.
  - Clean slug URLs, JSON-LD structured data, Open Graph localization, CDN-friendly `Cache-Control` headers, and automatic sharded XML sitemaps (`/sitemap.xml` and `/sitemaps/<shard>.xml`).
- **Community Contributions (`/contribute`) & Private Admin Studio**
  - Guided public drop box supporting file uploads, text/link notes, or both, with strict server-side Zod validation, magic-byte inspection, and distributed IP rate limiting.
  - Contributions stay strictly isolated inside a Better Auth protected Admin Inbox featuring status triage (`New`, `Reviewed`, `Done`, `Archived`), private curator notes, bulk ZIP downloads, and safe raw-file purging.
- **Built for Production Scale & Multi-Replica Deploys**
  - PostgreSQL B-tree indexing, SQL-level `COUNT(*)` / `LIMIT` / `OFFSET` pagination, `EXISTS` filter pushdown, and `GROUP BY` facet aggregation.
  - Zero-dependency pure-Node Redis RESP2 cache store providing shared catalog response caching with O(1) version invalidation on admin writes, distributed rate limits, and Better Auth session caching.
  - Advisory-locked startup migrations, dynamic Docker DNS resolution in Admin Nginx, and S3-compatible object storage (`local` disk in dev, RustFS / Cloudflare R2 / Backblaze B2 / AWS S3 in production).

## Architecture

PhDDZ is organized as a strict pnpm monorepo separating shared contracts, UI primitives, Astro SSR delivery, private Admin curation, and a Clean Architecture API:

```mermaid
flowchart LR
    user["Student Browser"] --> student["apps/student\nAstro SSR"]
    curator["Admin Browser"] --> admin["apps/admin\nReact SPA + Nginx"]
    student --> api["apps/api\nHono Clean Architecture API"]
    admin --> api
    api --> pg[("PostgreSQL\nPGlite in dev")]
    api --> redis[("Redis\nCache & Rate Limits")]
    api --> s3[("S3 / RustFS\nLocal disk in dev")]
```

| Workspace                                  | Responsibility                                                                                                                                                                                           |
| :----------------------------------------- | :------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| [`apps/api`](apps/api)                     | Hono + Drizzle ORM + Better Auth backend organized into Domain, Application (use cases & ports), Infrastructure (PostgreSQL/PGlite, local/S3 storage, memory/Redis cache), and Presentation HTTP layers. |
| [`apps/student`](apps/student)             | Astro SSR public archive built for sub-second reads, SEO metadata, clean `/files/...` PDF streaming, sharded sitemaps, and edge caching.                                                                 |
| [`apps/admin`](apps/admin)                 | React + TanStack Router + TanStack Query private curation studio served behind unprivileged Nginx with pre-compressed static assets and dynamic Docker DNS proxying.                                     |
| [`packages/contracts`](packages/contracts) | Shared Zod validation schemas, pagination builders, slug generators, and TypeScript DTO contracts across all apps.                                                                                       |
| [`packages/i18n`](packages/i18n)           | SSR-safe `i18next` setup, cookie/storage persistence, RTL direction helpers, and shared EN/AR dictionaries.                                                                                              |
| [`packages/ui`](packages/ui)               | Monochrome shadcn/ui design system, Tailwind CSS tokens, and brand/SEO image assets.                                                                                                                     |
| [`e2e`](e2e)                               | Playwright end-to-end, 360px mobile layout, UX/UI guardrail, SEO, and WCAG accessibility suites.                                                                                                         |

## Tech Stack

- **Language & Monorepo:** TypeScript `6.0`, `pnpm` `12.x` workspaces, Node.js `>= 22`
- **Backend API:** Hono `5.0`, Drizzle ORM `0.45`, Better Auth `1.7`, Zod `4.5`, `postgres.js` `4.2`, PGlite `0.6` (dev), `aws4fetch` (S3), pure-Node RESP2 Redis client
- **Public Frontend:** Astro `7.2` (`@astrojs/node` standalone SSR), React `19.2`, Tailwind CSS `4.3`, `i18next` `27.2`
- **Admin Studio:** React `19.2`, TanStack Router `1.167`, TanStack Query `5.102`, Vite `8.2`, unprivileged Nginx
- **Testing & Quality:** Vitest `5.1`, Playwright `1.65`, `@axe-core/playwright`, ESLint `10` (`--max-warnings=0`), Prettier `3.10`

## Getting Started

### Prerequisites

- **Node.js `>= 22`** and **`pnpm` `12.x`**
- No external databases or services are required for local development (PhDDZ runs with embedded **PGlite**, local filesystem storage, and an in-memory cache store out of the box).

### Local Development

```bash
# 1. Install dependencies
pnpm install

# 2. Create local environment file
cp .env.example .env

# 3. Apply database migrations to local PGlite
pnpm db:migrate

# 4. Run API (4000), Admin (5173), and Student (5174) in parallel
pnpm dev
```

Open:

- **Student Archive:** `http://localhost:5174`
- **Admin Studio:** `http://localhost:5173` (first launch redirects to `/setup` to provision the initial admin account)
- **API Health Check:** `http://localhost:4000/api/health`

### Self-Hosted Docker Compose

Run the full containerized stack locally with PostgreSQL (plus optional self-hosted S3 via RustFS and Redis profiles):

```bash
# Base stack (PostgreSQL + API + Student + Admin)
docker compose up --build

# Include self-hosted S3 (RustFS) and Redis cache
docker compose --profile s3 --profile redis up --build
```

### Production Deployment (Dokploy)

[`docker-compose.dokploy.yml`](docker-compose.dokploy.yml) is ready for **Dokploy** (Traefik + automatic Let's Encrypt HTTPS) and includes `postgres:17-alpine`, `redis:7-alpine`, `rustfs`, `api`, `student`, and `admin`:

1. Create a **Compose** service in Dokploy pointing at this repository with Compose Path `./docker-compose.dokploy.yml`.
2. Set the required secrets and URLs in Dokploy's **Environment** tab:
   ```env
   POSTGRES_PASSWORD=<strong-password>
   S3_ACCESS_KEY_ID=<strong-access-key>
   S3_SECRET_ACCESS_KEY=<strong-secret-key>
   BETTER_AUTH_SECRET=<random-32+-char-secret>
   BETTER_AUTH_URL=https://admin.yourdomain.com
   PUBLIC_SITE_URL=https://yourdomain.com
   ALLOWED_ORIGINS=https://yourdomain.com,https://admin.yourdomain.com
   ```
3. Map your domains in Dokploy's **Domains** tab:
   - `yourdomain.com` -> service `student`, container port `4321`
   - `admin.yourdomain.com` -> service `admin`, container port `8080`
4. _(Optional)_ Scale stateless services horizontally from Dokploy's **Environment** tab (keep `API_REPLICAS * DB_POOL_MAX < 90` for default PostgreSQL connection limits):
   ```env
   API_REPLICAS=2
   STUDENT_REPLICAS=2
   ADMIN_REPLICAS=1
   DB_POOL_MAX=20
   ```

## Configuration

All environment variables are documented in [`.env.example`](.env.example):

| Variable                                               | Default                    | Purpose                                                                                |
| :----------------------------------------------------- | :------------------------- | :------------------------------------------------------------------------------------- |
| `DATABASE_URL`                                         | `../../data/pglite`        | PGlite directory in dev or `postgres://...` URL in production                          |
| `DB_POOL_MAX`                                          | `20`                       | Maximum PostgreSQL connections per API replica                                         |
| `AUTO_MIGRATE`                                         | `false` (`true` in Docker) | Run advisory-locked Drizzle migrations automatically on API startup                    |
| `STORAGE_DRIVER`                                       | `local` (`s3` in Dokploy)  | `local` filesystem or `s3` (RustFS, Cloudflare R2, Backblaze B2, AWS S3)               |
| `REDIS_URL`                                            | _(empty)_                  | Optional Redis connection URL for shared catalog cache, rate limits, and auth sessions |
| `CATALOG_CACHE_TTL_SECONDS`                            | `300`                      | TTL for cached public catalog JSON responses                                           |
| `BETTER_AUTH_SECRET`                                   | _(dev fallback)_           | Session signing secret (minimum 32 characters in production)                           |
| `API_REPLICAS` / `STUDENT_REPLICAS` / `ADMIN_REPLICAS` | `1`                        | Horizontal replica counts in `docker-compose.dokploy.yml`                              |

## Testing & Code Quality

```bash
# Formatting, linting, and full monorepo type checking (zero warnings enforced)
pnpm format:check
pnpm lint
pnpm typecheck

# Unit & PGlite PostgreSQL integration test suites (250+ tests)
pnpm test

# Production builds (API 1.5 MB standalone bundle, Astro SSR, Admin SPA)
pnpm build

# End-to-end desktop, 360px mobile, SEO, and axe-core WCAG suites
pnpm test:e2e
```

## Documentation

Engineering standards, UX/UI references, and product specifications live in [`docs/`](docs):

- **Architecture & Code Quality:** [Clean Architecture](docs/clean-architecture-reference.md), [Clean Code](docs/clean-code-reference.md), [Testing Standards](docs/testing-reference.md)
- **Design & UX:** [UI Design Reference](docs/ui-design-reference.md), [UX Reference](docs/ux-reference.md)
- **Specs & Workflow:** [Product Epics](docs/epics), [Git Commit Guidelines](docs/git-commit-guidelines.md)

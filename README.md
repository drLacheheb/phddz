<div align="center">

<img src="packages/ui/public/icon-192.png" width="84" alt="PhDDZ logo" />

# PhDDZ

**Open-source archive of Algerian PhD entrance exams (_Concours de Doctorat_) and university course packs built with Astro, Hono, React, and PostgreSQL.**

[![CI](https://github.com/drLacheheb/phddz/actions/workflows/ci.yml/badge.svg)](https://github.com/drLacheheb/phddz/actions/workflows/ci.yml)
[![TypeScript](https://img.shields.io/badge/TypeScript-6.0-3178C6?logo=typescript&logoColor=white)](https://www.typescriptlang.org/)
[![Astro](https://img.shields.io/badge/Astro-7.2-BC52EE?logo=astro&logoColor=white)](https://astro.build/)
[![Hono](https://img.shields.io/badge/Hono-5.0-E36002?logo=hono&logoColor=white)](https://hono.dev/)
[![React](https://img.shields.io/badge/React-19.2-61DAFB?logo=react&logoColor=black)](https://react.dev/)
[![PostgreSQL](https://img.shields.io/badge/PostgreSQL-17-4169E1?logo=postgresql&logoColor=white)](https://www.postgresql.org/)

</div>

---

**PhDDZ** replaces broken Drive links, low-quality phone scans, and scattered posts with a fast, structured, permanent archive for Algerian students preparing for doctoral entrance exams. Public reading requires zero accounts or paywalls, runs in English and Arabic (RTL) with Light and Dark themes, and pairs a high-speed Astro SSR storefront with a private React curation studio and a Clean Architecture Hono API.

## Screenshots

### Desktop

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
      <img src="docs/screenshots/student-contribute-light.png" alt="PhDDZ Community Contributions page" width="420" /><br />
      <sub><b>Community Contributions</b>: Guided 3-mode drop box for files, Drive links/notes, or both with zero login</sub>
    </td>
    <td align="center" width="50%">
      <img src="docs/screenshots/admin-exams-studio.png" alt="PhDDZ Admin Curation Studio" width="420" /><br />
      <sub><b>Admin Curation Studio</b>: Protected exam publishing, quick filters, and metadata management</sub>
    </td>
  </tr>
  <tr>
    <td align="center" width="50%">
      <img src="docs/screenshots/admin-inbox-drawer.png" alt="PhDDZ Admin Submissions Inbox" width="420" /><br />
      <sub><b>Submissions Inbox</b>: Private contribution triage drawer with link copy, ZIP export, and safe file cleanup</sub>
    </td>
    <td align="center" width="50%">
      <img src="docs/screenshots/admin-categories-light.png" alt="PhDDZ Categories and Search Aliases Drawer" width="420" /><br />
      <sub><b>Categories &amp; Aliases</b>: Multilingual taxonomy curation with French, English, Arabic, and shorthand search aliases</sub>
    </td>
  </tr>
</table>
</div>

### Mobile

<div align="center">
<table>
  <tr>
    <td align="center" width="33%">
      <img src="docs/screenshots/mobile-student-exams-light.png" alt="PhDDZ Mobile PhD Exams in Light Mode" width="240" /><br />
      <sub><b>Mobile Exams (Light)</b>: Compact filters, material pills, and touch-friendly preview/download cards</sub>
    </td>
    <td align="center" width="33%">
      <img src="docs/screenshots/mobile-student-contribute-dark.png" alt="PhDDZ Mobile Contribute in Dark Mode" width="240" /><br />
      <sub><b>Mobile Contribute (Dark)</b>: Step-by-step contribution mode picker sized for phone screens</sub>
    </td>
    <td align="center" width="33%">
      <img src="docs/screenshots/mobile-admin-bottom-drawer.png" alt="PhDDZ Mobile Admin Bottom Drawer" width="240" /><br />
      <sub><b>Mobile Admin Drawer</b>: Responsive bottom sheet for publishing and editing papers on mobile</sub>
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
  - Clean slug URLs, JSON-LD structured data, Open Graph localization, edge-friendly `Cache-Control` headers, and automatic sharded XML sitemaps (`/sitemap.xml` and `/sitemaps/<shard>.xml`).
- **Community Contributions (`/contribute`) & Private Admin Studio**
  - Guided public drop box supporting file uploads, text/link notes, or both, with strict server-side Zod validation, magic-byte inspection, and distributed IP rate limiting.
  - Contributions stay strictly isolated inside a Better Auth protected Admin Inbox featuring status triage (`New`, `Reviewed`, `Done`, `Archived`), private curator notes, bulk ZIP downloads, and safe raw-file purging.
- **Built for Scale & Reliability**
  - PostgreSQL B-tree indexing, SQL-level `COUNT(*)` / `LIMIT` / `OFFSET` pagination, `EXISTS` filter pushdown, and `GROUP BY` facet aggregation.
  - Zero-dependency pure-Node Redis RESP2 cache store providing shared catalog response caching with O(1) version invalidation on admin writes, distributed rate limits, and Better Auth session caching.
  - Advisory-locked migrations, S3-compatible object storage (`local` disk in development), and stateless horizontal scaling across API and frontend instances.

## Architecture

PhDDZ is organized as a strict pnpm monorepo separating shared contracts, UI primitives, Astro SSR delivery, private Admin curation, and a Clean Architecture API:

```mermaid
flowchart LR
    user["Student Browser"] --> student["apps/student\nAstro SSR"]
    curator["Admin Browser"] --> admin["apps/admin\nReact SPA"]
    student --> api["apps/api\nHono Clean Architecture API"]
    admin --> api
    api --> pg[("PostgreSQL\nPGlite in dev")]
    api --> redis[("Redis\nCache & Rate Limits")]
    api --> s3[("S3 Object Storage\nLocal disk in dev")]
```

| Workspace                                  | Responsibility                                                                                                                                                                                           |
| :----------------------------------------- | :------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| [`apps/api`](apps/api)                     | Hono + Drizzle ORM + Better Auth backend organized into Domain, Application (use cases & ports), Infrastructure (PostgreSQL/PGlite, local/S3 storage, memory/Redis cache), and Presentation HTTP layers. |
| [`apps/student`](apps/student)             | Astro SSR public archive built for sub-second reads, SEO metadata, clean `/files/...` PDF streaming, sharded sitemaps, and edge caching.                                                                 |
| [`apps/admin`](apps/admin)                 | React + TanStack Router + TanStack Query private curation studio with taxonomy, exam, course pack, and inbox management.                                                                                 |
| [`packages/contracts`](packages/contracts) | Shared Zod validation schemas, pagination builders, slug generators, and TypeScript DTO contracts across all apps.                                                                                       |
| [`packages/i18n`](packages/i18n)           | SSR-safe `i18next` setup, cookie/storage persistence, RTL direction helpers, and shared EN/AR dictionaries.                                                                                              |
| [`packages/ui`](packages/ui)               | Monochrome shadcn/ui design system, Tailwind CSS tokens, and brand/SEO image assets.                                                                                                                     |
| [`e2e`](e2e)                               | Playwright end-to-end, 360px mobile layout, UX/UI guardrail, SEO, and WCAG accessibility suites.                                                                                                         |

## Tech Stack

- **Language & Monorepo:** TypeScript `6.0`, `pnpm` `12.x` workspaces, Node.js `26` in CI
- **Backend API:** Hono `5.0`, Drizzle ORM `0.45`, Better Auth `1.7`, Zod `4.5`, `postgres.js` `4.2`, PGlite `0.6` (dev), `aws4fetch` (S3), pure-Node RESP2 Redis client
- **Public Frontend:** Astro `7.2` (`@astrojs/node` standalone SSR), React `19.2`, Tailwind CSS `4.3`, `i18next` `27.2`
- **Admin Studio:** React `19.2`, TanStack Router `1.167`, TanStack Query `5.102`, Vite `8.2`
- **Testing & Quality:** Vitest `5.1`, Playwright `1.65`, `@axe-core/playwright`, ESLint `10` (`--max-warnings=0`), Prettier `3.10`

## Local Development

### Prerequisites

- **Node.js `26`** (same as CI) and **`pnpm` `12.x`**. On Node.js 22, use at least `22.23.4` for Astro and native TypeScript execution.
- No external databases or services are required for local development (PhDDZ runs with embedded **PGlite**, local filesystem storage, and an in-memory cache store out of the box).

### Setup & Run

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
- **Admin Studio:** `http://localhost:5173` (first launch redirects to `/setup` to create a local admin account)
- **API Health Check:** `http://localhost:4000/api/health`

## Testing & Code Quality

```bash
# Formatting, linting, and full monorepo type checking (zero warnings enforced)
pnpm format:check
pnpm lint
pnpm typecheck

# Unit, PGlite integration and automation tests
pnpm test

# Run just the automation tests (no containers or browsers needed)
pnpm test:automation

# Production builds across API, Student, and Admin
pnpm build

# End-to-end desktop, 360px mobile, SEO, and axe-core WCAG suites
pnpm exec playwright install --with-deps chromium firefox webkit
pnpm test:e2e

# PDF scan rendering, scroll, rotation and recovery in all three browsers
pnpm test:pdf

# Production images with local storage, then PostgreSQL, Redis and RustFS (choose one engine)
pnpm test:production
CONTAINER_ENGINE=podman pnpm test:production

# Lighthouse audits against the built Student app
pnpm test:lighthouse

# Optional Chromium network benchmark (run separately from test:pdf)
pnpm test:pdf:performance
```

The [production test runner](e2e/production/run.ts) builds each image once and tests both
storage configurations. It needs Docker Compose 2.24.4+ (also as the Compose provider
for Podman), Playwright Chromium, and free loopback ports `4183` and `4332`.
Run one instance at a time.
See [production verification](docs/testing-reference.md#5-production-verification) for startup checks and cleanup.

Both apps use `ui/pdf-assets` to serve PDF.js resources from the installed package.
The production builds place the versioned resources under `/assets/pdfjs/` (Admin)
and `/_astro/pdfjs/` (Student). Keep these directories with their respective builds.
The Admin image expands the Nginx resolver from the container network at startup.

The benchmark compares streaming and byte-range strategies on a synthetic 50-page
document. Times are in milliseconds and transfer counts are PDF body bytes measured
by Chromium. Results depend on document layout, browser and network conditions.

## Deploying with Dokploy

CI builds and tests the API, Admin and Student images on native Linux AMD64 and ARM64
runners. Pull requests and ordinary `main` pushes only verify the images.
When ready, [publish a GitHub release](https://github.com/drLacheheb/phddz/releases/new)
with a stable tag such as `v1.2.3`. CI verifies the tagged commit and publishes all
three images to GHCR as `1.2.3` after all checks pass. The release marked **Latest**
on GitHub also updates `latest`. On each manual deployment,
[`docker-compose.dokploy.yml`](docker-compose.dokploy.yml) pulls `latest` by default.
Set `IMAGE_TAG` to pin a version, or use all four values from the workflow summary
to pin the exact images.

Read the [deployment guide](docs/deployment-reference.md) before first launch.
Docker selects the matching architecture automatically. Complete administrator setup privately.

## Documentation

Engineering standards, UX/UI references, and product specifications live in [`docs/`](docs):

- **Architecture & Code Quality:** [Clean Architecture](docs/clean-architecture-reference.md), [Clean Code](docs/clean-code-reference.md), [Testing Standards](docs/testing-reference.md)
- **Design & UX:** [UI Design Reference](docs/ui-design-reference.md), [UX Reference](docs/ux-reference.md)
- **Specs & Workflow:** [Product Epics](docs/epics), [Git Commit Guidelines](docs/git-commit-guidelines.md)

# PhDDZ

An open, self-hosted archive of Algerian PhD entrance exams (_Concours de Doctorat_) and university course materials, starting with Computer Science.

> **Status:** Early development. The core backend and admin curation studio are underway; the public archive is coming next.

## Why PhDDZ

Preparing for Algerian PhD entrance exams usually means hunting through broken Drive links, blurry phone scans, and scattered social media posts. PhDDZ brings past exams and core CS study sheets together in one fast, structured, permanently hosted library.

## What is planned

- **PhD Entrance Exams Archive:** Curated, clean PDFs organized by university, year (from 2017 onward), specialty, coefficient (`Coeff 1` and `Coeff 3`), language (`FR` / `EN`), and canonical materials.
- **Course Materials (`S1` to `S10`):** Organized _Cours_, _TDs_, and _TPs_ linked directly to the materials tested in PhD exams.
- **Zero friction:** No login, no paywalls, instant in-browser PDF preview, and clean descriptive download filenames.
- **Community contributions:** Public drop box for students to submit missing exams and course sheets for review.

## Monorepo overview

- `apps/api`: Hono + Drizzle ORM (PGlite in dev, PostgreSQL in prod) + Better Auth backend following Clean Architecture
- `apps/admin`: React + TanStack Router + TanStack Query curation studio
- `apps/student`: Astro SSR public archive built for speed and SEO
- `packages/contracts`: Shared Zod schemas and TypeScript contracts
- `packages/i18n`: Shared SSR-safe `i18next` configuration, RTL helpers, and common dictionaries
- `packages/ui`: Shared monochrome shadcn/ui design system

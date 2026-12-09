# Epic 4: Instant Search & Discovery

**Goal:** Solve slow, frustrating search across Algerian CS resources with instant free text search (enriched with bilingual and shorthand aliases) and fast entry into active archive content.

## User Stories _(Living drafts, refine before Sprint 3 commitment)_

### US-4.1: Search Across Exams and Courses Instantly

- **Size / Priority:** `3 pts` | `P1` | **Target:** [Sprint 3 (Candidate)](../sprints/sprint-03-search-and-contributions.md)
- **Story:** As a **PhD Exam Candidate**, I want to search across PhD exams and university course packs using free text combinations of universities, specialties, years, semesters, and materials, **so that** I locate the right PDFs in seconds without navigating multiple menus.
- **Acceptance Tests:**
  - Given a multi term query combining facets (e.g., `"USTHB AI 2025"` or `"compilation S5"`), when searched, then results matching all terms rank first and clearly distinguish PhD _Épreuves_ from Course Packs.
  - Given accented or mixed case input (e.g., `"reseaux"` vs `"Réseaux"`, `"USTHB"` vs `"usthb"`), when searched, then matching ignores letter case and accents (`CON-5`).
  - Given a query with zero matches, then a clear empty state appears with direct paths to browse Exams, browse Courses, or submit a request via Contribute.

### US-4.2: Spot Newly Published Resources & Active Subjects on Arrival

- **Size / Priority:** `2 pts` | `P2` | **Target:** [Sprint 3 (Candidate)](../sprints/sprint-03-search-and-contributions.md)
- **Story:** As a **PhD Exam Candidate**, I want to see live archive totals, active universities and materials, and recently published exams or course packs as soon as I arrive, **so that** I can immediately tell what is new and jump straight into areas that actually have content.
- **Acceptance Tests:**
  - Given a visitor arriving at the site, search and direct entry into PhD Exams, Courses, Materials, and Contribute are immediately accessible (`CON-5`).
  - Given published records in the archive, displayed archive totals match the exact counts of published PhD _Épreuves_, non empty Course Packs, and Universities with content.
  - Given highlighted Universities and Materials shown on arrival, every item leads directly to a view containing `>= 1` published documents (`CON-6`).
  - Given newly published exams or course packs, the recently added list displays them in reverse chronological order and lets the candidate open or preview them directly.

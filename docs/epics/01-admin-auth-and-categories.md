# Epic 1: Admin Workspace, Categories & Search Aliases

**Goal:** Protect curation workflows behind private admin authentication, maintain clean canonical Algerian CS categories (Universities, Materials, Specialties) from Day 1, and enrich categories with bilingual search aliases when search lands in Sprint 3.

## User Stories

### US-1.1: Authenticate Into Private Admin Workspace

- **Size / Priority:** `2 pts` | `P1` | **Target:** [Sprint 1](../sprints/sprint-01-phd-exams-core.md)
- **Story:** As a **Curator / Admin**, I want private authenticated access to the administration workspace, **so that** only authorized admins can view student submissions and manage published archive files while public visitors stay login free.
- **Acceptance Tests:**
  - Given an unauthenticated visitor, when attempting to open the admin workspace or perform any admin or inbox action, then access is denied and no admin data is exposed.
  - Given valid provisioned admin credentials, when submitting admin login, then an authenticated admin session starts and grants access to inbox, catalog, and category management.
  - Given invalid credentials or repeated failed login attempts, when submitting admin login, then access is rejected with a generic error and rate limiting activates.
  - Given an authenticated admin, when logging out, then the session is invalidated immediately and subsequent admin requests are rejected.
  - When visiting any public area of the site, there is no public sign up flow or login prompt (`CON-4`).

### US-1.2: Define Canonical Universities, Materials & Specialties

- **Size / Priority:** `2 pts` | `P1` | **Target:** [Sprint 1](../sprints/sprint-01-phd-exams-core.md)
- **Story:** As a **Curator / Admin**, I want to create, rename, and safeguard canonical lists of Algerian universities, CS materials, and PhD specialties, **so that** every published exam and course pack uses consistent spelling with zero duplicate variants.
- **Acceptance Tests:**
  - Given a new canonical University (e.g., `USTHB`), Material (e.g., `Algorithms & Complexity`), or Specialty (e.g., `Artificial Intelligence`), when saved by an admin, then it becomes immediately available when tagging exams (and course packs once introduced in Sprint 2).
  - Given an already existing canonical name (ignoring letter case), when attempting to create a duplicate entry, then validation rejects it with a clear error.
  - Given an existing canonical University, Material, or Specialty whose name is updated, when saved, then all linked PhD exams (and course packs once introduced) immediately reflect the updated name without breaking any links or downloads (`CON-1`).
  - Given a category item currently referenced by one or more published items, when an admin attempts to delete it, then deletion is blocked (or requires explicit reassignment) so no orphaned records are created.

### US-1.3: Attach Bilingual & Shorthand Search Aliases to Categories

- **Size / Priority:** `2 pts` | `P2` | **Target:** [Sprint 3 (Candidate)](../sprints/sprint-03-search-and-contributions.md) _(Living draft, refine before Sprint 3 commitment)_
- **Story:** As a **Curator / Admin**, I want to attach French, English, and shorthand search aliases to canonical universities, materials, and specialties, **so that** students searching common Algerian CS abbreviations immediately match the right canonical entries.
- **Acceptance Tests:**
  - Given aliases added to a canonical entry (e.g., `algo, algorithmique, complexité` on `Algorithms & Complexity`; `Bab Ezzouar, Houari Boumediene` on `USTHB`), when saved, then public search (`US-4.1`) immediately finds linked exams and course packs using any of those aliases.
  - Given an alias removed from a canonical entry, when saved, then public search stops matching that removed alias while canonical name matching continues working normally.
  - Given duplicate aliases on the same entry (ignoring case or extra whitespace), when saved, then duplicates are normalized cleanly.

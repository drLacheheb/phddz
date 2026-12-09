# Epic 6: Demand Driven Enhancements _(Future / Candidate Epics)_

**Goal:** Capture valuable Post V1 ideas as coarse placeholders sized to the horizon (Mike Cohn Ch. 7 & Ch. 14) to be refined and scheduled **only** if a broad group of Algerian CS students actively requests them after launch.

## Candidate Epics & Stories _(Uncommitted, avoid thinking too far ahead)_

### US-6.1: View & Download Verified Solution PDFs Alongside Exams and Sheets

- **Size / Priority:** `5 pts` | `P3` | **Target:** Release Backlog (Post V1)
- **Story:** As a **PhD Exam Candidate**, I want to filter for, preview, and download clean admin verified solution PDFs directly alongside their PhD _épreuve_ or TD/TP sheet, **so that** I can check my answers without hunting through unverified chat screenshots.
- **Acceptance Tests _(To refine when demand is validated; pair with a companion Curator / Admin story to attach verified solution PDFs when scheduled)_:**
  - Given an exam or course sheet with an attached verified solution PDF, when viewing it, then a clear provenance label (e.g., `Official` vs. `Verified Community`) plus preview and download options appear directly beside the original sheet.
  - Given public exam and course filters, filtering for items with solutions returns only entries that have a verified solution attached.

### US-6.2: Bulk Download an Entire Course Pack as ZIP

- **Size / Priority:** `3 pts` | `P3` | **Target:** Release Backlog (Post V1)
- **Story:** As a **CS University Student**, I want to download all `Cours`, `TD`, and `TP` PDFs of a course pack in a single cleanly structured ZIP archive, **so that** I can save an entire semester's materials offline in one action.
- **Acceptance Tests _(To refine when demand is validated)_:**
  - Downloading a Course Pack as ZIP generates a cleanly named archive containing organized subfolders (`Cours/`, `TDs/`, `TPs/`) with clean PDF filenames matching individual downloads.

### US-6.3: Full Text Search Inside Curated PDF Contents _(Needs Spike)_

- **Size / Priority:** `5 pts` _(Spike required before sprint commitment)_ | `P3` | **Target:** Release Backlog (Post V1)
- **Story:** As a **PhD Exam Candidate**, I want search to match concepts inside the selectable text of curated Typst generated PDFs (such as `"Dijkstra"`, `"NP-complet"`, or `"B+ tree"`), **so that** I can find every exam or TD covering a specific algorithm or theorem even when it is not in the title.
- **Acceptance Tests _(To refine after Technical Spike)_:**
  - Newly published or replaced curated PDFs become searchable by their text content without blocking admin publishing.
  - Public search surfaces relevant exams and sheets matching concepts inside the PDF body alongside metadata matches.

### US-6.4: Track Exam Revision Progress Without an Account

- **Size / Priority:** `2 pts` | `P3` | **Target:** Release Backlog (Post V1)
- **Story:** As a **PhD Exam Candidate**, I want to bookmark or mark PhD exams as solved on my own device without creating an account, **so that** I can track my revision checklist while keeping the platform completely login free.
- **Acceptance Tests _(To refine when demand is validated)_:**
  - Marking an exam as "Solved" or "Saved" stays saved on the same device across visits with zero account creation (`CON-4`) and supports filtering by saved or unsolved items.

# Epic 3: University Course Packs (`S1` to `S10`) & Material Hubs

**Goal:** Organize Algerian CS university `Cours`, `TD`, and `TP` PDFs into structured `S1` to `S10` Course Packs (unifying LMD and 5 year Engineering paths) and bridge them seamlessly to PhD exams through shared canonical Material Hubs.

## User Stories _(Living drafts, refine before Sprint 2 commitment)_

### US-3.1: Publish a University Course Pack with Ordered Sheets

- **Size / Priority:** `3 pts` | `P1` | **Target:** [Sprint 2 (Candidate)](../sprints/sprint-02-courses-and-material-hubs.md)
- **Story:** As a **Curator / Admin**, I want to create a university course pack (`University`, `Material`, `Semester S1 to S10`, `Academic Year`, `Language`, optional `Track` label such as `LMD` or `Ing`) and publish ordered clean `Cours`, `TD`, and `TP` PDFs inside it, **so that** semester resources are neatly grouped rather than scattered as loose files.
- **Acceptance Tests:**
  - Given valid pack metadata (`University`, `Material`, `Semester` from `S1` to `S10`, `Academic Year`, `Language`, optional `Track`), when created by an admin, then the Course Pack is saved and ready to receive ordered sheets.
  - Given one or multiple valid PDF files uploaded into a pack under category `Cours`, `TD`, or `TP` with titles and display order (e.g., `TD 01`, `TD 02`), when published, then those sheets appear in that exact order and remain downloadable even if pack metadata is later renamed (`CON-1`).
  - Given non PDF files uploaded to a Course Pack, when submitted, then validation rejects them with a clear error (`CON-2`).

### US-3.2: Browse & Filter University Course Packs

- **Size / Priority:** `3 pts` | `P1` | **Target:** [Sprint 2 (Candidate)](../sprints/sprint-02-courses-and-material-hubs.md)
- **Story:** As a **CS University Student**, I want to browse and filter university course packs by university, material, semester (`S1` to `S10`), academic year, language, and available resource types (`Cours`, `TD`, `TP`), **so that** I can locate the exact semester materials for my module without scrolling past hundreds of individual sheets.
- **Acceptance Tests:**
  - Given published Course Packs containing at least one sheet, when browsing the Course Packs catalog, then each pack displays University, Material, Semester (`S1` to `S10`), Academic Year, Language, optional Track label (`LMD`/`Ing`) when present, and accurate per category sheet counts (e.g., `6 TDs, 4 TPs, 1 Cours`).
  - Given a Course Pack with `0` uploaded sheets, when any public listing or filter runs, then that empty pack is excluded (`CON-6`).
  - Given filters for `Semester = S5` and `Has TP = true`, when applied, then only `S5` Course Packs containing at least one `TP` sheet are returned.
  - Given a semester filter view, `S1` to `S10` options remain clearly understandable to both LMD (`L1` to `M2`) and 5 year Engineering (`1st` to `5th year`) students.

### US-3.3: Inspect, Preview & Download Sheets Inside a Course Pack

- **Size / Priority:** `2 pts` | `P1` | **Target:** [Sprint 2 (Candidate)](../sprints/sprint-02-courses-and-material-hubs.md)
- **Story:** As a **CS University Student**, I want to open a course pack to see its `Cours`, `TDs`, and `TPs` separated and ordered cleanly with instant preview and download for every sheet, **so that** I can inspect and save exactly the sheets I need.
- **Acceptance Tests:**
  - Given a Course Pack containing sheets across `Cours`, `TD`, and `TP`, when opened, then sheets are grouped by category and shown in the admin's explicit display order (`TD 01`, `TD 02`, etc.).
  - Given a category with zero sheets in that pack (e.g., no `Cours` uploaded yet), then that empty category is omitted so students never navigate into empty sections (`CON-6`).
  - Given any sheet in the pack, when selecting Preview, then the hosted PDF opens cleanly in the browser across mobile and desktop viewports (`CON-5`).
  - Given any sheet in the pack, when selecting Download, then the PDF downloads directly from self hosted storage with a clean generated filename (e.g., `USTHB_S5_Compilation_TD02.pdf`) (`CON-1`, `CON-4`).

### US-3.4: Study All Exams & Courses via Material Hubs

- **Size / Priority:** `3 pts` | `P1` | **Target:** [Sprint 2 (Candidate)](../sprints/sprint-02-courses-and-material-hubs.md)
- **Story:** As a **PhD Exam Candidate**, I want to open a dedicated hub for any CS material (and browse a directory of available materials), **so that** selecting a Material tag on a PhD exam immediately shows me every PhD exam testing that material alongside every university's TDs, TPs, and courses for studying it.
- **Acceptance Tests:**
  - Given a Material tag displayed on any PhD _épreuve_ or Course Pack, when selected, then the student opens that Material's hub directly.
  - Given a Material hub (e.g., `Machine Learning`), when opened, then it displays two clearly separated lists: (1) all published PhD _épreuves_ tagged with that Material and (2) all non empty university Course Packs for that Material, each supporting preview, opening, and download.
  - Given the Materials directory, when opened, then only canonical Materials with at least one published PhD _épreuve_ or non empty Course Pack appear, displaying accurate exam and course pack counts (`CON-6`).

### US-3.5: Update, Reorder, or Remove Course Packs and Sheets

- **Size / Priority:** `2 pts` | `P2` | **Target:** [Sprint 2 (Candidate)](../sprints/sprint-02-courses-and-material-hubs.md)
- **Story:** As a **Curator / Admin**, I want to edit course pack details, reorder or rename sheets, replace a sheet PDF, or delete obsolete sheets and packs, **so that** semester packs stay accurate and tidy over time.
- **Acceptance Tests:**
  - Given existing sheets inside a Course Pack, when the admin reorders, renames, replaces a PDF, or deletes a sheet, then public pack views and sheet counts update immediately and deleted or superseded PDFs are removed from server storage.
  - Given an admin deletes an entire Course Pack with confirmation, then the pack disappears from all public listings and all of its stored sheet PDFs are removed cleanly.

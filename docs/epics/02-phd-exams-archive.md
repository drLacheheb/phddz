# Epic 2: PhD Exams Archive (_Concours de Doctorat_)

**Goal:** Enable admins to publish and maintain clean curated PhD exam papers (_épreuves_ separated by `Coeff 1` and `Coeff 3`, tagged with multiple CS Materials) and let PhD candidates filter, preview, and download them in seconds.

## User Stories

### US-2.1: Publish a PhD Exam Paper

- **Size / Priority:** `3 pts` | `P1` | **Target:** [Sprint 1](../sprints/sprint-01-phd-exams-core.md)
- **Story:** As a **Curator / Admin**, I want to publish a clean PDF as an individual PhD exam paper (_épreuve_) tagged with university, year, specialty, coefficient (`1` or `3`), original language (`FR`/`EN`), and one or more materials, **so that** candidates can immediately find and download it from our self hosted archive.
- **Acceptance Tests:**
  - Given a valid PDF file and required metadata (`University`, `Year`, `Specialty`, `Coeff` in `{1, 3}`, `Language` in `{FR, EN}`, and `>= 1` `Material` tags), when submitted by an admin, then the _épreuve_ is published immediately and downloadable directly from our server (`CON-1`).
  - Given a non PDF file or missing required metadata, when submitted, then validation rejects the upload with a clear error and nothing is published (`CON-2`).
  - Given an _épreuve_ published with multiple Material tags, when inspected publicly, then all assigned Material tags appear accurately on that entry.

### US-2.2: Browse & Filter PhD Exam Papers

- **Size / Priority:** `3 pts` | `P1` | **Target:** [Sprint 1](../sprints/sprint-01-phd-exams-core.md)
- **Story:** As a **PhD Exam Candidate**, I want to browse and filter individual PhD exam papers (_épreuves_) by university, specialty, coefficient (`Coeff 1` or `Coeff 3`), year, language, and one or more material tags, **so that** I can immediately find the exact past exams relevant to my target concours.
- **Acceptance Tests:**
  - Given published `Coeff 1` and `Coeff 3` _épreuves_ for the same university, year, and specialty, when listing PhD exams, then each _épreuve_ appears as its own separate entry showing specialty, coefficient (`Coeff 1` / `Coeff 3`), university, year, original language, and selectable Material tags.
  - Given an _épreuve_ tagged with multiple Materials (e.g., `Machine Learning`, `Deep Learning`, `NLP`), when filtering by any one (or combination) of those Materials, then that _épreuve_ appears accurately in the filtered results.
  - Given multiple active filters (e.g., `University = USTHB`, `Specialty = AI`, `Coeff = 3`, `Year = 2025`), when applied, then only _épreuves_ satisfying all selected filters are shown, and filter counts reflect real published items (`CON-6`).
  - Given a filter combination matching zero _épreuves_, when results are shown, then a clear empty state with a simple way to reset active filters is provided.

### US-2.3: Preview a PhD Exam Paper & Jump to Companion Paper

- **Size / Priority:** `2 pts` | `P2` | **Target:** [Sprint 1](../sprints/sprint-01-phd-exams-core.md)
- **Story:** As a **Low Bandwidth Mobile Crammer**, I want to preview a PhD exam PDF directly in my browser before downloading it and jump straight to its companion `Coeff 1` or `Coeff 3` paper if available, **so that** I verify the exact paper on my phone without wasting data on wrong downloads or hunting for the other half of the concours.
- **Acceptance Tests:**
  - Given any published PhD _épreuve_, when previewing it, then the self hosted PDF opens legibly in the browser alongside its metadata, selectable Material tags, and direct Download option, without forcing a download (`CON-4`, `CON-5`).
  - Given both `Coeff 1` and `Coeff 3` _épreuves_ exist for the same `University + Year + Specialty`, when previewing one paper, then a direct link to open the companion _épreuve_ appears automatically without manual admin linking.
  - Given only one _épreuve_ exists for a `University + Year + Specialty`, when previewing it, then no broken or empty companion link is displayed.

### US-2.4: Download a PhD Exam Paper with a Clean Filename

- **Size / Priority:** `1 pt` | `P1` | **Target:** [Sprint 1](../sprints/sprint-01-phd-exams-core.md)
- **Story:** As a **PhD Exam Candidate**, I want to download any PhD exam paper in one action directly from the server with a clean, structured filename, **so that** my local revision folder stays organized without renaming files manually.
- **Acceptance Tests:**
  - Given any published PhD _épreuve_, when triggering Download, then the PDF downloads directly from self hosted storage (`CON-1`) without login, extra steps, or external redirects (`CON-4`).
  - When the downloaded file is saved, its filename is clean, safe for all operating systems, and derived from metadata (e.g., `USTHB_2025_AI_Coeff3_FR.pdf`) rather than the admin's original local upload filename.
  - Given an _épreuve_ whose metadata or linked university/material name was edited after initial upload, when downloading afterward, then the download still succeeds with an updated clean filename reflecting the latest metadata.

### US-2.5: Edit, Replace, or Remove a Published PhD Exam Paper

- **Size / Priority:** `2 pts` | `P2` | **Target:** [Sprint 1](../sprints/sprint-01-phd-exams-core.md)
- **Story:** As a **Curator / Admin**, I want to update metadata, replace the PDF with a corrected version, or delete an existing PhD exam paper, **so that** I can fix typos or tagging mistakes cleanly without leaving dead files behind.
- **Acceptance Tests:**
  - Given an existing published _épreuve_, when the admin updates its metadata (including adding or removing Material tags), then public exam listings, filters, and future download filenames immediately reflect the changes without breaking access.
  - Given an existing published _épreuve_, when the admin uploads a replacement PDF, then subsequent previews and downloads serve the new PDF and the old superseded PDF is removed from storage.
  - Given an existing published _épreuve_, when the admin deletes it with confirmation, then it disappears from all public listings and its stored PDF is removed from server storage.

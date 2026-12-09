# Epic 5: Decoupled Community Contribution Inbox

**Goal:** Keep the collaborative spirit of Algerian student Telegram groups alive through a zero friction, no login drop box for raw files, Drive links, and requests, strictly decoupled from public publishing and paired with a lean Admin Inbox.

## User Stories _(Living drafts, refine before Sprint 3 commitment)_

### US-5.1: Submit Raw Files, External Links, or Requests Without Login

- **Size / Priority:** `3 pts` | `P1` | **Target:** [Sprint 3 (Candidate)](../sprints/sprint-03-search-and-contributions.md)
- **Story:** As a **Community Contributor**, I want to send multiple raw files (exam photos, PDFs, ZIPs), external links (such as Google Drive URLs), or text notes and requests directly to the admin without logging in, **so that** contributing useful study materials takes seconds and never feels like filling out an exam form.
- **Acceptance Tests:**
  - Given an anonymous visitor submitting a contribution with one or multiple allowed files (images, PDFs, or ZIP archives) and zero notes, then the submission succeeds and is saved privately in the Admin Inbox (`CON-4`).
  - Given an anonymous visitor submitting **text or links only** (e.g., a Google Drive folder link and short description) with zero files, then the submission succeeds and is saved privately in the Admin Inbox.
  - Given an anonymous visitor submitting both files and text or links (plus an optional contributor name or handle, defaulting to `Anonymous`), then all items are saved together under one submission entry.
  - Given an empty submission with neither files nor text, when submitted, then validation rejects it with a clear message.
  - Given an unsupported file type (e.g., `.exe`, `.sh`), an oversized upload exceeding configured limits, or rapid spam bursts, when submitted, then the server rejects the request cleanly with clear feedback without losing the user's typed text (`CON-7`).
  - Given any successful submission, zero uploaded files or notes ever appear anywhere in the public archive (`CON-2`).

### US-5.2: Review, Download & Purge Submissions in Admin Inbox

- **Size / Priority:** `3 pts` | `P1` | **Target:** [Sprint 3 (Candidate)](../sprints/sprint-03-search-and-contributions.md)
- **Story:** As a **Curator / Admin**, I want to browse incoming student submissions, read notes and Drive links, download raw files, track review status, and permanently delete processed raw files, **so that** I can turn good submissions into clean Typst PDFs offline while preventing raw uploads from filling server storage.
- **Acceptance Tests:**
  - Given incoming contributions, when the admin opens the Submissions Inbox, then submissions appear newest first with filterable statuses (`New`, `Reviewed`, `Done`, `Archived`), timestamp, optional contributor name, text or links, and attached file list.
  - Given a submission with attached files, when the admin requests to download an individual file (or all files from that submission), then the raw files download securely only for authenticated admin sessions.
  - Given any submission, when the admin updates its status (e.g., from `New` to `Done`) or saves a private internal admin note, then the updated state persists across reloads.
  - Given a processed submission with raw attached files, when the admin chooses to purge its raw files (or delete the submission), then the raw files are permanently deleted from server storage (`CON-7`) while 100% of published catalog PDFs remain untouched (`CON-1`).

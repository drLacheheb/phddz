# Sprint 1: Admin Core & PhD Exams Archive (`15 pts`)

**Sprint Goal:** Ship a live, self hosted Algerian CS PhD exam archive (private admin login, canonical universities, materials, and specialties, curated PDF publishing for separate `Coeff 1` and `Coeff 3` _épreuves_, and zero login public browsing, filtering, and clean filename downloads, plus mobile preview and post publish editing if capacity holds) so real PhD candidates can immediately use and test it.

**Target Capacity:** `15 pts` (`11 pts P1` + `4 pts P2`)

**Real World Validation Gate (User Proxy Check, Cohn Ch. 5):** Immediately at Sprint 1 review, observe 3 to 5 Algerian CS PhD candidates finding, previewing, and downloading real past _épreuves_ on both phone and laptop to validate filtering ergonomics and category naming before committing Sprint 2 and 3.

## Committed Stories (Priority Order)

1. [x] **US-1.1: Authenticate Into Private Admin Workspace** (`2 pts`, `P1`) | [Epic 1](../epics/01-admin-auth-and-categories.md#us-11-authenticate-into-private-admin-workspace)
2. [x] **US-1.2: Define Canonical Universities, Materials & Specialties** (`2 pts`, `P1`) | [Epic 1](../epics/01-admin-auth-and-categories.md#us-12-define-canonical-universities-materials--specialties)
3. [x] **US-2.1: Publish a PhD Exam Paper** (`3 pts`, `P1`) | [Epic 2](../epics/02-phd-exams-archive.md#us-21-publish-a-phd-exam-paper)
4. [x] **US-2.2: Browse & Filter PhD Exam Papers** (`3 pts`, `P1`) | [Epic 2](../epics/02-phd-exams-archive.md#us-22-browse--filter-phd-exam-papers)
5. [x] **US-2.4: Download a PhD Exam Paper with a Clean Filename** (`1 pt`, `P1`) | [Epic 2](../epics/02-phd-exams-archive.md#us-24-download-a-phd-exam-paper-with-a-clean-filename)
6. [x] **US-2.3: Preview a PhD Exam Paper & Jump to Companion Paper** (`2 pts`, `P2`) | [Epic 2](../epics/02-phd-exams-archive.md#us-23-preview-a-phd-exam-paper--jump-to-companion-paper)
7. [x] **US-2.5: Edit, Replace, or Remove a Published PhD Exam Paper** (`2 pts`, `P2`) | [Epic 2](../epics/02-phd-exams-archive.md#us-25-edit-replace-or-remove-a-published-phd-exam-paper)

## Sprint Exit & Verification

- [x] All Acceptance Tests for committed `P1` stories (`US-1.1`, `US-1.2`, `US-2.1`, `US-2.2`, `US-2.4`) pass, plus any completed `P2` stories (`US-2.3`, `US-2.5`).
- [x] Global Constraints [CON-1 (Self Hosted Storage)](../epics/00-roles-and-constraints.md#2-global-constraint-cards), [CON-2 (Curated Clean PDFs Only)](../epics/00-roles-and-constraints.md#2-global-constraint-cards), [CON-3 (English UI, Original Exam Language)](../epics/00-roles-and-constraints.md#2-global-constraint-cards), [CON-4 (Zero Friction Public Access)](../epics/00-roles-and-constraints.md#2-global-constraint-cards), [CON-5 (Cross Platform & Fast Responsiveness)](../epics/00-roles-and-constraints.md#2-global-constraint-cards), and [CON-6 (No Dead End Navigation)](../epics/00-roles-and-constraints.md#2-global-constraint-cards) verified.
- [ ] Real world session completed with fellow Algerian CS PhD candidates; feedback and measured velocity captured to calibrate Sprint 2 and 3.

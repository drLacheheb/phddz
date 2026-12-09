# Reference: _User Stories Applied_ (Mike Cohn)

Chapter by chapter summary of Mike Cohn's _**User Stories Applied: For Agile Software Development**_, paired with the quality checks applied across [`epics/`](./epics/) and [`sprints/`](./sprints/).

## Chapter by Chapter Summary

### Part I: Getting Started

1. **Chapter 1: An Overview.** Introduces user stories as lightweight placeholders for conversation instead of heavy specs, built on the **3 Cs**: **Card**, **Conversation**, and **Confirmation**.
2. **Chapter 2: Writing Stories.** Applies **INVEST** (_Independent, Negotiable, Valuable, Estimable, Small, Testable_) and explains how to split compound or complex stories.
3. **Chapter 3: User Role Modeling.** Replaces generic `"user"` stories with concrete user roles modeled by usage frequency, domain and tech proficiency, primary goals, and extreme characters.
4. **Chapter 4: Gathering Stories.** Covers interviews, questionnaires, direct observation, and story writing workshops.
5. **Chapter 5: Working with User Proxies.** Highlights risks of relying on proxies instead of real users and how to validate assumptions early.
6. **Chapter 6: Acceptance Testing User Stories.** Uses black box **Given / When / Then** acceptance tests to define "done" before coding begins.
7. **Chapter 7: Guidelines for Good Stories.** Start with goal stories, slice vertically (_Slice the Cake_), write closed stories, put constraints on separate cards, size stories to the horizon, keep UI details out as long as possible, write in active voice for one specific role, and remember the card sparks conversation.

### Part II: Estimating and Planning

8. **Chapter 8: Estimating User Stories.** Uses relative sizing (**Story Points**, modified Fibonacci `1, 2, 3, 5, 8`) rather than hours.
9. **Chapter 9: Planning a Release.** Prioritizes stories (`P1` / `P2` / `P3`) and balances scope against capacity across sprints.
10. **Chapter 10: Planning an Iteration.** Breaks committed sprint stories into actionable tasks within sprint capacity.
11. **Chapter 11: Measuring and Monitoring Velocity.** Tracks actual points delivered per sprint to calibrate upcoming sprints.

### Part III: Frequently Discussed Topics

12. **Chapter 12: What Stories Are Not.** Distinguishes stories from IEEE 830 specs, UML use cases, and pure technical tasks.
13. **Chapter 13: Why User Stories?** Explains advantages: shared language, low upfront waste, fast feedback, and adaptability.
14. **Chapter 14: A Catalog of Story Smells.** Flags 9 patterns to avoid: _Stories Are Too Small_, _Interdependent Stories_, _Goldplating_, _Too Many Details_, _Including UI Detail Too Soon_, _Thinking Too Far Ahead_, _Splitting Too Many Stories_, _Customer Has Trouble Prioritizing_, and _Customer Won't Write and Prioritize Stories_.
15. **Chapter 15: Using Stories with Scrum.** Connects user stories to product backlogs, sprint backlogs, sprint planning, and sprint reviews.
16. **Chapter 16: Additional Topics.** Covers digital vs. card tracking, handling quality requirements via constraints, bugs, and scaling backlogs.

### Part IV: An Example

17. **Chapter 17: The User Roles.** Modeling roles for a concrete sample system.
18. **Chapter 18: The Stories.** Writing the initial story backlog from those roles.
19. **Chapter 19: Estimating the Stories.** Assigning relative story points.
20. **Chapter 20: The Release Plan.** Organizing stories into prioritized iterations.
21. **Chapter 21: The Acceptance Tests.** Writing concrete black box verification criteria.

### Part V: Appendices

- **Appendix A: An Overview of Extreme Programming.** XP context where user stories originated.
- **Appendix B: Answers to Questions.** Reference solutions to chapter exercises.

## Story Smells Audit (Chapter 14)

- **No tiny or compound stories:** Publishing (`US-2.1`, `US-3.1`) is kept closed and cleanly separated from post publish maintenance (`US-2.5`, `US-3.5`), while filtering facets stay cohesive (`1` to `3 pts`) rather than fragmenting into trivial single field cards.
- **True vertical slicing:** Search aliases (`US-1.3`) are paired with Search (`US-4.1`) in Sprint 3 instead of being built unused in Sprint 1; every Sprint 1 to 3 story delivers complete observable user value in a live browser rather than isolated database or infrastructure layers.
- **Real prioritization:** Each sprint cleanly distinguishes `P1 (Must)` stories from `P2 (Should)` stories so scope can flex safely without breaking the sprint goal.
- **Single role clarity:** Every story (including Post V1 candidates like `US-6.1`) is written for one specific role, and the Extreme Character (_Low Bandwidth Mobile Crammer_) actively drives `US-2.3`.
- **No goldplating or thinking too far ahead:** Solutions, bulk ZIP export, full text PDF indexing, and revision progress tracking remain uncommitted candidate placeholders in [Epic 6](./epics/06-future-demand-driven.md) until students widely request them.
- **No premature UI lock in:** Story statements and acceptance tests describe observable user outcomes rather than dictating widgets, routes, or HTTP details.
- **No premature sprint commitment:** Only Sprint 1 is committed; Sprints 2 and 3 remain uncommitted candidates with living draft acceptance tests to be refined after real student validation and measured Sprint 1 velocity (Ch. 5, 9 to 11).
- **Pragmatic Markdown IDs (Ch. 7 & Ch. 16 trade off):** `US-X.Y` labels serve purely as lookup keys between `epics/` and `sprints/`, never as fixed execution order. Stories can be split, moved, or dropped freely without renumbering.

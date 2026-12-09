# Reference: _Clean Architecture_ (Robert C. Martin)

Chapter by chapter summary of Robert C. Martin's _**Clean Architecture: A Craftsman's Guide to Software Structure and Design**_ (Parts I to VII), paired with the concrete architectural decisions and boundaries enforced in `phddz`.

## Chapter by Chapter Summary

### Part I: Introduction

1. **Chapter 1: What Is Design and Architecture?** Design and architecture are the same thing: minimizing the human effort required to build and maintain the system over time.
2. **Chapter 2: A Tale of Two Values.** Software delivers **Behavior** (working today) and **Architecture** (staying easy to change tomorrow). Protecting architecture keeps future changes affordable.

### Part II: Programming Paradigms

3. **Chapter 3: Paradigm Overview.** Structured, Object Oriented, and Functional paradigms each improve discipline by restricting dangerous habits.
4. **Chapter 4: Structured Programming.** Replaces unrestricted jumps with sequence, selection, and iteration.
5. **Chapter 5: Object Oriented Programming.** Architectural power of OO comes from **polymorphism**, enabling **Dependency Inversion** across plugin boundaries.
6. **Chapter 6: Functional Programming.** Encourages immutability and pushes mutable state out to the edges of the system.

### Part III: Design Principles (SOLID)

7. **Chapter 7: SRP (Single Responsibility Principle).** A module should be responsible to one, and only one, actor (stakeholder group).
8. **Chapter 8: OCP (Open Closed Principle).** Open for extension, closed for modification; shield core policies from churn in outer details.
9. **Chapter 9: LSP (Liskov Substitution Principle).** Concrete implementations must honor their port contracts so gateways and repositories remain interchangeable.
10. **Chapter 10: ISP (Interface Segregation Principle).** Keep port interfaces small and client focused so callers never depend on unused methods.
11. **Chapter 11: DIP (Dependency Inversion Principle).** High level policies depend on abstract interfaces, never concrete drivers or frameworks.

### Part IV: Component Principles

12. **Chapter 12: Components.** Components are the units of independent deployment (libraries, workspace packages, services).
13. **Chapter 13: Component Cohesion.** Balances **REP** (Reuse/Release Equivalence), **CCP** (Common Closure: group things that change together), and **CRP** (Common Reuse: avoid unused dependencies).
14. **Chapter 14: Component Coupling.** Enforces **ADP** (no dependency cycles), **SDP** (depend toward stability), and **SAP** (stable components should be abstract).

### Part V: Architecture

15. **Chapter 15: What Is Architecture?** Maximize future options and delay premature technical commitments until real need appears.
16. **Chapter 16: Independence.** Separate use cases, development, operation, and deployment so each can evolve cleanly.
17. **Chapter 17: Boundaries: Drawing Lines.** Draw clean lines between core business rules and replaceable details (database, web framework, UI).
18. **Chapter 18: Boundary Anatomy.** Boundaries range from simple in process interfaces up to separate packages, processes, and remote services.
19. **Chapter 19: Policy and Level.** Level is distance from inputs and outputs; low level I/O details always point inward toward high level policies.
20. **Chapter 20: Business Rules.** Separates pure **Entities** (core domain concepts) from **Use Cases** (application workflows).
21. **Chapter 21: Screaming Architecture.** Structure should broadcast the domain (_Algerian PhD & University Archive_: `categories`, `exams`, `courses`, `contributions`) rather than frameworks.
22. **Chapter 22: The Clean Architecture.** Concentric rings governed by the **Dependency Rule**: source dependencies must point strictly inward.
23. **Chapter 23: Presenters and Humble Objects.** Keep HTTP handlers, DB adapters, and UI views thin ("humble") around pure, easily testable logic.
24. **Chapter 24: Partial Boundaries.** Full physical boundaries (separate compiled packages or services) carry real cost. Often the wisest move is **"Skip the Last Step"**: enforce strict dependency boundaries inside one deployable unit while keeping future extraction effortless.
25. **Chapter 25: Layers and Boundaries.** Avoid both under engineering and over engineering; invest in heavier boundaries only when their value outweighs their overhead.
26. **Chapter 26: The Main Component.** The outermost entry point (`container.ts` + `index.ts`) that wires concrete infrastructure into abstract ports and launches the system.
27. **Chapter 27: Services: Great and Small.** Splitting into microservices does not automatically produce clean architecture and can introduce distributed coupling.

### Part VI: Details & Part VII: Appendix

28. **Chapter 28: The Test Boundary.** Treat tests as part of the architecture; decouple tests from fragile frameworks so they stay fast and reliable.
29. **Chapter 29: Clean Embedded Architecture.** Isolate hardware/environment details behind ports.
30. **Chapter 30: The Database Is a Detail.** SQLite and Drizzle ORM are persistence details plugged behind repository ports.
31. **Chapter 31: The Web Is a Detail.** HTTP, HTML, Astro, and React are delivery mechanisms plugged into the outside.
32. **Chapter 32: Frameworks Are Details.** Keep Hono, Drizzle, and Better Auth on the outer edge; never let them invade `domain/` or `application/`.
33. **Chapter 33: Case Study: Video Sales.** End to end walkthrough mapping actors, use cases, and components.
34. **Chapter 34: The Missing Chapter (Simon Brown).** Compares _Package by Layer_, _Package by Feature_, _Ports & Adapters_, and _Package by Component_, emphasizing that folders alone do not enforce encapsulation without compiler or linter boundaries.

- **Appendix (Architecture Archaeology):** Real world historical case studies illustrating how architectures endure or erode.

## Architectural Decisions Applied in `phddz`

| Clean Architecture Concept                                      | Concrete Implementation in `phddz`                                                                                                                                                                                                                                                                                  |
| :-------------------------------------------------------------- | :------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| **Dependency Rule (Ch. 22, 30, 31, 32)**                        | `eslint.config.js` blocks `apps/api/src/domain/**` and `apps/api/src/application/**` from importing `infrastructure/`, `presentation/`, `drizzle-orm`, `@libsql/client`, `hono`, `better-auth`, `auth`, or `container`.                                                                                             |
| **Partial Boundary: "Skip the Last Step" (Ch. 13, 15, 24, 25)** | Keep `domain/` and `application/` inside `apps/api/src/` for V1 while `apps/api` is our only backend delivery layer (keeps SQLite single writer safe and avoids extra package build friction). Extract to `packages/core` only if a second non HTTP delivery app (such as a bulk Typst CLI importer) is ever added. |
| **Screaming Architecture & Modular Organization (Ch. 21, 34)**  | Group domain entities, ports, use cases, and HTTP routes by business capability (`categories/`, `exams/`, `courses/`, `contributions/`) as each sprint is built.                                                                                                                                                    |
| **Humble Objects & Ports (Ch. 11, 23, 30)**                     | Thin Hono routes validate input with `packages/contracts` Zod schemas and delegate to use cases; storage (`IFileStorageGateway`) and database repositories sit behind abstract ports so local disk can swap to Cloudflare R2/S3 later with zero use case changes.                                                   |
| **The Main Component (Ch. 26)**                                 | All concrete wiring lives exclusively in `apps/api/src/container.ts`, `apps/api/src/auth.ts`, and `apps/api/src/index.ts`.                                                                                                                                                                                          |
| **The Test Boundary (Ch. 28)**                                  | Unit tests (`apps/api/test/unit/`) test pure domain rules and use cases against in memory fakes (`apps/api/test/mocks/Fake*.ts`), running in milliseconds without booting HTTP or SQLite.                                                                                                                           |

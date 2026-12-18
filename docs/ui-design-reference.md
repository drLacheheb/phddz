# Reference: Web UI Design & Layout (_Refactoring UI_ & _Every Layout_)

Chapter by chapter reference combining Adam Wathan & Steve Schoger's _**Refactoring UI**_ and Heydon Pickering & Andy Bell's _**Every Layout: Relearn CSS Layout**_, paired with the concrete visual design tokens, layout primitives, and automated mobile layout checks enforced in `phddz`.

## 1. _Refactoring UI_ (Adam Wathan & Steve Schoger)

1. **Chapter 1: Starting from Scratch.** Start by designing a concrete **feature** rather than an empty navigation shell. Hold off on color early by building structure in grayscale first, work in short iterative cycles, choose a deliberate personality (typeface, radii, copy tone), and constrain choices upfront with a reusable token system.
2. **Chapter 2: Hierarchy Is Everything.** Visual hierarchy is the primary tool for clarity. Combine **size, font weight, and color** instead of scaling font size alone; **emphasize by de-emphasizing** secondary metadata into quieter neutral tones; treat **labels as a last resort** when formatting already communicates meaning; separate semantic HTML heading levels from visual styling; and enforce clear primary, secondary, and tertiary button weight.
3. **Chapter 3: Layout and Spacing.** Start with **too much whitespace** and tighten intentionally. Use a disciplined spacing and sizing scale instead of arbitrary pixel values, avoid stretching narrow forms or prose across ultra wide containers, use proximity to group related controls unambiguously, and align elements along clean visual grids.
4. **Chapter 4: Designing Text.** Pick proven, legible typefaces and a constrained type scale. Keep body copy within a comfortable **45 to 75 character line length**, tighten line height on large display headings while keeping body copy airy, align numeric data with `tabular-nums`, and tune letter spacing subtly on display titles and uppercase micro labels.
5. **Chapter 5: Working with Color.** Build structured multi shade palettes in human friendly models (HSL / OKLCH) covering neutrals, primary accents, and semantic states. Avoid harsh pure black on pure white, lean primarily on neutral scales, reserve saturated accents sparingly for key actions and status signals, and guarantee accessible contrast in both Light and Dark modes.
6. **Chapter 6: Creating Depth.** Simulate a consistent overhead light source to communicate elevation. Prefer subtle **two part shadows** (a tight directional shadow paired with a soft ambient blur) over muddy single shadows, and reserve elevation for elements that truly sit above the canvas (sticky headers, dropdowns, sheets, dialogs).
7. **Chapter 7: Working with Images.** Frame, crop, and scale media deliberately to fit its container. Protect text overlaid on imagery with contrast overlays, and **never scale up small 16–24px icons** into heavy blobs — keep icons at native stroke proportions inside cleanly sized neutral containers.
8. **Chapter 8: Finishing Touches.** **Use fewer borders** — separate regions with whitespace and gentle surface contrast before reaching for `1px` dividers. Keep border radii coherent across scales, craft purposeful **empty states** with clear next steps, and polish hover, focus visible, active, disabled, loading, and validation states.
9. **Chapter 9: Leveling Up.** Sharpen visual judgment continuously by analyzing well crafted interfaces, questioning generic boilerplate templates, and iterating on real screens with real content.

## 2. _Every Layout: Relearn CSS Layout_ (Heydon Pickering & Andy Bell)

### Part I: Rudiments & Axioms

1. **Boxes.** Every element occupies a box governed by block and inline formatting contexts (`box-sizing: border-box`), padding, borders, and intrinsic content sizing.
2. **Composition.** Favor composing small, single purpose layout primitives over monolithic CSS classes or deep breakpoint specific overrides.
3. **Units.** Use content and root relative units (`rem`, `em`, `ch`, `%`, viewport units) over fixed pixel dimensions so layouts scale smoothly with user font preferences.
4. **Global and Local Styling.** Keep base cascade defaults minimal and uniform globally while scoping structural layout rules narrowly to composable primitives.
5. **Modular Scale.** Derive spacing and typography steps from consistent ratios so visual rhythm stays harmonious across viewports.
6. **Axioms.** Work _with_ the browser's intrinsic layout algorithms rather than fighting them with hardcoded widths. Spacing describes **relationships between siblings** (`gap` or adjacent sibling flow) rather than isolated child margins, and **CSS logical properties** (`inline` / `block`, `start` / `end`) keep layouts writing mode neutral.

### Part II: The Layout Primitives

1. **The Stack.** Manages consistent vertical rhythm between stacked block elements (`flex-col gap-*` / `margin-block-start`).
2. **The Box.** Generic padded containment surface with predictable border, padding, and surface tokens.
3. **The Center.** Horizontally centers content within a readable maximum inline width (`max-w-site`, `max-w-prose`) and symmetrical inline padding.
4. **The Cluster.** Wraps inline groups (nav links, tags, filter chips, button rows) naturally across lines with uniform `gap` spacing.
5. **The Sidebar.** Pairs a bounded side column with a flexible main region that collapses cleanly into a vertical stack when horizontal space narrows.
6. **The Switcher.** Transitions cleanly between a horizontal multi column row and a single vertical column at a container width threshold without cramped intermediate columns.
7. **The Cover.** Vertically fills a minimum height viewport container, pinning optional top/bottom elements while centering the focal hero or empty state content.
8. **The Grid.** Builds responsive uniform card grids that adapt column count cleanly to available inline space.
9. **The Frame.** Constrains embedded media and previews to consistent aspect ratios without distortion or layout shift.
10. **The Reel.** Provides intentional horizontal scrolling with snap alignment where compact horizontal browsing is preferred over vertical wrapping.
11. **The Imposter.** Centers overlays (modals, drawers, dialogs) cleanly over content while clamping them inside the viewport bounds.
12. **The Icon.** Aligns inline icons proportionally with adjacent text using consistent optical sizing and logical spacing.
13. **The Container.** Establishes named container query contexts so nested components adapt to their parent container rather than only the global viewport.

## 3. Web UI & Layout Standards Applied in `phddz`

| UI / Layout Principle                                                            | Concrete Practice & Enforcement in `phddz`                                                                                                                                                                                                                                                    |
| :------------------------------------------------------------------------------- | :-------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| **Monochrome Palette & Constrained Tokens (Refactoring UI Ch. 1, 2, 5, 8)**      | `packages/ui/src/styles/theme.css` defines an OKLCH neutral token system (`background`, `card`, `muted`, `border`, `foreground`, `muted-foreground`, `destructive`) shared across `apps/student` and `apps/admin` in Light and Dark themes.                                                   |
| **Typography Scale, Measure & Numerals (Refactoring UI Ch. 3, 4; Every Layout)** | Prose blocks constrain inline width (`max-w-prose`), counters and file sizes use `tabular-nums`, mobile body `<p>` text stays `>= 14px`, UI micro text stays `>= 12px`, and mobile inputs/textareas use `text-base sm:text-sm` (`16px` on mobile).                                            |
| **Fewer Borders & Clean Surface Hierarchy (Refactoring UI Ch. 2, 6, 8)**         | Flat bordered cards (`bg-card border-border`) and subtle muted regions (`bg-muted/20`) replace heavy nested boxes; icons stay at native `16–20px` strokes inside neutral circular/rounded badges rather than scaled up.                                                                       |
| **Composable Intrinsic Primitives (Every Layout Rudiments & Layouts)**           | Pages compose Tailwind v4 Stack (`flex-col gap-*`), Center (`max-w-site mx-auto px-4 sm:px-6`), Cluster (`flex-wrap gap-*`), Grid (`grid-cols-1 sm:grid-cols-2 lg:grid-cols-3`), and Sheet/Dialog Imposters without arbitrary pixel hacks.                                                    |
| **Logical Properties & Native RTL Mirroring (Every Layout Axioms)**              | Components use logical classes (`ms-*`, `me-*`, `ps-*`, `pe-*`, `start-*`, `end-*`, `text-start`, `rtl:rotate-180`) so Arabic (`dir="rtl"`) mirrors cleanly with zero manual RTL stylesheet overrides.                                                                                        |
| **Overflow Proof Flex/Grid Containment (Every Layout Boxes)**                    | Flex and grid children holding dynamic text (filenames, titles, URLs) include `min-w-0` paired with `truncate` or `break-words`, preventing horizontal bleed on narrow `360px` screens.                                                                                                       |
| **Automated Strict Mobile Layout & Budget Gates (`CON-5`)**                      | `e2e/helpers/mobile-layout.ts` and the `layout.mobile.spec.ts` suites in `e2e/tests/student/` and `e2e/tests/admin/` fail CI on horizontal overflow, viewport bleed, sibling overlap, clipped text, undersized touch targets (`< 44px`), small inputs (`< 16px`), or header bloat (`> 72px`). |
| **Performance & Visual Stability Budgets**                                       | `lighthouserc.json` and `e2e/lighthouse.ts` enforce SSR performance, accessibility, best practices, SEO, and CLS stability across all public routes including `/contribute`.                                                                                                                  |

## 4. UI Design & Layout Review Checklist

- **Hierarchy in Grayscale (Refactoring UI Ch. 1, 2):** Does the primary headline, focal action, and secondary metadata read in clear order using weight, spacing, and neutral contrast alone?
- **No Box Inside Box Clutter (Refactoring UI Ch. 3, 8):** Before adding another card border or divider, check whether whitespace or a subtle background shift separates the group more cleanly.
- **Labels Only Where Needed (Refactoring UI Ch. 2):** On cards and lists, prefer self explanatory values (`USTHB · 2025 · Coeff 3 · FR`) over repetitive `University: / Year:` prefixes; keep explicit `<Label>` elements on form inputs.
- **Intrinsic Mobile First Resilience (Every Layout Boxes, Stack, Cluster):** Never place `flex-1` (`flex-basis: 0%`) on a full width element inside a `flex-col` mobile container; always guard long strings with `min-w-0` + `truncate`/`break-words`.
- **Logical Direction Safety (Every Layout Axioms):** Use `ms`/`me`, `ps`/`pe`, `start`/`end`, and `rtl:rotate-180` on directional arrows instead of physical `ml`/`mr` or `left`/`right`.
- **Real Content & Edge States (Refactoring UI Ch. 8):** Test every new view with very long filenames/titles, zero items, filtered empty results, validation alerts, and both `360px` mobile and desktop widths.

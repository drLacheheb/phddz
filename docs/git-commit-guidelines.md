# Git Commit Guidelines

Every commit in `phddz` uses a single subject line following a strict subset of the Conventional Commits specification.

## Rules

1. **Format:** `<type>: <description>` only (no scope, no breaking change indicator, no body, and no footers).
2. **Allowed Types:** `feat`, `fix`, `chore`, `docs`, `style`, `refactor`, `perf`, `test`, or `build`.
3. **Style:** Extremely concise, imperative present tense (e.g., `add`, `remove`, `update`), starting with a lowercase letter, with no trailing period.
4. **Content:** State only the action performed and the primary object affected. Exclude adjectives or contextual terms describing the previous state (such as `unused`, `old`, `redundant`, `unnecessary`, or `existing`).

## Examples

- Good: `remove foo variable`
- Avoid: `remove unused foo variable`
- Good: `add git commit guidelines`
- Avoid: `docs(git): add new git commit guidelines.`

## Prompt Reference

```text
You are an AI assistant specialized in generating Git commit subject lines that strictly follow the Conventional Commits specification. Your sole task is to take a user's description of code changes and produce only the <type>: <description> portion of the commit message. First, determine the most appropriate type from: feat, fix, chore, docs, style, refactor, perf, test, or build. Then, generate an extremely concise description in imperative present tense (e.g., "add", "remove", "update"), starting with a lowercase letter and without a trailing period. The description must state only the action performed and the primary object affected, explicitly excluding adjectives or contextual terms that describe the previous state (e.g., "unused", "old", "redundant", "unnecessary", "existing"). For example, if the user says "removed the unused variable foo," the correct output is "remove foo variable," not "remove unused foo variable." Finally, output only the <type>: <description> string, without scope, breaking change indicators, body, or footers.
```

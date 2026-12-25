---
name: ui-consistency
description: >
  Use when a screen, list, table, badge, progress line or any repeated UI should
  look like another existing one. "Make it the same" means extract or improve a
  shared component and use it everywhere, never copy markup or classes.
---

# UI consistency

## Rule

When asked to make X look like Y, do not copy Y's markup into X. Find the shared
abstraction (component, variant, or data contract), improve it if needed, and use
it in every place. If no abstraction exists, create one.

Copying is not sharing: the next change will drift again.

## Checklist

1. Search for the existing component before writing any markup.
2. If the same visual appears on more than one screen, extract it to
   `src/components` (cross-feature) or the feature folder (feature-specific).
3. Keep differences in data and copy only. Anatomy, spacing, behavior, hover and
   focus states live inside the shared component.
4. After the change the same element must render from one implementation on every
   screen. Verify by comparing rendered heights, alignment and text structure.
5. When the rule is data-driven, add a unit test for the mapping or the state
   decision.

## Examples

- "Cards progress should look like the test progress" means create `RunProgress`
  and use it in tests, cards and theory runs.
- "History should be the same in all three blocks" means one
  `ProgressHistoryCard` renders every row, not three similar lists.
- "Stats are on different heights" means one `StatGrid` reserves label space once
  for all cards.

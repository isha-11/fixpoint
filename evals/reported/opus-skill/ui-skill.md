---
name: ship-ready-ui
description: Build a React + Tailwind + shadcn/ui screen from a screenshot or a description so it is accessible, on-system and faithful.
---
# Ship-ready UI

Work in this order. Do not call a screen done until you have checked every section.

## 1. Read the target
- List the regions, the hierarchy inside each one, and every visible string. Reproduce all of them, including items cut off by the fold.
- Measure from the screenshot: column widths, row heights, gaps, type sizes. Pick the nearest step on the standard scale.
- With no screenshot, choose a conventional layout and write real, specific copy. No lorem ipsum.

## 2. Use the design system
- Use the system's component for every control, table, badge, avatar, card and separator. Raw HTML is for layout, landmarks, headings, lists and text only.
- Import only what exists. Use documented variants before overriding classes.
- Links navigate, buttons act. Style a link as a button with `asChild`.

## 3. Use tokens
- Colour comes from semantic tokens only: no hex, no palette classes, no inline colours.
- If the target uses a colour the system lacks, use the nearest token and keep the meaning in text or an icon as well.
- Spacing, radius and type come from the standard scale: no arbitrary values.

## 4. Contrast
- Text under 24px (or under 18.66px bold) needs 4.5:1. Larger text, icons and control outlines that carry meaning need 3:1.
- Check each text and background pair, including badges, muted text on tinted surfaces, placeholders, and text with opacity.
- Mid-tone fills (greens, teals, ambers) usually fail with white text. Use dark text on them, or a darker fill.
- Never lower opacity on text to show hierarchy. Never copy a contrast failure from the target.

## 5. Semantics and names
- One `h1`, then no skipped heading levels. All content sits in landmarks: `header`, one `main`, and `nav` elements with distinct labels.
- Every input has a label (visible or `aria-label`). Every icon-only button has a name; decorative icons are `aria-hidden`.
- A visible label is part of the accessible name. Repeated controls get distinct names ("Select issue 9").
- Never name a plain `div` or `span` with `aria-label`; give it a fitting role or use visually hidden text.
- Colour is never the only signal. Lists are `ul`/`ol`; `li` is their only direct child. Tables have header cells.
- No interactive element inside another. Pointer targets are at least 24x24px.
- Mark the current page with `aria-current`. Scrollable regions can be reached by keyboard.

## 6. Layout and behaviour
- Build mobile-first: one column at 375px with no sideways page scroll, then add breakpoints to match the target.
- Long text truncates or wraps on purpose. Fixed widths only where the target needs them.
- Controls that look interactive work: filters filter, checkboxes check, empty results show a message.
- Keep data in typed arrays and map over them. Extract a repeated block into a component.

## 7. Before declaring done
- Render it, compare it side by side with the target, and fix what differs in layout, density or content.
- Re-read the code once against sections 2 to 6.

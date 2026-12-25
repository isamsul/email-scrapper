# Design system

How the UI looks and behaves. Architecture and data flow are in [ARCHITECTURE.md](ARCHITECTURE.md).

## Principles

1. **Calm and dense.** This is a work tool: neutral surfaces, one accent (ink blue), tables first, generous but
   not wasteful spacing. No gradients on text, no purple/cyan "AI" palettes, no decorative side borders
   (`npm run design:detect` runs Impeccable's anti-pattern rules).
2. **Server first.** Pages are Server Components; client islands only for forms, dialogs, the theme switch and
   live refresh. Filters, sorting and pagination are links and GET forms, so they work without JavaScript.
3. **Accessible by default.** WCAG 2.2 AA: AA contrast in both themes, visible focus, keyboard reachable,
   labelled controls, semantic landmarks, status never by color alone (badges carry an icon and a word).
4. **Fast.** No layout shift (fixed-size avatars and skeletons, `next/font`), one LCP image with `priority`,
   icons tree-shaken (`optimizePackageImports: ['lucide-react']`), no client data fetching.

## Tokens (`src/app/globals.css`)

All colors are OKLCH CSS variables with a light (`:root`) and dark (`.dark`) value, mapped to Tailwind utilities
with `@theme inline`. Components use only these semantic names, never raw colors.

| Token                                                                               | Use                                                        |
| ----------------------------------------------------------------------------------- | ---------------------------------------------------------- |
| `background` / `foreground`                                                         | page and body text                                         |
| `surface`, `surface-raised`                                                         | cards, tables / dialogs, menus, toasts                     |
| `muted` / `muted-foreground`                                                        | quiet fills, secondary text (AA on surface and background) |
| `border`, `input`, `ring`                                                           | dividers, control borders, focus outline                   |
| `primary`, `primary-hover`, `primary-foreground`                                    | the accent: primary buttons, links, active nav, progress   |
| `secondary(-hover)`, `accent`                                                       | secondary buttons, highlights                              |
| `success`, `warning`, `destructive` (+ `-soft`, `-foreground`, `destructive-hover`) | states and their tinted backgrounds                        |
| `info-soft`                                                                         | selected rows, active nav item, avatar background          |
| `overlay`                                                                           | dialog backdrop                                            |

Radius: `--radius` 10 px → `rounded-sm/md/lg/xl`. Shadows: `shadow-xs/sm/md/lg` (theme-aware shadow color).
Typography: Geist Sans (UI) and Geist Mono (emails, summaries) through `next/font` (the `geist` package, self-
hosted). Sizes: 12 (meta), 14 (body, controls), 16 (lead), 20–24 (page titles).
`tabular` utility for numbers in tables and stats.

## Components (`src/components/ui`)

| Component                                            | Notes                                                                                                                                                               |
| ---------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Button (`buttonVariants`)                            | primary, secondary, outline, ghost, destructive, link × sm/md/lg/icon; `loading` shows a spinner and disables                                                       |
| Input, Textarea                                      | shared `inputClass`; `aria-invalid` turns the border red                                                                                                            |
| Label, FormField (`describedBy`)                     | label, required mark, hint, error (`role="alert"`) wired with `aria-describedby`                                                                                    |
| Badge                                                | neutral, primary, success, warning, danger, outline                                                                                                                 |
| Card (+ Header, Title, Description, Content, Footer) | `section` with a header                                                                                                                                             |
| Modal, ConfirmDialog                                 | native `<dialog>`: focus trap, Esc, inert page, focus return; backdrop click closes; page scroll locked; ConfirmDialog replaces `window.confirm`                    |
| Disclosure                                           | `<details>` menu (user menu, mobile drawer): closes on outside click, Esc and after a link or button is used                                                        |
| Avatar                                               | `next/image` or initials; fixed size                                                                                                                                |
| Switch                                               | `role="switch"`, Space/Enter                                                                                                                                        |
| Checkbox, RadioGroup                                 | native inputs, styled; radio cards with `has-checked`                                                                                                               |
| RangeSlider                                          | native range with a filled track                                                                                                                                    |
| Table (THead, TBody, Tr, Th, Td, SortHeader)         | semantic table in its own scroll region (both axes, pinned header, `max-h` fits the viewport), `aria-sort`, sort by link                                            |
| NativeSelect, Select                                 | the platform select; and a custom combobox/listbox (arrows, Home/End, type-ahead, Esc)                                                                              |
| Combobox, MultiCombobox (`FormMultiSelect`)          | searchable select. A multi-select's first row is "Select all (N)" / "Deselect all"; with a search it covers only the matches, and Enter still picks the first match |
| Pagination                                           | links with `aria-current="page"`, gaps, prev/next                                                                                                                   |
| Tooltip                                              | hover and keyboard focus, `role="tooltip"`, `position: fixed` so scrolling ancestors never clip it                                                                  |
| Progress                                             | `role="progressbar"` with value text                                                                                                                                |
| Alert, EmptyState, Skeleton, FileDrop                | inline messages, empty views, loading placeholders, drag-and-drop file input                                                                                        |

Every interactive element has: hover (fill or color change), `focus-visible` (2 px `ring` outline, offset 2),
active (`scale-[0.98]` on buttons), disabled (`opacity-50`, no pointer events) and, for fields, invalid styles.

## Motion

150–200 ms, ease-out; only opacity and transform (`fade-in`, `scale-in`, `slide-up`, `shimmer`, `progress`). Always
behind `motion-safe:`; `prefers-reduced-motion: reduce` also disables animations globally in the base layer.

Table loading: a search, filter, sort, page, page-size or tab change keeps the table in place and shows the top bar's
loading line instead (`TopProgressBar`, a `primary` sweep on the top bar's bottom edge, fading in after 150 ms; a
still line with reduced motion). A new URL-driven table control reports itself: `<LinkPending />` inside a `<Link>`,
or `usePendingSignal(pending)` with the `useTransition` that wraps its `router.replace`. Live refreshes don't show it.

## Layout

- Login: no landing page; `/` redirects to `/login` (signed out) or `/dashboard`. A centered card under a slim header (logo, theme switch); the page never scrolls.
- Tables scroll inside their own wrapper (`Table`: vertical and horizontal, sticky header), never the page; popups (Select list, Tooltip) are `position: fixed` so they are not clipped by it.
- Loading states (`PageSkeleton`) are exactly viewport height and never make the page scroll.
- Dashboard: 15 rem sidebar from `lg`, a `<details>` drawer below it; sticky top bar with theme switch and user
  menu; content max width 80 rem, padding 16/24 px. Page = `PageHeader` (h1, description, actions) + cards.
- Breakpoints: Tailwind defaults; every page checked at 360, 768, 1024 and 1440 px.

## Emails page pattern

A one-line filter bar (search, category and list multi-selects, then icon buttons with tooltips for upload date,
export status, "Each email once" and domain endings), removable chips under it for what the icons hide, the table,
then pagination. An icon whose filter is set is highlighted. All state is in the URL. The header's primary action opens a Modal
that starts from the table's filters and shows a live summary (row count, file name) in its footer; its filter options
(not the columns) also drive the table behind it after a short pause, so the table always shows what the file will
have. With rows from several categories the dialog asks for one file per category (ZIP, the default) or a single file.
The download is a plain GET form, so it works for any size.

## Dates and bulk actions

- A date filter is `UploadDateFilter` (from, optional until, both days included). Days are the user's own: the browser's
  time zone travels with them as `tz`. Table dates use `LocalDate`, which shows the reader's day.
- A date popover keeps itself inside the window, wherever the filter bar wraps its button.
- The floating bulk bar shows icons only below `xl` and wraps onto a second row on a phone.

## Writing

Sentence case, plain words, no exclamation marks. Buttons say what they do ("Import lists", "Retry 12 failed").
Errors say what happened and what to do. Numbers use the locale's grouping.

## Code limits

A component file is at most 200 lines and a function at most 150 lines (ESLint errors). Split sections into
their own components (see `config-sections.tsx`).

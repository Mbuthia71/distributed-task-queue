
# Savannah Cloud — Painterly Editorial Redesign

Apply the reference image's full visual language to Savannah Cloud. Burnt-orange painterly hero stays dominant; every department + sub-page inherits it through a single shared hero component.

## 1. Painterly hero artwork (image + CSS layers)

- Generate one custom oil-paint canvas in burnt orange with teal/cream brushstrokes (`imagegen--generate_image`, 1920×640, premium). Save via `lovable-assets` as `src/assets/hero-painting.jpg.asset.json`.
- Layer CSS on top inside `.hero-painterly`:
  - Background image set to the asset URL, `cover`, slight horizontal drift.
  - Multiplied radial gradients in rust/teal for extra depth.
  - SVG noise/grain overlay (`::after`, ~6% opacity) for canvas tooth.
  - Inner 1px white/10% border + soft outer shadow so it reads as a framed painting.
- Same `.hero-painterly` used in dashboard hero AND every ResourcePage hero — uniform language.

## 2. Glassmorphic KPI strip

- New component `GlassKpiStrip` rendered on top of every painterly hero.
- Frosted: `backdrop-blur-xl`, `bg-white/12`, 1px `border-white/20`, rounded-2xl, sits in the lower half of the hero spanning full width.
- Cells separated by faint vertical hairlines (`divide-white/15`).
- Each cell: ALL-CAPS micro-label (~10px, tracked, white/70), value in large white numerals with **decimal part rendered smaller via `<sup>`-style span** (`.num-decimal`), and a delta row with arrow + % (green for up, coral for down).
- Dashboard shows 5 KPIs (Edge Uptime, Deployments, Requests, p95 Latency, Error Rate). Sub-pages show 3–5 contextual KPIs each (driven by `ResourcePage` props).

## 3. Two-tone headline + tabs + Manage button

- Headline pattern: `"<Strong white> <translucent white> <calendar/section icon>"` — e.g. "Overview for this month 📅", "Deployments across all projects".
- Tab row under headline: 3–5 contextual tabs with active underline (white 2px bar). On dashboard: Main · Production · Preview · Edge · AI. On sub-pages: contextual (e.g. Domains → All · Active · Pending · Failed).
- Top-right of hero: frosted pill button (`Manage space` on dashboard, contextual on sub-pages — e.g. `Deploy new`, `Add domain`).

## 4. Sidebar — dark icon-rail with ALL-CAPS labels

Rewrite `src/routes/_app.tsx` sidebar:
- Width tightened (~92px), near-black background (`#0E0E0E`), rounded only on outer-left corners.
- Top: small rounded-square logo tile with the "S." or Savannah mark in white.
- Eight category icons stacked with generous vertical spacing (~28px). Each item = icon (~22px outline) + ALL-CAPS micro-label (~10px, tracked) centered below.
- Active item: subtle lighter dark "tile" behind icon+label (no orange) — matches reference.
- Sub-pages still reachable: hovering a category opens a flyout panel (anchored right of rail) listing its sub-items. Active category's flyout is pinned open while inside that category.
- Bottom: circular avatar (placeholder photo via dicebear), no name.
- Command palette trigger (`⌘K`) moves into the top header bar.

## 5. Card system rewrite

- Drop `card-ember` painterly on regular cards. Cards become flat **white surfaces** with soft shadow, ~14px radius, 24–28px padding — matches reference exactly.
- New tokens in `src/styles.css`:
  - `--surface-page` warm gray (`oklch(0.93 0.005 70)`)
  - `--surface-card` warm white (`oklch(0.985 0.004 70)`)
  - `--ink-primary` rich near-black (`oklch(0.18 0 0)`)
  - `--ink-muted` (`oklch(0.55 0.01 70)`)
  - `--accent-orange` burnt orange (`oklch(0.62 0.18 40)`)
  - `--accent-teal` for occasional brushstroke accents
  - `--shadow-card`: large-radius, low-opacity (`0 12px 32px -12px oklch(0.2 0 0 / 0.12)`)
- New classes: `.card-soft`, `.btn-pill-frost`, `.btn-icon-black` (small black square with white arrow), `.chip-highlighter` (yellow soft-glow chip), `.label-caps` (ALL-CAPS micro labels), `.num-display` + `.num-decimal` (mixed-size numerals).

## 6. Dashboard rebuild (`_app.index.tsx`)

Three-column grid below hero, matching reference:
- **Column 1 — Projects/Deployments card**: brand tile + project name + branch on left, current request count + delta on right. 4–5 rows. Header has "5" badge and `Manage` pill.
- **Column 2 — Edge Traffic card**: Requests / Errors rows with count badges; soft peach warning callout ("Latency spike on EU-West"); gray inset showing Total Bandwidth with black `See all` pill containing white count chip; runway-style widget showing "9 MONTHS OF COMPUTE BUDGET" with yellow highlighter chip "Renewal Apr 2026"; partial card peek at bottom hinting scroll.
- **Column 3 — Quick Actions stack**: Top "Deploy now" card with black icon block. Three shortcut cards: "Deploy from GitHub repo" (input + black → button), "Create API key for service" (input + button), "Generate uptime report PDF" (workflow row, no input).

All numerals use mixed-size treatment. All tiny badges (counts, deltas) consistent.

## 7. ResourcePage rewrite — every sub-page inherits the hero

Rewrite `src/components/ResourcePage.tsx`:
- `HeroBanner` becomes painterly: same `.hero-painterly` + glass KPI strip + two-tone headline + tabs + frosted action pill. Driven entirely by props (`title`, `subtitle`, `kpis`, `tabs`, `action`).
- `ResourceTable` becomes a `.card-soft` white card with the editorial row treatment from the reference (brand/icon tile on left, primary text + masked secondary, right-aligned value with delta).
- `StatStrip` removed (KPIs now live inside the glass hero strip).

Every existing department + sub-page route renders without change — they already use `ResourcePage`, so the new visual language propagates automatically.

## 8. Auth page polish

- Keep current sky-background auth, swap form panel styling to match: warm white card, mixed-size numerals where applicable, ALL-CAPS labels, black icon-tile buttons for Google/GitHub.

## 9. Typography

- Display: keep **Bricolage Grotesque** but tighten tracking on hero headlines (`-0.02em`) and use weight 700 for strong half, weight 400 + `text-white/55` for translucent half.
- Body: **Inter** (already loaded).
- ALL-CAPS micro labels: Inter 500, 10px, tracking `0.12em`.

## 10. Hydration fix (quiet)

`src/lib/format.ts` `timeAgo` still drifts between SSR and client. Anchor it to a frozen `NOW` constant per render pass (already partially in place — extend to all relative-time strings in dashboard tables).

## Technical Notes

- Files created: `src/assets/hero-painting.jpg.asset.json`, `src/components/GlassKpiStrip.tsx`, `src/components/PainterlyHero.tsx`.
- Files edited: `src/styles.css` (tokens, `.hero-painterly`, `.card-soft`, `.label-caps`, `.num-display/.num-decimal`, `.chip-highlighter`, `.btn-icon-black`, `.btn-pill-frost`), `src/routes/__root.tsx` (font weights), `src/routes/_app.tsx` (sidebar rewrite + flyout), `src/routes/_app.index.tsx` (full dashboard rebuild), `src/components/ResourcePage.tsx` (hero + table rewrite), `src/components/CommandPalette.tsx` (move trigger to header), `src/lib/format.ts` (deterministic timeAgo).
- No backend / API changes. Pure presentation overhaul.
- No new npm packages required.

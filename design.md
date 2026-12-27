# Design: EduAltTech

The unified design and engineering specification for EduAltTech across public discovery, authentication, learner workspaces, mentor tools, and admin operations.

## 1. Visual World & Color Direction (EdTech Sapphire & Warm Ivory)
We replaced the legacy emerald/sage palette with an authoritative, high-readability **Academic Sapphire & Warm Ivory** system built for focused study and dual-track differentiation:

- **Surface & Paper Neutrals**: Warm Alabaster Paper (`#FAF9F6`) reduces eye strain during long lessons; Cool Slate Wash (`#F2F4F8`) and Crisp Surface Hairlines (`#DCE3EE`) create depth before shadows.
- **Typography Ink**: Deep Oxford Midnight (`#0F172A`, `17.4:1` on paper) for display/body anchors, Slate Ink-2 (`#334155`, `9.8:1`) for reading paragraphs, and Muted Metadata (`#526075`, `6.0:1` AA).
- **Primary Action Ramp (`--color-brand-*`)**: Electric Cobalt (`#2563EB`) and Royal Sapphire (`#1D4ED8`, `6.70:1` AA+ with `#FAF9F6` text; `#1E40AF` hover `8.72:1` AAA) anchored on Midnight Sapphire structural panels (`#172554` / `#0B132B`).
- **Secondary Creative Track (`--color-warm-*`)**: Scholar Amber (`#B45309` / `#78350F` on `#FFFBEB` / `#FEF3C7`) strictly reserved for **Creative & Performing Arts** (`ALTERNATIVE_EDUCATION`) to differentiate tracks cleanly (>180° OKLCH hue separation from Cobalt).
- **Semantic Status**: Success uses Deep Teal (`#0F766E`), Warning uses Amber (`#B45309`), and Destructive uses Crimson (`#DC2626`).

## 2. Tokens Source of Truth
[`frontend/src/app/tokens.css`](frontend/src/app/tokens.css) defines every CSS variable (`@theme static`) consumed by Tailwind v4 utilities (`bg-paper`, `text-ink`, `bg-brand-600`, `text-brand-700`, `bg-warm-50`). Never hardcode raw hex accents inside components; use semantic tokens.

```css
:root {
  --color-paper: #faf9f6;
  --color-paper-2: #f2f4f8;
  --color-paper-3: #e6eaf2;
  --color-ink: #0f172a;
  --color-ink-2: #334155;
  --color-muted: #526075;
  --color-rule: #dce3ee;
  --color-accent: #1d4ed8;
  --color-accent-ink: #faf9f6;
  --color-focus: #1e40af;
}
```

## 3. UI Libraries, Motion & Interactive Craft
- **Registry Configuration**: [`frontend/components.json`](frontend/components.json) wires the official `@react-bits` shadcn registry (`https://reactbits.dev/r/{name}.json`) into `frontend/src/components/react-bits/`.
- **React Bits Components (`@react-bits`)**:
  - `SpotlightCard`: Pointer-reactive edge/surface glow tailored to cobalt (`rgba(37, 99, 235, 0.16)`) for Technical & Engineering cards and amber (`rgba(180, 83, 9, 0.14)`) for Creative & Alternate Arts and featured course cards.
  - `DotGrid`: Interactive pointer-reactive background mesh texture used lightly on catalog headers (suppressed cleanly under `prefers-reduced-motion`).
  - `BlurText` / `CountUp`: Used purposefully for focal display headings and metrics with instant non-animated resolution when reduced motion is preferred.
- **Vanta.js Atmospheric Backdrop (`VantaBackdrop.tsx`)**: Dynamically imported (`ssr: false`) Vanta `NET` WebGL canvas pinned to `#0B132B` / `#2563EB` inside the primary homepage hero band behind a high-contrast scrim (`>12:1` headline contrast), with automatic skip/fallback under `prefers-reduced-motion: reduce`.
- **Lenis Smooth Scrolling (`SmoothScrollProvider.tsx`)**: Global inertia scroll wrapper mounted in `Chrome`, automatically bypassing `Lenis` when `prefers-reduced-motion: reduce` is enabled and cleaning up listeners/RAF on unmount.

## 4. Layout & Surface Rules
- **Refuse AI Slop**: Zero decorative blobs, zero glassmorphic washout on readable text, zero fake statistics/certificates/reviews not backed by Prisma models.
- **Page Roles**:
  - **Marketing (`Persuade`)**: Midnight Sapphire hero with Vanta Net backdrop, `AudienceRouter`, `TrustCredibility`, `ValuePrinciples`, React Bits `SpotlightCard` Dual-Track Showcase, Live Courses, `Pathway`, and Midnight closing band.
  - **Catalog & Resources (`Browse/Read`)**: Warm Ivory Paper canvas, SSR-seeded search/filter bar, interactive `DotGrid` header accent, accessible 4:3 thumbnails, and persistent reading measure.
  - **Workspace & Admin (`Operate`)**: Clean Sapphire & Slate density, tabular figures (`tabular-nums`), explicit status chips, and instant non-timer skeleton loading.

# Frontend Design System (`DESIGN.md`)

Mirror of the root [`../design.md`](../design.md) tailored for frontend engineering in `frontend/`.

- **Palette**: Warm Ivory `#FAF9F6`, Cool Slate `#F2F4F8`, Oxford Ink `#0F172A`, Royal Cobalt Primary `#1D4ED8` (`#2563EB` highlight / `#1E40AF` hover / `#172554` & `#0B132B` deep panels), Scholar Amber Alternate Track `#B45309` on `#FFFBEB`.
- **CSS Tokens**: Edit [`src/app/tokens.css`](src/app/tokens.css) (`@theme static`).
- **Component Registry**: [`components.json`](components.json) connects `@react-bits` (`https://reactbits.dev/r/{name}.json`) into `src/components/react-bits/`.
- **Motion Stack**: `lenis` via `src/components/ui/SmoothScrollProvider.tsx` + `vanta` (`NET`) / `three` via `src/components/ui/VantaBackdrop.tsx`, both strictly respecting `prefers-reduced-motion: reduce`.
- **Typography**: `Sora` display (`--font-display`), `Inter` sans (`--font-sans`), `JetBrains Mono` (`--font-mono`) with `tabular-nums` for metrics and prices.

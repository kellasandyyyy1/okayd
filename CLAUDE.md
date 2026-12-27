# OKAYD: "Approved, paid, unlocked."

Client approval web app for video editors and graphic designers

- Problem: endless revisions, scattered feedback, unclear briefs, unpaid work
- Flow: Brief → Preview → Comment → Approve → Pay → Editor confirms → Unlock
- Editor has an account; client uses a private link
- Client pays editor directly (GCash, Maya, bank); no gateway, app never holds money

## STACK

- Vite, React, TypeScript, Tailwind, Motion, tabler icons
- Supabase: Postgres, Auth, private Storage, Edge Functions, Realtime

## LAYOUT

Follow on every screen.

### PHONE (<768)

- Add: one column, bottom tabs, bottom sheets, main action in thumb reach, swipe between versions, correct keyboard per input
- Avoid: sidebars, wide tables, hover actions, centered modals, side-by-side forms

### TABLET (768-1199)

- Add: own layout; portrait: preview top, panel below; landscape: split view, 320px panel; list + detail; touch and stylus
- Avoid: stretched phone or squeezed desktop layout, full-width buttons, hover actions

### DESKTOP (1200+)

- Add: left rail, center content, 360px right panel, max 1440px, hover states, shortcuts, drag and drop
- Avoid: bottom tabs, oversized touch layouts, stretched text, giant empty space

### ALL

- Grid/flex, 8px spacing, edge padding 16/24/32
- No overlap, clipping, horizontal scroll or layout shift
- Safe areas and keyboard never cover controls
- Targets 44px+, text 12px+, AA contrast, visible focus
- Layout by width and orientation, not device name
- No purple gradients, emoji icons, nested cards, numbered markers

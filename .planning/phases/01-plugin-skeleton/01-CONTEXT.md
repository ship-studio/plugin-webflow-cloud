# Phase 1: Plugin Skeleton - Context

**Gathered:** 2026-03-08
**Status:** Ready for planning

<domain>
## Phase Boundary

A loadable Ship Studio plugin that builds to a single `dist/index.js`, renders a toolbar button with a state machine skeleton covering all visual states, injects scoped CSS on mount, and accesses the Ship Studio context API without bundling React. No actual CLI/auth/setup logic — that comes in Phases 2-3.

</domain>

<decisions>
## Implementation Decisions

### Toolbar button states
- Same Webflow icon in all states, differentiated by color/opacity:
  - **Loading**: Muted/gray icon with subtle pulse animation
  - **Not installed**: Gray icon with small orange warning badge (distinguishes from not-authenticated)
  - **Not authenticated**: Plain gray icon, no badge
  - **Not linked**: Normal color icon (CLI installed + logged in, but no project connected)
  - **Connected**: Normal color icon with small green dot overlay (bottom-right of icon)
- Icon + color shifts approach — no text labels on the button itself
- Tooltips on hover to show current state text

### Button interaction by state
- **Loading**: Button disabled, no interaction
- **Not installed**: Click opens a modal dialog with CLI install instructions and an "Install CLI" action button
- **Not authenticated**: Click opens a modal dialog with login prompt
- **Not linked**: Click opens a setup modal (site selection, mount path config, connect flow)
- **Connected**: Click opens a dropdown menu with site URL, "Open Dashboard" link, and "Disconnect" option

### Phase 1 placeholder behavior
- Modals and dropdown render with real layout structure and placeholder content
- Action buttons are present but disabled/grayed-out since actual logic comes in later phases
- Allows visual verification of the full state machine in Phase 1

### Branding
- Use the real Webflow icon (SVG) — not a generic cloud icon
- Follow the Vercel plugin's branding pattern exactly: same styling approach, same visual density, same class prefix convention (`webflow-*` instead of `vercel-*`)

### Claude's Discretion
- File structure: single-file vs multi-file — whatever works best for maintainability
- Exact CSS values (spacing, border-radius, shadows) — match Vercel plugin's conventions
- Tooltip implementation approach
- Loading animation specifics

</decisions>

<code_context>
## Existing Code Insights

### Reusable Assets
- **plugin-starter template**: Vite config with React externalization via data: URLs, `usePluginContext()` hook pattern, CSS injection helper, module export structure (`name`, `slots`, `onActivate`, `onDeactivate`)
- **plugin-vercel**: Full reference implementation — CSS injection via `data-*` attribute on style element, dropdown positioning pattern, modal overlay pattern, state-driven toolbar component

### Established Patterns
- **React externalization**: All plugins use `window.__SHIPSTUDIO_REACT__` globals via Vite rollup paths — must not bundle React
- **CSS injection**: Create `<style>` element on mount, remove on unmount. Class prefix convention (`vercel-*` → `webflow-*`)
- **Plugin context**: Inline `usePluginContext()` from window globals, not from SDK package
- **Single dist/index.js**: Vite lib mode with ES format, no minification

### Integration Points
- **Toolbar slot**: `export const slots = { toolbar: Component }` — only available UI slot
- **Ship Studio context API**: `shell.exec`, `openTerminal`, `showToast`, `openUrl`, `storage.read/write`
- **Host CSS variables**: `var(--bg-primary)`, `var(--border)`, `var(--text-muted)`, etc. available from host theme

</code_context>

<specifics>
## Specific Ideas

- "Vercel plugin is PERFECT" — follow its patterns exactly, adapted for Webflow branding
- Use the real Webflow icon SVG, not a placeholder

</specifics>

<deferred>
## Deferred Ideas

None — discussion stayed within phase scope

</deferred>

---

*Phase: 01-plugin-skeleton*
*Context gathered: 2026-03-08*

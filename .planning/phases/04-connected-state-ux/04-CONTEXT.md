# Phase 4: Connected State UX - Context

**Gathered:** 2026-03-08
**Status:** Ready for planning

<domain>
## Phase Boundary

A functional connected-state dropdown with dashboard access, site URL display, and the ability to disconnect the project. This phase replaces the placeholder ConnectedDropdown with real functionality. State persistence and account mismatch detection are separate phases (Phase 5).

</domain>

<decisions>
## Implementation Decisions

### Dashboard link
- Two links: "Open Dashboard" (Webflow Cloud project page) and the live site URL (clickable mount path URL at top of dropdown)
- Dashboard URL extracted from `webflow cloud init` output during setup — stored for later use
- If dashboard URL can't be extracted: show "Open Dashboard" button but disabled with tooltip "Dashboard URL not available"
- Links open in system browser via `actions.openUrl()` — one click to get there

### Mount path URL display
- Site domain extracted from `webflow cloud init` output during setup — stored alongside dashboard URL
- Displayed as clickable link at top of dropdown (e.g., `mysite.webflow.io/app`) — clicking opens live site in browser
- The clickable URL replaces a separate "Open Live Site" button — the URL display IS the live site link
- If domain unavailable: show mount path only (e.g., `/app`) — still useful for knowing the basePath

### Disconnect behavior
- Disconnect = reset project link, stay authenticated (transitions to `not-linked` state)
- Cleanup: remove `cloud.projectId` from webflow.json (preserve `cloud.framework`), clear cached state in `storage`
- Leave .env auth tokens intact — user stays authenticated
- Requires confirmation prompt: "Disconnect from Webflow Cloud? You can reconnect anytime."
- After disconnect: show toast notification "Disconnected from Webflow Cloud"

### Disconnect vs Log Out
- Both actions exist in the connected dropdown — different purposes
- Disconnect = clear project link, keep auth (→ not-linked)
- Log Out = clear auth tokens, lose everything (→ not-authenticated)
- Disconnect styled with red text (destructive action via `webflow-dropdown-action` CSS class)
- Log Out styled in normal text — less destructive since disconnect already exists as the bigger action

### Dropdown layout
- Top to bottom: Clickable site URL → separator → Open Dashboard → separator → Disconnect (red) → Log Out
- Dropdown closes automatically after any action click
- Dashboard: close after opening URL. Disconnect: close after confirmation dialog appears. Log Out: close as state transitions

### Claude's Discretion
- Exact confirmation dialog design for disconnect
- How to extract and store dashboard URL and site domain from cloud init
- Toast notification duration and styling
- Disabled state styling for "Open Dashboard" when URL unavailable
- External link icon placement and design

</decisions>

<code_context>
## Existing Code Insights

### Reusable Assets
- `ConnectedDropdown` component: existing placeholder at line 1444 with siteId prop, onLogout callback, dropdown CSS structure
- `webflow-dropdown`, `webflow-dropdown-inner`, `webflow-dropdown-item`, `webflow-dropdown-separator`, `webflow-dropdown-action` CSS classes: all ready to use
- `ExternalLinkIcon` and `DisconnectIcon` SVG components: already defined
- `actions.openUrl()`: available in plugin context for opening system browser
- `actions.showToast()`: available for post-disconnect notification
- `storage.read()`/`storage.write()`: for persisting/clearing cached state

### Established Patterns
- State machine: `useState<WebflowState>` drives all UI rendering per state
- `useWebflowStatus` hook: manages state transitions, siteId tracking, storage caching
- Logout: removes WEBFLOW_* keys from .env via shell.exec (Phase 2 pattern)
- Dropdown positioning: absolute below toolbar button, click-outside to close

### Integration Points
- Replace `ConnectedDropdown` placeholder with functional implementation
- Extend `useWebflowStatus` or wizard state to capture dashboard URL and site domain during cloud init (Phase 3's ConnectStep)
- `webflow.json` modification for disconnect (remove cloud.projectId, keep cloud.framework)
- `storage.write()` to clear cached connected state on disconnect

</code_context>

<specifics>
## Specific Ideas

- Clickable site URL at top of dropdown doubles as "Open Live Site" — no separate button needed, cleaner layout
- Dashboard URL should be captured during the cloud init flow in Phase 3's ConnectStep — Phase 4 consumes it
- Disconnect confirmation follows established modal patterns but can be simpler (inline confirmation or small dialog)
- Red text on Disconnect only (not Log Out) — matches Vercel plugin's danger action convention

</specifics>

<deferred>
## Deferred Ideas

None — discussion stayed within phase scope

</deferred>

---

*Phase: 04-connected-state-ux*
*Context gathered: 2026-03-08*

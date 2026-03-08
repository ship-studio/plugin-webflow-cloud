# Phase 2: CLI Detection + Authentication - Context

**Gathered:** 2026-03-08
**Status:** Ready for planning

<domain>
## Phase Boundary

Users can install the Webflow CLI and authenticate their Webflow account from within Ship Studio. This phase covers CLI detection, guided installation, interactive OAuth authentication, auth status display, and account switching. Framework detection, site linking, and deploy are separate phases.

</domain>

<decisions>
## Implementation Decisions

### CLI Installation Flow
- Auto-install via `shell.exec` running `npm install -g @webflow/webflow-cli`
- During install, show spinner + status text in the modal ("Installing Webflow CLI..." → success/error)
- On failure: show the error message and paste a message the user can send to Claude Code to install it for them
- After successful install: auto-advance — re-check CLI status and transition to `not-authenticated` state automatically

### Package Manager Warning
- Check for `yarn.lock` / `pnpm-lock.yaml` during the CLI install flow (not on every mount)
- Display as a yellow warning banner inside the InstallModal
- Blocking: disable the Install button until the incompatible lock file is resolved
- Provide actionable guidance: explain which lock file was found and suggest removing it + running `npm install`

### Auth Interaction Model
- Open Ship Studio terminal via `focusTerminal()`, run `webflow auth login` — matches Vercel plugin UX
- Toolbar shows a waiting/pulsing state while OAuth flow is in progress in the browser
- If user closes terminal or cancels mid-auth: silent return to `not-authenticated` state, no error shown
- Account switching is two-step: "Log Out" in dropdown returns to `not-authenticated`, user then clicks toolbar to start login again

### Auth Status Display
- Toolbar button tooltip shows email: "Webflow: user@example.com" (from `webflow whoami` output)
- Check auth on mount + after login/logout actions only — no continuous polling
- Cache last-known auth state in `storage.write()` — on mount show cached state immediately, verify with `webflow whoami` in background (fast startup, eventually consistent)

### Claude's Discretion
- Error fallback behavior when `webflow whoami` fails (CLI crash, network issue)
- Exact spinner/pulsing animation design for waiting states
- Error message copy and formatting

</decisions>

<code_context>
## Existing Code Insights

### Reusable Assets
- `usePluginContext()` — provides `shell.exec`, `storage`, `actions.focusTerminal`, `actions.showToast`
- `useShell()`, `useToast()`, `usePluginStorage()`, `useAppActions()` — convenience hooks
- `PlaceholderModal` component — reusable modal shell with header, body, close button, Escape key handling
- `InstallModal` and `AuthModal` — placeholder versions exist, need to be replaced with functional implementations
- `WebflowState` type — already includes `'not-installed'` and `'not-authenticated'` states
- CSS classes: `.webflow-btn`, `.webflow-modal`, `.webflow-modal-header`, `.webflow-modal-body` — ready to use

### Established Patterns
- CSS injection via `useEffect` with `data-webflow-plugin` attribute, cleanup on unmount
- State machine pattern: `useState<WebflowState>` drives conditional rendering per state
- Dev cycling via Alt+click for testing state transitions
- Modal trigger via `setShowModal(true)` per state

### Integration Points
- `shell.exec('webflow', ['--version'])` — CLI detection
- `shell.exec('npm', ['install', '-g', '@webflow/webflow-cli'])` — CLI installation
- `actions.focusTerminal()` — open terminal for auth flow
- `storage.read()` / `storage.write()` — persist cached auth state
- Replace simulated `setTimeout` init with real CLI/auth detection chain

</code_context>

<specifics>
## Specific Ideas

- Install failure should generate a message the user can paste to Claude Code for help, not a generic "copy command" fallback
- Two-step logout mirrors conventional auth UX — explicit logout action, then re-login is a separate choice
- Auth caching avoids a shell call on every plugin mount — show stale-but-fast, then correct in background

</specifics>

<deferred>
## Deferred Ideas

None — discussion stayed within phase scope

</deferred>

---

*Phase: 02-cli-detection-authentication*
*Context gathered: 2026-03-08*

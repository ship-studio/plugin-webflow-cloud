# Phase 3: Framework Detection + Project Setup - Context

**Gathered:** 2026-03-08
**Status:** Ready for planning

<domain>
## Phase Boundary

Users can validate their project framework (Next.js 15+ or Astro), select a Webflow site, auto-configure mount paths (basePath/assetPrefix), and establish the GitHub-to-Webflow Cloud connection via `webflow cloud init`. This phase replaces the placeholder SetupModal with a functional 3-step wizard. Deploy UX and state persistence are separate phases.

</domain>

<decisions>
## Implementation Decisions

### Setup wizard flow
- Step wizard with progress indicator, 3 steps: Framework Check → Git Check → Connect
- Steps 3 and 4 from the original plan are merged — `webflow cloud init` handles both site selection and GitHub connection, so they become a single "Connect" step
- User can navigate back to previous steps
- Each step validates when the user reaches it (not pre-validated on modal open)

### Framework detection step (Step 1)
- Detect framework from package.json (Next.js or Astro)
- Validate version compatibility (Next.js 15+ required)
- Auto-generate `webflow.json` with correct framework identifier if missing — show what was generated as confirmation
- If framework missing or version incompatible: block with actionable message (e.g., "Next.js 14.2 detected — Webflow Cloud requires 15+. Update with: `npm install next@latest`"). Disable "Next" button. Provide "Re-check" button (manual click, no polling)

### Git remote check step (Step 2)
- Check `git remote -v` for a **GitHub** remote specifically (not just any remote)
- If no GitHub remote: block with message "Webflow Cloud requires a GitHub repository" + instructions
- "Re-check" button for user to retry after fixing
- If origin points to GitLab/Bitbucket: specific message mentioning GitHub requirement

### Connect step (Step 3)
- Opens interactive terminal directly via `openTerminal('webflow', ['cloud', 'init'])` — no confirmation step before terminal
- Modal shows "waiting" state while terminal is open
- When terminal closes, detect connection result by parsing **both** `.env` file and `webflow.json` — defensive parsing with graceful fallbacks if either file is missing or malformed
- On success: transition plugin state to `connected`, close wizard

### Mount path configuration (after cloud init)
- Apply basePath and assetPrefix to framework config **after** `webflow cloud init` completes (so we have the actual mount path from Webflow)
- Auto-modify existing next.config.js or astro.config.mjs
- If config already has a different basePath: **ask the user** before overwriting (show conflict: "basePath: /old → /app")
- If no conflict: auto-apply and show what was changed

### Error handling
- All step failures: block with actionable message + disabled "Next" button + "Re-check" button (manual, no polling)
- `webflow cloud init` failure: show error from CLI + Claude Code paste message (consistent with Phase 2's install error pattern)
- Defensive parsing of .env and webflow.json — graceful fallback if files are missing/malformed

### Claude's Discretion
- Exact wizard UI design (step indicator style, transitions between steps)
- How to parse/modify framework config files (regex, AST, string replacement)
- Mount path extraction method from webflow.json
- Exact error message copy and formatting
- Whether `webflow cloud init` needs any flags or runs with defaults

</decisions>

<code_context>
## Existing Code Insights

### Reusable Assets
- `PlaceholderModal` component: reusable modal shell with header, body, close button, Escape key handling — will wrap the wizard
- `SetupModal` placeholder: exists at line 607, needs to be replaced with functional wizard
- `useWebflowStatus` hook: currently tops out at `not-linked` state — needs to add `connected` transition after successful cloud init
- `webflow-warning-banner` CSS class: ready for framework/git validation errors
- `webflow-error-message` and `webflow-error-paste` CSS classes: ready for cloud init failure UX
- `webflow-btn` and `btn-primary` CSS classes: established button styling

### Established Patterns
- `shell.exec` for non-interactive CLI commands (framework detection, git checks, config file reads)
- `openTerminal` for interactive CLI commands (cloud init with site selection)
- `.env` parsing for auth/connection state (WEBFLOW_SITE_API_TOKEN, WEBFLOW_SITE_ID)
- `storage.write()` for caching state across reloads
- Error paste message pattern from InstallModal (Phase 2)

### Integration Points
- Replace `SetupModal` component (currently placeholder)
- Update `useWebflowStatus.checkStatus()` to detect `connected` state (check webflow.json + .env for full connection)
- `ctx.project.path` — project root for filesystem operations
- `WebflowToolbar` renders SetupModal when state is `not-linked`

</code_context>

<specifics>
## Specific Ideas

- Research must actually run `webflow cloud init` and other CLI commands to understand real behavior — don't rely on docs alone (user explicitly requested this)
- Claude Code paste message pattern on cloud init failure — consistent with Phase 2 install error UX
- Post-connect: parse both .env and webflow.json for completeness, but fail gracefully if either is missing
- Wizard should feel simple despite the multi-step flow — 3 steps is the sweet spot

</specifics>

<deferred>
## Deferred Ideas

None — discussion stayed within phase scope

</deferred>

---

*Phase: 03-framework-detection-project-setup*
*Context gathered: 2026-03-08*

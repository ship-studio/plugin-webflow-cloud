# Roadmap: Webflow Cloud Plugin

## Overview

This roadmap delivers a Ship Studio toolbar plugin that connects projects to Webflow Cloud for deployment. The build order follows the plugin's state machine: a loadable plugin skeleton first, then CLI detection and authentication (the gates), then the complex framework detection and project setup flow (the differentiator), then the connected-state deploy UX, and finally state persistence and edge case polish. Each phase delivers a complete, verifiable capability that unlocks the next.

## Phases

**Phase Numbering:**
- Integer phases (1, 2, 3): Planned milestone work
- Decimal phases (2.1, 2.2): Urgent insertions (marked with INSERTED)

Decimal phases appear between their surrounding integers in numeric order.

- [ ] **Phase 1: Plugin Skeleton** - Loadable plugin with toolbar button, build system, and CSS injection
- [ ] **Phase 2: CLI Detection + Authentication** - CLI management, OAuth login, and auth status display
- [ ] **Phase 3: Framework Detection + Project Setup** - Framework validation, site selection, mount path config, and cloud init
- [x] **Phase 4: Connected State UX** - Dashboard link, mount path URL display, and disconnect flow (completed 2026-03-08)
- [ ] **Phase 5: State Persistence + Polish** - Account mismatch detection and connection state persistence across reloads

## Phase Details

### Phase 1: Plugin Skeleton
**Goal**: A plugin that loads in Ship Studio, renders a toolbar button with a state machine skeleton, and produces correct single-file output
**Depends on**: Nothing (first phase)
**Requirements**: INFRA-01, INFRA-02, INFRA-03, UI-01
**Success Criteria** (what must be TRUE):
  1. Plugin builds to a single `dist/index.js` file that Ship Studio can load via dynamic import
  2. Toolbar button renders in Ship Studio and displays distinct visual states for loading, not-installed, not-authenticated, not-linked, and connected
  3. CSS is injected on mount with `webflow-*` prefixed classes and cleaned up on unmount
  4. Plugin accesses Ship Studio context API (shell.exec, openTerminal, showToast, openUrl) without bundling React
**Plans**: 1 plan

Plans:
- [ ] 01-01-PLAN.md — Build infrastructure + toolbar component with 5-state machine, modals, and dropdown

### Phase 2: CLI Detection + Authentication
**Goal**: Users can install the Webflow CLI and authenticate their Webflow account from within Ship Studio
**Depends on**: Phase 1
**Requirements**: CLI-01, CLI-02, CLI-03, AUTH-01, AUTH-02, AUTH-03
**Success Criteria** (what must be TRUE):
  1. Plugin detects whether `@webflow/webflow-cli` is installed and guides the user through installation if missing
  2. Plugin warns users when yarn.lock or pnpm-lock.yaml is detected (Webflow Cloud requires npm)
  3. User can log in to Webflow via an interactive terminal session opened by the plugin
  4. Toolbar button displays the authenticated user's identity after successful login
  5. User can switch accounts by logging out and re-authenticating
**Plans**: 1 plan

Plans:
- [ ] 02-01-PLAN.md — CLI detection, installation with lock file warning, interactive auth, status display, and account switching

### Phase 3: Framework Detection + Project Setup
**Goal**: Users can validate their project framework, select a Webflow site, auto-configure mount paths, and establish the GitHub-to-Webflow Cloud connection
**Depends on**: Phase 2
**Requirements**: FRMK-01, FRMK-02, FRMK-03, SETUP-01, SETUP-02, SETUP-03, SETUP-04, SETUP-05
**Success Criteria** (what must be TRUE):
  1. Plugin detects the project framework (Next.js or Astro) and shows an actionable error if the framework is missing or the version is incompatible
  2. Plugin generates or validates `webflow.json` with the correct framework identifier
  3. User can select from their Webflow sites in a setup modal and the plugin auto-configures basePath and assetPrefix in the framework config to match the mount path
  4. Plugin blocks setup when no GitHub remote is detected and tells the user what to do
  5. Plugin runs `webflow cloud init` to connect the GitHub repo to Webflow Cloud, completing the setup flow
**Plans**: 2 plans

Plans:
- [ ] 03-01-PLAN.md — Wizard shell with step indicator, framework detection (Step 1), and git remote check (Step 2)
- [ ] 03-02-PLAN.md — Connect via cloud init (Step 3), mount path auto-configuration, and connected state detection

### Phase 4: Connected State UX
**Goal**: Users have a functional connected-state experience with dashboard access, site URL display, and the ability to disconnect
**Depends on**: Phase 3
**Requirements**: UI-02, UI-03, UI-04
**Success Criteria** (what must be TRUE):
  1. Connected state dropdown shows a link to the Webflow dashboard for deployment status monitoring
  2. Connected state dropdown displays the site's mount path URL (e.g., `mysite.webflow.io/app`)
  3. User can disconnect the project and return to the not-linked state
**Plans**: 1 plan

Plans:
- [ ] 04-01-PLAN.md — Functional ConnectedDropdown with site URL, dashboard link, disconnect flow, and logout

### Phase 5: State Persistence + Polish
**Goal**: Plugin connection state survives reloads and edge cases like account mismatches are handled gracefully
**Depends on**: Phase 4
**Requirements**: UI-05, UI-06
**Success Criteria** (what must be TRUE):
  1. Plugin persists connection state and restores it correctly when Ship Studio reloads
  2. Plugin detects when the currently authenticated user differs from the user who connected the project and shows a warning
**Plans**: 1 plan

Plans:
- [ ] 05-01-PLAN.md — Account mismatch detection via token hashing, warning banner with Reconnect flow, state persistence verification

## Progress

**Execution Order:**
Phases execute in numeric order: 1 -> 2 -> 3 -> 4 -> 5

| Phase | Plans Complete | Status | Completed |
|-------|----------------|--------|-----------|
| 1. Plugin Skeleton | 0/1 | Not started | - |
| 2. CLI Detection + Authentication | 0/1 | Not started | - |
| 3. Framework Detection + Project Setup | 0/2 | Not started | - |
| 4. Connected State UX | 1/1 | Complete   | 2026-03-08 |
| 5. State Persistence + Polish | 0/1 | Not started | - |

---
*Roadmap created: 2026-03-08*
*Last updated: 2026-03-08*

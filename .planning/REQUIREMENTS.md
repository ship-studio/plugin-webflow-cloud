# Requirements: Webflow Cloud Plugin

**Defined:** 2026-03-08
**Core Value:** Developers can connect their Ship Studio project to Webflow Cloud without leaving the IDE, enabling automatic deployments via GitHub CI.

## v1 Requirements

Requirements for initial release. Each maps to roadmap phases.

### CLI Management

- [x] **CLI-01**: Plugin detects whether `@webflow/webflow-cli` is installed via `webflow --version`
- [x] **CLI-02**: Plugin guides user through CLI installation via `npm install -g @webflow/webflow-cli`
- [x] **CLI-03**: Plugin detects incompatible package manager (yarn.lock/pnpm-lock.yaml) and warns user that Webflow Cloud requires npm

### Authentication

- [x] **AUTH-01**: User can authenticate with Webflow via interactive terminal (`webflow auth login`)
- [x] **AUTH-02**: Plugin displays current auth status (logged-in user) on toolbar button
- [x] **AUTH-03**: User can switch Webflow account (logout + re-login)

### Framework Validation

- [x] **FRMK-01**: Plugin detects project framework (Next.js or Astro) from package.json
- [x] **FRMK-02**: Plugin validates framework version compatibility (Next.js 15+ or Astro) and shows actionable error if incompatible
- [x] **FRMK-03**: Plugin generates or validates `webflow.json` with correct framework identifier

### Project Setup

- [x] **SETUP-01**: Plugin lists user's Webflow sites via API and lets user select one to connect
- [x] **SETUP-02**: Plugin provides a connection modal dialog for initial project setup flow
- [x] **SETUP-03**: Plugin detects git remote and blocks setup until a GitHub remote exists
- [x] **SETUP-04**: Plugin auto-configures mount path by setting `basePath` and `assetPrefix` in the framework config file
- [x] **SETUP-05**: Plugin runs `webflow cloud init` to establish GitHub repo connection with Webflow Cloud

### Toolbar & State

- [x] **UI-01**: Toolbar button displays contextual states: loading, not-installed, not-authenticated, not-linked, connected
- [x] **UI-02**: Connected state dropdown shows dashboard link for deployment status monitoring
- [x] **UI-03**: Connected state dropdown shows the site's mount path URL (e.g., `mysite.webflow.io/app`)
- [x] **UI-04**: User can disconnect project and reset to not-linked state
- [x] **UI-05**: Plugin detects account mismatch (different user than who connected) and shows warning
- [x] **UI-06**: Plugin persists connection state and restores it on reload

### Infrastructure

- [x] **INFRA-01**: Plugin builds to single `dist/index.js` via Vite with host React externalization
- [x] **INFRA-02**: Plugin uses Ship Studio plugin context API (shell.exec, openTerminal, showToast, openUrl)
- [x] **INFRA-03**: CSS is scoped with `webflow-*` class prefix and injected/cleaned up on mount/unmount

## v2 Requirements

Deferred to future release. Tracked but not in current roadmap.

### Deploy Actions

- **DEPLOY-01**: User can trigger manual deploy via `webflow cloud deploy` from toolbar
- **DEPLOY-02**: Plugin shows deploy-in-progress state after manual deploy trigger

### Environment Management

- **ENV-01**: User can view and manage environment variables from the plugin
- **ENV-02**: Plugin supports multi-environment deployment (staging/production)

## Out of Scope

| Feature | Reason |
|---------|--------|
| Real-time deployment status polling | Webflow Cloud has no deployment status API or webhooks |
| Deployment log streaming | No API available |
| Build status dot on toolbar icon | No status API to poll; would be misleading |
| Optimistic build state on git push | Deployments happen via Webflow Cloud CI, not plugin-triggered |
| DevLink component sync | Separate concern from deployment setup |
| Team/workspace selection | CLI handles this via auth context automatically |
| Create new Webflow site | Sites must already exist in Webflow; out of plugin scope |
| Preview URL generation per branch | Webflow Cloud doesn't support preview deployments |
| Rollback functionality | No rollback API; users revert via git |

## Traceability

Which phases cover which requirements. Updated during roadmap creation.

| Requirement | Phase | Status |
|-------------|-------|--------|
| CLI-01 | Phase 2 | Complete |
| CLI-02 | Phase 2 | Complete |
| CLI-03 | Phase 2 | Complete |
| AUTH-01 | Phase 2 | Complete |
| AUTH-02 | Phase 2 | Complete |
| AUTH-03 | Phase 2 | Complete |
| FRMK-01 | Phase 3 | Complete |
| FRMK-02 | Phase 3 | Complete |
| FRMK-03 | Phase 3 | Complete |
| SETUP-01 | Phase 3 | Complete |
| SETUP-02 | Phase 3 | Complete |
| SETUP-03 | Phase 3 | Complete |
| SETUP-04 | Phase 3 | Complete |
| SETUP-05 | Phase 3 | Complete |
| UI-01 | Phase 1 | Complete |
| UI-02 | Phase 4 | Complete |
| UI-03 | Phase 4 | Complete |
| UI-04 | Phase 4 | Complete |
| UI-05 | Phase 5 | Complete |
| UI-06 | Phase 5 | Complete |
| INFRA-01 | Phase 1 | Complete |
| INFRA-02 | Phase 1 | Complete |
| INFRA-03 | Phase 1 | Complete |

**Coverage:**
- v1 requirements: 23 total
- Mapped to phases: 23
- Unmapped: 0

---
*Requirements defined: 2026-03-08*
*Last updated: 2026-03-08 after roadmap creation*

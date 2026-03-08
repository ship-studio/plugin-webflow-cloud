---
phase: 03-framework-detection-project-setup
plan: 02
subsystem: ui
tags: [react, wizard, webflow-cloud, terminal, config, mount-path]

# Dependency graph
requires:
  - phase: 03-framework-detection-project-setup
    provides: "3-step wizard shell, FrameworkStep, GitCheckStep, ConnectStep placeholder"
provides:
  - "ConnectStep: interactive terminal launch for webflow cloud init"
  - "Connection detection from .env (WEBFLOW_SITE_ID) and webflow.json (cloud.projectId)"
  - "Mount path auto-configuration for Next.js (basePath/assetPrefix) and Astro (base/assetsPrefix)"
  - "Conflict detection for existing basePath with user confirmation"
  - "useWebflowStatus connected state detection via webflow.json projectId"
affects: [04-deploy, cloud-status]

# Tech tracking
tech-stack:
  added: []
  patterns:
    - "Interactive terminal pattern: openTerminal returns Promise, check files after resolve"
    - "Config file modification: regex-based insertion with fallback to manual instructions"
    - "Defensive connection detection: check EITHER .env or webflow.json for success"

key-files:
  created: []
  modified:
    - src/index.tsx
    - dist/index.js

key-decisions:
  - "Connection success is determined by EITHER .env WEBFLOW_SITE_ID or webflow.json cloud.projectId (defensive)"
  - "Mount path defaults to /app if not found in webflow.json"
  - "Config file modification uses regex patterns with manual fallback for unrecognized structures"
  - "Auto-close wizard 1.5s after config apply or manual instructions shown"

patterns-established:
  - "Interactive terminal flow: launch -> show waiting -> detect result from files -> act"
  - "Config modification pattern: detect file -> read -> check conflict -> apply or ask -> write"

requirements-completed: [SETUP-01, SETUP-04, SETUP-05]

# Metrics
duration: 3min
completed: 2026-03-08
---

# Phase 03 Plan 02: Connect Step + Mount Path Config Summary

**Interactive terminal flow for webflow cloud init with connection detection, auto-configuration of basePath/assetPrefix in framework config, and connected state detection in useWebflowStatus**

## Performance

- **Duration:** 3 min
- **Started:** 2026-03-08T12:12:42Z
- **Completed:** 2026-03-08T12:15:16Z
- **Tasks:** 2
- **Files modified:** 2

## Accomplishments
- Replaced ConnectStep placeholder with full interactive terminal flow (initial -> waiting -> success/error)
- Connection detected defensively from both .env and webflow.json after terminal closes
- Mount path auto-applied to Next.js config (basePath + assetPrefix) or Astro config (base + assetsPrefix)
- Conflict detection asks user before overwriting existing different basePath
- useWebflowStatus now distinguishes connected from not-linked via webflow.json projectId
- Full wizard flow: Framework Check -> Git Check -> Connect -> Config -> Connected

## Task Commits

Each task was committed atomically:

1. **Task 1: Implement ConnectStep with interactive terminal and connection detection** - `ce0e30c` (feat)
2. **Task 2: Update useWebflowStatus for connected state detection** - `7f453dd` (feat)

## Files Created/Modified
- `src/index.tsx` - ConnectStep full implementation with mount path config, useWebflowStatus connected state check, SetupModal framework threading
- `dist/index.js` - Built plugin with complete wizard flow

## Decisions Made
- Connection success checked from EITHER .env or webflow.json (defensive, per user decision in CONTEXT.md)
- Mount path defaults to /app if webflow.json has no mountPath field; user can edit before applying
- Config file modification uses regex for common patterns (const nextConfig = {, defineConfig({, etc.) with manual fallback
- Terminal exit code ignored -- actual file contents determine success (user may close terminal manually)
- Wizard auto-closes 1.5s after config is applied or manual instructions shown

## Deviations from Plan

None - plan executed exactly as written. Task 1 included the mount path configuration UI inline since it's part of the ConnectStep flow (as noted in the plan: "mount path config happens inline before calling onConnected").

## Issues Encountered
None

## User Setup Required
None - no external service configuration required.

## Next Phase Readiness
- Full setup wizard complete: framework detection, git check, cloud connection, config modification
- Plugin correctly detects connected state on subsequent loads
- Ready for Phase 4 (Deploy UX) which builds on the connected state

## Self-Check: PASSED

All files exist, all commits verified.

---
*Phase: 03-framework-detection-project-setup*
*Completed: 2026-03-08*

---
phase: 04-connected-state-ux
plan: 01
subsystem: ui
tags: [react, webflow, dropdown, disconnect, storage]

# Dependency graph
requires:
  - phase: 03-framework-detection-project-setup
    provides: webflow.json config with cloud.projectId, mountPath, framework
provides:
  - Functional ConnectedDropdown with site URL, dashboard link, disconnect, logout
  - Data capture pipeline for dashboardUrl, siteDomain, mountPath in storage
  - handleDisconnect that cleans webflow.json while preserving framework
affects: [05-deploy-flow]

# Tech tracking
tech-stack:
  added: []
  patterns: [connected-state data persistence, disconnect flow with config cleanup]

key-files:
  created: []
  modified: [src/index.tsx]

key-decisions:
  - "Dashboard URL fallback constructed from siteId when not in webflow.json"
  - "Disconnect uses window.confirm for user confirmation before action"
  - "State set to not-linked before async cleanup to avoid race conditions"

patterns-established:
  - "Storage shape consistency: all storage.write calls include dashboardUrl, siteDomain, mountPath fields"
  - "Disconnect preserves cloud.framework in webflow.json while removing projectId and mountPath"

requirements-completed: [UI-02, UI-03, UI-04]

# Metrics
duration: 3min
completed: 2026-03-08
---

# Phase 4 Plan 1: Connected State UX Summary

**Functional ConnectedDropdown with clickable site URL, dashboard link, disconnect flow preserving auth, and data persistence pipeline**

## Performance

- **Duration:** 3 min
- **Started:** 2026-03-08T12:52:23Z
- **Completed:** 2026-03-08T12:55:11Z
- **Tasks:** 2
- **Files modified:** 1

## Accomplishments
- useWebflowStatus hook now captures and persists dashboardUrl, siteDomain, mountPath from webflow.json
- ConnectedDropdown rewritten with 4-item layout: site URL, Open Dashboard, Disconnect, Log Out
- Disconnect handler cleans webflow.json (removes projectId, preserves framework), clears storage, shows toast
- All storage.write calls maintain consistent shape with the new fields

## Task Commits

Each task was committed atomically:

1. **Task 1: Capture dashboard URL, site domain, and mount path during cloud init** - `7e86a1b` (feat)
2. **Task 2: Rewrite ConnectedDropdown with disconnect handler and toolbar wiring** - `65a0f35` (feat)

## Files Created/Modified
- `src/index.tsx` - Extended useWebflowStatus with 3 new state fields, rewrote ConnectedDropdown, added handleDisconnect to WebflowToolbar

## Decisions Made
- Dashboard URL fallback: construct `https://webflow.com/dashboard/sites/${siteId}` when not present in webflow.json
- Disconnect confirmation via `window.confirm` for simplicity (matches plan decision)
- State transition happens before async webflow.json cleanup to avoid UI race conditions
- detectConnection now returns all metadata, removing duplicate webflow.json reads in handleConnect

## Deviations from Plan

None - plan executed exactly as written.

## Issues Encountered
None

## User Setup Required
None - no external service configuration required.

## Next Phase Readiness
- Connected state UX is fully functional with all dropdown actions
- Ready for Phase 5 deploy flow which will use the connected state as its starting point
- dashboardUrl and siteDomain available in storage for any future features

---
*Phase: 04-connected-state-ux*
*Completed: 2026-03-08*

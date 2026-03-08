---
phase: 03-framework-detection-project-setup
plan: 01
subsystem: ui
tags: [react, wizard, framework-detection, git, webflow-cloud]

# Dependency graph
requires:
  - phase: 02-cli-detection-authentication
    provides: "PlaceholderModal shell, shell.exec pattern, SetupModal placeholder, CSS classes"
provides:
  - "3-step wizard shell with StepIndicator, step navigation"
  - "FrameworkStep: Next.js/Astro detection from package.json with version validation"
  - "GitCheckStep: GitHub remote detection with provider-specific errors"
  - "webflow.json auto-generation with cloud.framework field"
  - "ConnectStep placeholder ready for Plan 02 implementation"
affects: [03-02, cloud-init, connect-step]

# Tech tracking
tech-stack:
  added: []
  patterns:
    - "Wizard step pattern: each step component receives shell + onNext/onBack props"
    - "Detection pattern: useEffect on mount runs async check, Re-check button re-runs manually"
    - "webflow.json merge pattern: read existing, merge cloud section, write back"

key-files:
  created: []
  modified:
    - src/index.tsx
    - dist/index.js

key-decisions:
  - "Each wizard step validates on mount via useEffect, not pre-validated"
  - "webflow.json is merged (not overwritten) to preserve existing library/devlink sections"
  - "ConnectStep is a placeholder with disabled button -- Plan 02 implements the interactive terminal flow"

patterns-established:
  - "Wizard step component pattern: { shell, onNext, onBack } props with loading/error/success states"
  - "Detection result type: { status, message, ...extra } with three-state rendering"
  - "Re-check button pattern: manual retry via callback, no polling"

requirements-completed: [FRMK-01, FRMK-02, FRMK-03, SETUP-02, SETUP-03]

# Metrics
duration: 2min
completed: 2026-03-08
---

# Phase 03 Plan 01: Framework Detection + Git Check Wizard Summary

**3-step setup wizard with framework detection from package.json, Next.js 15+ version validation, webflow.json generation, and GitHub remote checking with provider-specific error messages**

## Performance

- **Duration:** 2 min
- **Started:** 2026-03-08T12:08:08Z
- **Completed:** 2026-03-08T12:10:23Z
- **Tasks:** 2
- **Files modified:** 2

## Accomplishments
- Replaced placeholder SetupModal with functional 3-step wizard (Framework, Git, Connect)
- Step 1 detects Next.js/Astro from package.json, validates Next.js 15+ version, auto-generates/merges webflow.json
- Step 2 checks for GitHub remote, shows specific errors for GitLab/Bitbucket/missing remotes
- Step indicator with numbered circles, active/complete visual states, and connector lines
- Back/Next navigation and Re-check buttons on both validation steps

## Task Commits

Each task was committed atomically:

1. **Task 1: Replace SetupModal with 3-step wizard shell and implement Framework Check step** - `75fb6fd` (feat)
2. **Task 2: Implement Git Check step (Step 2)** - `2147bb8` (feat)

## Files Created/Modified
- `src/index.tsx` - Added StepIndicator, FrameworkStep, GitCheckStep, ConnectStep, updated SetupModal to wizard with step navigation, added wizard CSS classes
- `dist/index.js` - Built plugin with all wizard components

## Decisions Made
- Each step validates on mount (useEffect), not pre-validated on modal open -- per user decision in CONTEXT.md
- webflow.json is read/merged/written rather than overwritten to preserve other sections (library, devlink)
- ConnectStep is intentionally a placeholder -- Plan 02 will implement the interactive terminal flow
- Version parsing strips ^~>=< prefixes and checks parseInt of major version for simplicity

## Deviations from Plan

None - plan executed exactly as written.

## Issues Encountered
None

## User Setup Required
None - no external service configuration required.

## Next Phase Readiness
- Wizard shell complete with step navigation, ready for Plan 02 to implement ConnectStep
- FrameworkStep and GitCheckStep are fully functional with all error states
- webflow.json is pre-generated before cloud init (prevents scaffolding issue per research)

---
*Phase: 03-framework-detection-project-setup*
*Completed: 2026-03-08*

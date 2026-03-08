---
phase: 03-framework-detection-project-setup
verified: 2026-03-08T12:30:00Z
status: passed
score: 12/12 must-haves verified
---

# Phase 03: Framework Detection & Project Setup Verification Report

**Phase Goal:** Users can validate their project framework, select a Webflow site, auto-configure mount paths, and establish the GitHub-to-Webflow Cloud connection
**Verified:** 2026-03-08T12:30:00Z
**Status:** passed
**Re-verification:** No -- initial verification

## Goal Achievement

### Observable Truths

| # | Truth | Status | Evidence |
|---|-------|--------|----------|
| 1 | Plugin detects Next.js or Astro from package.json and displays the result | VERIFIED | FrameworkStep (line 754) reads package.json via shell.exec, parses dependencies for 'next' or 'astro', displays detected framework with version |
| 2 | Plugin shows actionable error when framework is missing or version is incompatible (Next.js < 15) | VERIFIED | Lines 791-811: version validation with major < 15 error message including upgrade command; missing framework shows "No supported framework found" |
| 3 | Plugin auto-generates webflow.json with correct framework identifier if missing, shows confirmation | VERIFIED | Lines 816-841: reads existing webflow.json, merges cloud.framework field, writes via shell.exec, shows "webflow.json configured with framework: {id}" |
| 4 | Plugin blocks setup when no GitHub remote is detected and tells user what to do | VERIFIED | Lines 909-914: exit_code !== 0 shows "Not a git repository. Initialize with: git init"; lines 955-965: no remote shows command to add one |
| 5 | Plugin shows specific message when remote points to GitLab/Bitbucket instead of GitHub | VERIFIED | Lines 935-952: checks for gitlab.com and bitbucket.org with provider-specific error messages |
| 6 | 3-step wizard replaces placeholder SetupModal with step indicator, back navigation, and per-step validation | VERIFIED | SetupModal (line 1394) with currentStep state, StepIndicator (line 720), conditional rendering for steps 1-3, Back/Next navigation |
| 7 | User can initiate webflow cloud init from the wizard's Connect step via interactive terminal | VERIFIED | Line 1072: `actions.openTerminal('webflow', ['cloud', 'init'])` |
| 8 | Plugin detects connection success by parsing both .env and webflow.json after terminal closes | VERIFIED | Lines 1040-1064: detectConnection checks .env for WEBFLOW_SITE_ID and webflow.json for cloud.projectId; success if EITHER has data |
| 9 | Plugin auto-configures basePath and assetPrefix in the framework config file after successful connection | VERIFIED | Lines 1109-1241: applyMountPathConfig detects config file, applies basePath/assetPrefix (Next.js) or base/assetsPrefix (Astro) with regex patterns and manual fallback |
| 10 | Plugin asks user before overwriting an existing different basePath | VERIFIED | Lines 1152-1161: checks for existing basePath conflict, shows conflict UI with "Keep Existing" and "Update" buttons (lines 1356-1365) |
| 11 | Plugin transitions to connected state after successful setup | VERIFIED | Line 1597: onConnected callback calls checkStatus(); line 132: checkStatus sets state to 'connected' when projectId found |
| 12 | useWebflowStatus correctly detects connected state on subsequent loads | VERIFIED | Lines 125-139: checkStatus reads webflow.json, checks cloud.projectId, sets 'connected'; lines 147-177: on mount restores cached state then re-verifies |

**Score:** 12/12 truths verified

### Required Artifacts

| Artifact | Expected | Status | Details |
|----------|----------|--------|---------|
| `src/index.tsx` | SetupModal wizard with FrameworkStep, GitCheckStep, ConnectStep | VERIFIED | 1638 lines; contains SetupModal (line 1394), FrameworkStep (754), GitCheckStep (895), ConnectStep (1015), StepIndicator (720) |
| `dist/index.js` | Built plugin with wizard | VERIFIED | 1286 lines; contains 39 occurrences of key wizard patterns (basePath, projectId, github.com, etc.) |

### Key Link Verification

| From | To | Via | Status | Details |
|------|----|-----|--------|---------|
| SetupModal | FrameworkStep | step state machine rendering Step 1 | WIRED | Line 1420: `currentStep === 1 && <FrameworkStep ...>` |
| FrameworkStep | shell.exec | package.json parsing for framework detection | WIRED | Line 765: `shell.exec('cat', ['package.json'])` |
| SetupModal | GitCheckStep | step state machine rendering Step 2 | WIRED | Line 1423: `currentStep === 2 && <GitCheckStep ...>` |
| GitCheckStep | shell.exec | git remote -v for GitHub detection | WIRED | Line 906: `shell.exec('git', ['remote', '-v'])` |
| ConnectStep | openTerminal | launches webflow cloud init in interactive terminal | WIRED | Line 1072: `actions.openTerminal('webflow', ['cloud', 'init'])` |
| ConnectStep | .env + webflow.json | parses both files after terminal closes to detect success | WIRED | Lines 1046-1060: reads .env for WEBFLOW_SITE_ID, webflow.json for cloud.projectId |
| ConnectStep | framework config | modifies next.config or astro.config with basePath/assetPrefix | WIRED | Lines 1109-1241: full config detection, conflict check, regex-based modification, write-back |
| useWebflowStatus | connected state | checks webflow.json projectId to distinguish not-linked from connected | WIRED | Lines 125-139: parses webflow.json, sets 'connected' if cloud.projectId exists |
| SetupModal | WebflowToolbar | call site passes shell, actions, onConnected props | WIRED | Line 1597: `<SetupModal onClose=... shell={ctx.shell} actions={ctx.actions} onConnected=...>` |

### Requirements Coverage

| Requirement | Source Plan | Description | Status | Evidence |
|-------------|------------|-------------|--------|----------|
| FRMK-01 | 03-01 | Plugin detects project framework (Next.js or Astro) from package.json | SATISFIED | FrameworkStep parses package.json dependencies for 'next' and 'astro' |
| FRMK-02 | 03-01 | Plugin validates framework version compatibility (Next.js 15+) | SATISFIED | Version parsing strips prefixes, checks major < 15, shows actionable error |
| FRMK-03 | 03-01 | Plugin generates or validates webflow.json with correct framework identifier | SATISFIED | Reads/merges/writes webflow.json with cloud.framework field |
| SETUP-01 | 03-02 | Plugin lists user's Webflow sites via API and lets user select one to connect | SATISFIED | Site selection delegated to interactive `webflow cloud init` CLI terminal (per research findings) |
| SETUP-02 | 03-01 | Plugin provides a connection modal dialog for initial project setup flow | SATISFIED | SetupModal is a 3-step wizard rendered in PlaceholderModal shell |
| SETUP-03 | 03-01 | Plugin detects git remote and blocks setup until a GitHub remote exists | SATISFIED | GitCheckStep checks git remote -v, blocks with disabled Next button on failure |
| SETUP-04 | 03-02 | Plugin auto-configures mount path by setting basePath and assetPrefix | SATISFIED | applyMountPathConfig handles Next.js and Astro config files with regex modification |
| SETUP-05 | 03-02 | Plugin runs webflow cloud init to establish GitHub repo connection | SATISFIED | ConnectStep calls openTerminal('webflow', ['cloud', 'init']) |

No orphaned requirements found -- all 8 IDs from plans match REQUIREMENTS.md Phase 3 mapping.

### Anti-Patterns Found

| File | Line | Pattern | Severity | Impact |
|------|------|---------|----------|--------|
| src/index.tsx | 560 | `PlaceholderModal` function name | Info | This is the modal wrapper component name from Phase 2, not a placeholder implementation. Used consistently as a reusable shell. No impact. |

No blocker or warning-level anti-patterns found. No TODO/FIXME/HACK comments. No empty implementations or stub returns.

### Human Verification Required

### 1. Wizard Step Navigation

**Test:** Open the plugin in not-linked state, click the toolbar button to open the wizard. Navigate forward through all 3 steps and back again.
**Expected:** Step indicator updates (active/complete states with checkmark), content transitions cleanly, Back is disabled on Step 1, Next is disabled when validation fails.
**Why human:** Visual behavior and CSS rendering cannot be verified programmatically.

### 2. Framework Detection in Real Project

**Test:** In a Next.js 15+ project, open the wizard and observe Step 1.
**Expected:** Detects Next.js with correct version, generates/updates webflow.json, shows green success message with framework details.
**Why human:** Requires real filesystem state and shell execution context.

### 3. webflow cloud init Interactive Flow

**Test:** Reach Step 3, click Connect, complete the webflow cloud init interactive setup in the terminal.
**Expected:** After terminal closes, plugin detects connection from .env/webflow.json, shows success, prompts for mount path configuration, auto-modifies next.config with basePath/assetPrefix.
**Why human:** Requires interactive terminal, real Webflow account, and real GitHub repository.

### 4. Mount Path Conflict Resolution

**Test:** Set a different basePath in next.config before connecting. Complete the connect flow.
**Expected:** Plugin detects the conflict and shows "Keep Existing" / "Update" options rather than silently overwriting.
**Why human:** Requires specific filesystem state setup.

### Gaps Summary

No gaps found. All 12 observable truths are verified. All 8 requirements (FRMK-01 through FRMK-03, SETUP-01 through SETUP-05) are satisfied. All artifacts exist, are substantive (no stubs), and are properly wired. The build artifact (dist/index.js) contains all expected patterns. The useWebflowStatus hook correctly distinguishes connected from not-linked state based on webflow.json projectId.

---

_Verified: 2026-03-08T12:30:00Z_
_Verifier: Claude (gsd-verifier)_

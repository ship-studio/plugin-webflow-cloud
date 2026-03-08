---
phase: 2
slug: cli-detection-authentication
status: draft
nyquist_compliant: false
wave_0_complete: false
created: 2026-03-08
---

# Phase 2 — Validation Strategy

> Per-phase validation contract for feedback sampling during execution.

---

## Test Infrastructure

| Property | Value |
|----------|-------|
| **Framework** | Manual testing (no test framework in project) |
| **Config file** | none |
| **Quick run command** | `npm run build` |
| **Full suite command** | `npm run build` |
| **Estimated runtime** | ~10 seconds |

---

## Sampling Rate

- **After every task commit:** Run `npm run build`
- **After every plan wave:** Run `npm run build` + manual test in Ship Studio
- **Before `/gsd:verify-work`:** Full suite must be green
- **Max feedback latency:** 10 seconds

---

## Per-Task Verification Map

| Task ID | Plan | Wave | Requirement | Test Type | Automated Command | File Exists | Status |
|---------|------|------|-------------|-----------|-------------------|-------------|--------|
| 02-01-01 | 01 | 1 | CLI-01 | manual | `npm run build` | N/A | ⬜ pending |
| 02-01-02 | 01 | 1 | CLI-02 | manual | `npm run build` | N/A | ⬜ pending |
| 02-01-03 | 01 | 1 | CLI-03 | manual | `npm run build` | N/A | ⬜ pending |
| 02-02-01 | 02 | 1 | AUTH-01 | manual-only | N/A (requires Ship Studio runtime) | N/A | ⬜ pending |
| 02-02-02 | 02 | 1 | AUTH-02 | manual-only | N/A (requires Ship Studio runtime) | N/A | ⬜ pending |
| 02-02-03 | 02 | 1 | AUTH-03 | manual-only | N/A (requires Ship Studio runtime) | N/A | ⬜ pending |

*Status: ⬜ pending · ✅ green · ❌ red · ⚠️ flaky*

---

## Wave 0 Requirements

None — this is a UI plugin that requires Ship Studio runtime for meaningful testing. Build compilation is the only automated check available.

---

## Manual-Only Verifications

| Behavior | Requirement | Why Manual | Test Instructions |
|----------|-------------|------------|-------------------|
| Detect CLI via `webflow --version` | CLI-01 | Requires system CLI binary | Run in Ship Studio, verify detection message |
| Install CLI via npm with spinner | CLI-02 | Requires terminal + npm runtime | Uninstall CLI, trigger install flow, verify spinner + success |
| Detect non-npm lock files | CLI-03 | Requires filesystem with lock files | Create yarn.lock in project, verify warning appears |
| Auth via interactive terminal | AUTH-01 | Requires Ship Studio terminal + browser OAuth | Click login, complete OAuth flow, verify success |
| Display auth status on toolbar | AUTH-02 | Requires Ship Studio toolbar rendering | After auth, verify toolbar shows user identity |
| Switch accounts (logout + re-login) | AUTH-03 | Requires Ship Studio terminal + .env manipulation | Click logout, verify .env cleared, re-auth, verify new identity |

---

## Validation Sign-Off

- [ ] All tasks have `<automated>` verify or Wave 0 dependencies
- [ ] Sampling continuity: no 3 consecutive tasks without automated verify
- [ ] Wave 0 covers all MISSING references
- [ ] No watch-mode flags
- [ ] Feedback latency < 10s
- [ ] `nyquist_compliant: true` set in frontmatter

**Approval:** pending

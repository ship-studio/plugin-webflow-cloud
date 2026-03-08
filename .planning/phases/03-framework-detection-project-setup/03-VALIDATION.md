---
phase: 3
slug: framework-detection-project-setup
status: draft
nyquist_compliant: false
wave_0_complete: false
created: 2026-03-08
---

# Phase 3 — Validation Strategy

> Per-phase validation contract for feedback sampling during execution.

---

## Test Infrastructure

| Property | Value |
|----------|-------|
| **Framework** | Manual testing via Ship Studio host |
| **Config file** | None — plugin is tested within Ship Studio IDE |
| **Quick run command** | `npm run build` |
| **Full suite command** | `npm run build` + manual test in Ship Studio |
| **Estimated runtime** | ~10 seconds (build) |

---

## Sampling Rate

- **After every task commit:** Run `npm run build`
- **After every plan wave:** Run `npm run build` + manual walkthrough in Ship Studio
- **Before `/gsd:verify-work`:** Full suite must be green
- **Max feedback latency:** 10 seconds

---

## Per-Task Verification Map

| Task ID | Plan | Wave | Requirement | Test Type | Automated Command | File Exists | Status |
|---------|------|------|-------------|-----------|-------------------|-------------|--------|
| 03-01-01 | 01 | 1 | FRMK-01 | manual-only | `npm run build` | N/A | ⬜ pending |
| 03-01-02 | 01 | 1 | FRMK-02 | manual-only | `npm run build` | N/A | ⬜ pending |
| 03-01-03 | 01 | 1 | FRMK-03 | manual-only | `npm run build` | N/A | ⬜ pending |
| 03-02-01 | 02 | 1 | SETUP-01 | manual-only | `npm run build` | N/A | ⬜ pending |
| 03-02-02 | 02 | 1 | SETUP-02 | manual-only | `npm run build` | N/A | ⬜ pending |
| 03-02-03 | 02 | 1 | SETUP-03 | manual-only | `npm run build` | N/A | ⬜ pending |
| 03-03-01 | 03 | 2 | SETUP-04 | manual-only | `npm run build` | N/A | ⬜ pending |
| 03-03-02 | 03 | 2 | SETUP-05 | manual-only | `npm run build` | N/A | ⬜ pending |

*Status: ⬜ pending · ✅ green · ❌ red · ⚠️ flaky*

---

## Wave 0 Requirements

None — no automated test infrastructure applicable for this plugin type. Build check (`npm run build`) is the primary automated validation.

---

## Manual-Only Verifications

| Behavior | Requirement | Why Manual | Test Instructions |
|----------|-------------|------------|-------------------|
| Detects Next.js or Astro from package.json | FRMK-01 | Requires Ship Studio host context API | Open plugin in Ship Studio project with Next.js/Astro, verify detection |
| Shows error for Next.js < 15 | FRMK-02 | Requires UI interaction in Ship Studio | Test with Next.js 14 project, verify error message |
| Generates/validates webflow.json | FRMK-03 | Requires Ship Studio filesystem access | Run setup, verify webflow.json created with correct framework |
| Site selection via setup modal | SETUP-01 | Interactive Webflow API + UI | Complete wizard step 1, verify site list loads and selection works |
| Setup modal wizard with 3 steps | SETUP-02 | UI component requiring visual verification | Walk through all 3 wizard steps |
| Blocks on missing GitHub remote | SETUP-03 | Requires git repo context | Test in project without GitHub remote, verify blocking message |
| Auto-configures basePath/assetPrefix | SETUP-04 | Requires filesystem + framework config access | Complete setup, verify next.config/astro.config updated |
| Runs webflow cloud init | SETUP-05 | Interactive terminal session | Complete setup, verify cloud init executes successfully |

---

## Validation Sign-Off

- [ ] All tasks have `<automated>` verify or Wave 0 dependencies
- [ ] Sampling continuity: no 3 consecutive tasks without automated verify
- [ ] Wave 0 covers all MISSING references
- [ ] No watch-mode flags
- [ ] Feedback latency < 10s
- [ ] `nyquist_compliant: true` set in frontmatter

**Approval:** pending

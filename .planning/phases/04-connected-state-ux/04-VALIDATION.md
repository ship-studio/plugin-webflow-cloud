---
phase: 4
slug: connected-state-ux
status: draft
nyquist_compliant: false
wave_0_complete: false
created: 2026-03-08
---

# Phase 4 — Validation Strategy

> Per-phase validation contract for feedback sampling during execution.

---

## Test Infrastructure

| Property | Value |
|----------|-------|
| **Framework** | None — plugin runs inside Ship Studio host |
| **Config file** | none — no test framework applicable |
| **Quick run command** | N/A — manual verification in plugin host |
| **Full suite command** | N/A — manual verification in plugin host |
| **Estimated runtime** | ~60 seconds (manual walkthrough) |

---

## Sampling Rate

- **After every task commit:** Manual verification in Ship Studio plugin host
- **After every plan wave:** Full manual walkthrough of connected state dropdown
- **Before `/gsd:verify-work`:** All three requirements verified manually
- **Max feedback latency:** 60 seconds

---

## Per-Task Verification Map

| Task ID | Plan | Wave | Requirement | Test Type | Automated Command | File Exists | Status |
|---------|------|------|-------------|-----------|-------------------|-------------|--------|
| 04-01-xx | 01 | 1 | UI-02 | manual-only | N/A — UI in plugin host | N/A | ⬜ pending |
| 04-01-xx | 01 | 1 | UI-03 | manual-only | N/A — UI in plugin host | N/A | ⬜ pending |
| 04-01-xx | 01 | 1 | UI-04 | manual-only | N/A — UI in plugin host | N/A | ⬜ pending |

*Status: ⬜ pending · ✅ green · ❌ red · ⚠️ flaky*

---

## Wave 0 Requirements

*Existing infrastructure covers all phase requirements — no test framework is practical for this plugin architecture. Manual verification checklist serves as the validation mechanism.*

---

## Manual-Only Verifications

| Behavior | Requirement | Why Manual | Test Instructions |
|----------|-------------|------------|-------------------|
| Dashboard link renders and opens URL on click; disabled when URL null | UI-02 | Plugin runs inside Ship Studio host with injected context APIs — no JSDOM-compatible mock layer | 1. Connect a project 2. Open dropdown 3. Verify dashboard link appears 4. Click link, verify it opens in browser |
| Site URL displays at top, clickable when available, mount path fallback | UI-03 | Single-file architecture with host-injected dependencies makes unit testing impractical | 1. Connect a project 2. Open dropdown 3. Verify site URL shows at top 4. Click URL, verify it opens 5. Test fallback when URL unavailable |
| Disconnect removes projectId, clears storage, transitions to not-linked, shows toast | UI-04 | Requires full plugin host lifecycle (storage, shell, actions APIs) | 1. From connected state, click disconnect 2. Confirm dialog 3. Verify webflow.json no longer has projectId 4. Verify UI returns to not-linked state 5. Verify toast notification |

---

## Validation Sign-Off

- [ ] All tasks have `<automated>` verify or Wave 0 dependencies
- [x] Sampling continuity: manual verification after each task commit
- [x] Wave 0 covers all MISSING references (N/A — all manual)
- [x] No watch-mode flags
- [ ] Feedback latency < 60s
- [ ] `nyquist_compliant: true` set in frontmatter

**Approval:** pending

---
phase: 5
slug: state-persistence-polish
status: draft
nyquist_compliant: true
wave_0_complete: true
created: 2026-03-08
---

# Phase 5 — Validation Strategy

> Per-phase validation contract for feedback sampling during execution.

---

## Test Infrastructure

| Property | Value |
|----------|-------|
| **Framework** | Manual testing (Ship Studio plugin — no test framework) |
| **Config file** | none — manual verification in Ship Studio dev mode |
| **Quick run command** | Manual: reload plugin in Ship Studio |
| **Full suite command** | Manual: full walkthrough of mismatch detection + persistence |
| **Estimated runtime** | ~60 seconds per manual pass |

---

## Sampling Rate

- **After every task commit:** Manual verification in Ship Studio dev mode
- **After every plan wave:** Full manual walkthrough of mismatch detection + persistence
- **Before `/gsd:verify-work`:** All 6 behaviors verified manually
- **Max feedback latency:** ~60 seconds

---

## Per-Task Verification Map

| Task ID | Plan | Wave | Requirement | Test Type | Automated Command | File Exists | Status |
|---------|------|------|-------------|-----------|-------------------|-------------|--------|
| 05-01-01 | 01 | 1 | UI-05 | manual | Manual: verify hash stored on connect | N/A | ⬜ pending |
| 05-01-02 | 01 | 1 | UI-05 | manual | Manual: change token, reload, verify banner | N/A | ⬜ pending |
| 05-01-03 | 01 | 1 | UI-05 | manual | Manual: click Reconnect, verify disconnect+modal | N/A | ⬜ pending |
| 05-01-04 | 01 | 1 | UI-05 | manual | Manual: dismiss banner, verify session-only | N/A | ⬜ pending |
| 05-01-05 | 01 | 1 | UI-06 | manual | Manual: connect, reload, verify state restored | N/A | ⬜ pending |
| 05-01-06 | 01 | 1 | UI-06 | manual | Manual: edit storage, reload, verify correction | N/A | ⬜ pending |

*Status: ⬜ pending · ✅ green · ❌ red · ⚠️ flaky*

---

## Wave 0 Requirements

Existing infrastructure covers all phase requirements. No test framework investment needed — this is a Ship Studio plugin with host-provided context (shell.exec, storage API) that would require mocking the entire PluginContextValue interface.

---

## Manual-Only Verifications

| Behavior | Requirement | Why Manual | Test Instructions |
|----------|-------------|------------|-------------------|
| Mismatch detected when token hash differs | UI-05 | Plugin runs in Ship Studio Electron host; no test framework | Connect project, change WEBFLOW_SITE_API_TOKEN in .env, reload plugin, verify warning banner appears |
| Warning banner renders with Reconnect button | UI-05 | UI rendering requires host context | Trigger mismatch, verify yellow banner with "Reconnect" button visible |
| Reconnect flow (disconnect + SetupModal) | UI-05 | Requires full plugin lifecycle | Click Reconnect in mismatch banner, verify disconnect cleanup then SetupModal opens |
| Warning dismissible per session | UI-05 | Session state requires live runtime | Click X on banner, verify gone; reload, verify returns if mismatch persists |
| State persists across reload | UI-06 | Requires Ship Studio reload cycle | Connect project, reload Ship Studio, verify connected state restored |
| Silent correction on cache/reality diverge | UI-06 | Requires manual storage manipulation | Edit storage to stale data, reload, verify plugin self-corrects |

---

## Validation Sign-Off

- [x] All tasks have manual verify instructions
- [x] Sampling continuity: manual verification after each task commit
- [x] Wave 0 covers all MISSING references (none needed)
- [x] No watch-mode flags
- [x] Feedback latency < 60s
- [x] `nyquist_compliant: true` set in frontmatter

**Approval:** pending

---
phase: 1
slug: plugin-skeleton
status: draft
nyquist_compliant: false
wave_0_complete: false
created: 2026-03-08
---

# Phase 1 — Validation Strategy

> Per-phase validation contract for feedback sampling during execution.

---

## Test Infrastructure

| Property | Value |
|----------|-------|
| **Framework** | Manual visual testing + build smoke tests |
| **Config file** | none — Wave 0 installs |
| **Quick run command** | `npm run build` |
| **Full suite command** | `npm run build && test -f dist/index.js && wc -c < dist/index.js` |
| **Estimated runtime** | ~5 seconds |

---

## Sampling Rate

- **After every task commit:** Run `npm run build`
- **After every plan wave:** Run `npm run build && test -f dist/index.js && wc -c < dist/index.js`
- **Before `/gsd:verify-work`:** Full suite must be green + manual Ship Studio load
- **Max feedback latency:** 5 seconds

---

## Per-Task Verification Map

| Task ID | Plan | Wave | Requirement | Test Type | Automated Command | File Exists | Status |
|---------|------|------|-------------|-----------|-------------------|-------------|--------|
| 01-01-01 | 01 | 1 | INFRA-01 | smoke | `npm run build && test -f dist/index.js` | ❌ W0 | ⬜ pending |
| 01-01-02 | 01 | 1 | INFRA-02 | manual-only | Load plugin in Ship Studio, verify no errors | N/A | ⬜ pending |
| 01-01-03 | 01 | 1 | INFRA-03 | manual-only | Inspect DOM for `webflow-*` classes | N/A | ⬜ pending |
| 01-01-04 | 01 | 1 | UI-01 | manual-only | Load plugin, verify 5 states render | N/A | ⬜ pending |

*Status: ⬜ pending · ✅ green · ❌ red · ⚠️ flaky*

---

## Wave 0 Requirements

- [ ] `package.json` — build script needed before any build verification
- [ ] `vite.config.ts` — needed for build to work
- [ ] `tsconfig.json` — needed for TypeScript compilation

---

## Manual-Only Verifications

| Behavior | Requirement | Why Manual | Test Instructions |
|----------|-------------|------------|-------------------|
| Context API access (shell.exec, openTerminal, showToast, openUrl) | INFRA-02 | Requires Ship Studio host runtime with window globals and React context | Load plugin in Ship Studio, open DevTools console, verify no errors on context access |
| CSS injection with webflow-* prefix, cleanup on unmount | INFRA-03 | DOM manipulation in host app — needs actual browser environment | Mount plugin, inspect `<style>` element in DOM, verify webflow-* classes; unmount, verify style removed |
| Toolbar shows 5 contextual states (loading, not-installed, not-authenticated, not-linked, connected) | UI-01 | Visual states require human verification in Ship Studio UI | Load plugin, trigger each state, verify distinct visual appearance for each |

---

## Validation Sign-Off

- [ ] All tasks have `<automated>` verify or Wave 0 dependencies
- [ ] Sampling continuity: no 3 consecutive tasks without automated verify
- [ ] Wave 0 covers all MISSING references
- [ ] No watch-mode flags
- [ ] Feedback latency < 5s
- [ ] `nyquist_compliant: true` set in frontmatter

**Approval:** pending

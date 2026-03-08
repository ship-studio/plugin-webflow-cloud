# Project Research Summary

**Project:** Webflow Cloud Plugin for Ship Studio
**Domain:** Deployment integration plugin (Ship Studio toolbar plugin)
**Researched:** 2026-03-08
**Confidence:** MEDIUM-HIGH

## Executive Summary

This project is a Ship Studio toolbar plugin that integrates Webflow Cloud deployments, following the exact architectural pattern established by the existing Vercel plugin. The plugin is a single-file React component (~1400 lines expected) that wraps the `@webflow/webflow-cli` via the host's `shell.exec()` API, managing a linear state machine through CLI detection, authentication, project linking, and deployment. The stack is fully determined by the host environment: React 19 (host-provided), TypeScript 5.x, Vite 6.x, zero runtime dependencies. There is no meaningful technology choice to make -- the constraint is the plugin contract, and the reference implementation (plugin-vercel) is the blueprint.

The critical difference from the Vercel plugin is that Webflow Cloud has a fundamentally more complex setup flow and a fundamentally simpler post-deploy experience. Setup is harder because Webflow Cloud requires GitHub repo connection, framework-specific configuration (mount path, basePath, adapters), and npm-only validation -- all prerequisites that must be checked before a deploy can succeed. Post-deploy is simpler because there is no deployment status API, no webhooks, and no way to poll for build progress. The plugin must accept "fire and forget" deployment with a dashboard link, not real-time status feedback.

The primary risks are: (1) the auth model is project-scoped via `.env` tokens, not global like Vercel -- copying the Vercel auth detection pattern verbatim will fail; (2) mount path / basePath desynchronization is the number one cause of "deploys but doesn't work" failures and must be validated during setup, not after; (3) interactive CLI prompts will hang `shell.exec()` calls unless the correct non-interactive flags are passed for every command. All three risks are well-understood and preventable if addressed in the correct phase.

## Key Findings

### Recommended Stack

The stack is entirely dictated by the Ship Studio plugin system and the sibling plugin-vercel reference. There are no meaningful alternatives to evaluate.

**Core technologies:**
- **React 19** (peerDependency, host-provided): UI framework -- must NOT be bundled, accessed via `window.__SHIPSTUDIO_REACT__`
- **TypeScript 5.x** (5.9.3 stable): Type safety -- do not use 6.0 RC (released 2 days ago)
- **Vite 6.x**: Build toolchain -- produces single ESM `dist/index.js` with React externalized via data-URL pattern
- **@webflow/webflow-cli** (npm global): All Webflow operations -- auth, cloud init, cloud deploy. No REST API alternative for deployments
- **Zero runtime dependencies**: Matches plugin-vercel. All functionality via shell.exec() to CLI

**Critical constraint:** Plugins run in a Tauri webview with no direct network access. All HTTP requests must go through `shell.exec('curl', ...)`. The `webflow-api` SDK cannot be used directly.

### Expected Features

**Must have (table stakes):**
- CLI installation detection + guided npm install
- Interactive terminal authentication (OAuth via `openTerminal`)
- Auth status display on toolbar button
- Site selection (via Webflow API or CLI output)
- One-click deploy trigger (`webflow cloud deploy`)
- Toolbar button with contextual state machine (loading, not-installed, not-authenticated, not-linked, connected)
- Dashboard link (compensates for no status API)
- Git remote detection (GitHub required)
- Framework detection and validation (Next.js 15+ or Astro only)
- Error display in modal with actionable messages

**Should have (differentiators):**
- Mount path auto-configuration -- THE key differentiator vs manual CLI usage; prevents the #1 deployment failure
- Framework validation with version-specific errors ("You have Next.js 14.2.1, need 15+")
- `webflow.json` auto-generation/validation
- npm-only validation (detect yarn.lock/pnpm-lock.yaml, warn before deploy fails)
- Site-scoped mount path URL display (e.g., `mysite.webflow.io/app`)

**Defer indefinitely:**
- Deployment status polling (no API exists)
- Log streaming (no API exists)
- Environment variable management (dashboard concern)
- Multi-environment support (production only in Webflow Cloud v1)
- Preview URL per branch (not supported upstream)
- DevLink component sync (separate concern)

### Architecture Approach

Single-file plugin (`src/index.tsx`) with CSS injection, host context via window global, conditional-rendering state machine, CLI output parsing, and interactive terminal for OAuth. The module exports `name` and `slots` for host discovery. All UI (toolbar button, setup modal, connected dropdown) lives in one file with inline CSS as a template literal string.

**Major components:**
1. **State Machine** (React hooks) -- tracks connection lifecycle across ~5 states, drives all conditional rendering
2. **CLI Wrapper** (async functions) -- translates plugin actions into Webflow CLI commands with correct flags for non-interactive execution
3. **Setup Modal** -- multi-step wizard: framework detection, site selection, mount path configuration, cloud init
4. **Toolbar Button + Connected Dropdown** -- entry point with contextual state; post-connection actions (deploy, dashboard, disconnect)
5. **Framework Detector + Mount Path Configurator** -- reads/writes framework config files to ensure basePath matches Webflow Cloud mount path

### Critical Pitfalls

1. **Auth model mismatch** -- Webflow CLI uses project-scoped `.env` tokens, not global auth like Vercel. Auth detection must read `.env` for `WEBFLOW_SITE_API_TOKEN`, not check a global config file. Address in Phase 2.
2. **Mount path / basePath desynchronization** -- Framework config `basePath` must exactly match Webflow Cloud mount path or all assets 404. Auto-validate and auto-configure during setup. Address in Phase 3.
3. **No deployment status API** -- Do not attempt to poll for deploy status. Show "Deploy triggered" with dashboard link. Resist scope creep here. Address in Phase 4.
4. **Interactive prompts blocking shell.exec()** -- Always pass `--env`, `--mount`, and framework flags for non-interactive execution. Use `openTerminal()` only for OAuth login. Map out interactive vs non-interactive commands in Phase 2.
5. **GitHub multi-step setup abandonment** -- GitHub App installation happens outside Ship Studio. Detect each prerequisite independently, show specific errors, and allow resuming from where user left off. Address in Phase 3.
6. **.env security** -- `webflow auth login` creates `.env` with tokens. Plugin must verify `.env` is in `.gitignore` to prevent token leaks. Address in Phase 2.

## Implications for Roadmap

Based on research, the plugin should be built in 5 phases following the dependency chain established by the state machine and the Vercel plugin's proven build order.

### Phase 1: Plugin Skeleton + Build System
**Rationale:** Everything depends on a loadable plugin. The build system (Vite config, React externalization, single-file output) is non-trivial and must work before any features can be tested in Ship Studio.
**Delivers:** Plugin that loads in Ship Studio, shows a toolbar button, injects/cleans up CSS.
**Addresses:** plugin.json manifest, vite.config.ts (copy from plugin-vercel), plugin entry exports, toolbar component skeleton, CSS injection lifecycle.
**Avoids:** Anti-pattern of multiple files or bundled React.

### Phase 2: CLI Detection + Authentication
**Rationale:** CLI and auth are gates for the entire flow. The auth model difference from Vercel (project-scoped `.env` vs global) is the highest-risk integration point and must be proven early.
**Delivers:** Working CLI detection, guided install, OAuth login via terminal, auth status display, logout/switch account.
**Addresses:** `webflow --version` check, `webflow auth login` via openTerminal, `.env` token detection, auth status caching, .env gitignore safety check.
**Avoids:** Pitfall 1 (auth model mismatch), Pitfall 5 (interactive prompts -- auth login must use openTerminal, not shell.exec).

### Phase 3: Framework Detection + Project Setup
**Rationale:** This is the most complex phase and the one most different from the Vercel plugin. Framework validation, site selection, mount path configuration, and cloud init all happen here. Getting this right prevents the #1 failure mode (mount path desync).
**Delivers:** Setup modal with multi-step wizard, framework detection/validation, site selection, mount path auto-configuration, webflow.json generation, GitHub prerequisite checks, connection state persistence.
**Addresses:** Mount path auto-configuration (THE differentiator), framework validation with version checks, `webflow cloud init` execution, npm-only validation.
**Avoids:** Pitfall 2 (mount path desync), Pitfall 4 (GitHub setup abandonment), Pitfall 6 (framework detection errors).

### Phase 4: Deploy Flow + Connected State
**Rationale:** Deploy is the core value prop but requires all prior phases. Post-deploy UX must be designed around the "no status API" constraint from the start.
**Delivers:** One-click deploy via `webflow cloud deploy`, deploying state on toolbar, success toast with dashboard link, connected dropdown (deploy, dashboard link, disconnect, switch account).
**Addresses:** Non-interactive deploy with `--env` and `--mount` flags, deploy timeout handling (300+ seconds), post-deploy UX without status polling.
**Avoids:** Pitfall 3 (no deployment status API -- dashboard link only), Pitfall 5 (interactive prompts -- must pass correct flags).

### Phase 5: Polish + Edge Cases
**Rationale:** After the core flow works end-to-end, address resilience and UX quality.
**Delivers:** Account mismatch detection, connection state persistence across reloads, partial setup resumption, actionable error messages for all CLI failure modes, site-scoped URL display.
**Addresses:** Error handling polish, npm-only validation warning, GitHub repo connection guidance, edge runtime compatibility warnings.
**Avoids:** Scope creep into features Webflow Cloud does not support.

### Phase Ordering Rationale

- Phases 1-2-3-4 follow a strict dependency chain: the state machine is linear (installed -> authenticated -> linked -> deployable), so build order must match
- Phase 2 must come early because auth model uncertainty could change the design of every subsequent phase
- Phase 3 is the largest and riskiest phase because it contains the most Webflow-specific logic with the least precedent in the Vercel plugin
- Phase 3 before Phase 4 because deploying without proper framework/mount-path config produces broken deployments
- Phase 5 is polish that can ship incrementally

### Research Flags

Phases likely needing deeper research during planning:
- **Phase 2:** Auth model needs validation -- the `.env` token approach should be tested against actual CLI behavior before finalizing the auth detection logic. Verify whether `webflow auth status` exists and its output format.
- **Phase 3:** Site selection mechanism (API vs CLI output parsing) needs prototyping. Mount path auto-configuration for both Next.js and Astro configs needs exact file format research. `webflow cloud init` flag behavior (`-f`, `-m`, `-s`) needs testing for non-interactive execution completeness.

Phases with standard patterns (skip research-phase):
- **Phase 1:** Direct copy from plugin-vercel/plugin-starter. Well-documented, zero ambiguity.
- **Phase 4:** Deploy command is straightforward (`webflow cloud deploy` with flags). Post-deploy UX is simple (toast + link). Pattern is proven.
- **Phase 5:** Standard error handling and UX polish. No novel research needed.

## Confidence Assessment

| Area | Confidence | Notes |
|------|------------|-------|
| Stack | HIGH | Mandated by plugin system. Directly observed in plugin-vercel and plugin-starter. No decisions to make. |
| Features | HIGH | Feature landscape well-understood from Vercel plugin reference and Webflow Cloud docs. Clear table-stakes vs differentiators. |
| Architecture | HIGH | Architecture is a direct port of the proven plugin-vercel pattern (~1680 lines). No novel architecture needed. |
| Pitfalls | MEDIUM-HIGH | Auth model and CLI flag behavior documented but not yet tested against real CLI. Webflow Cloud is new and evolving. |

**Overall confidence:** MEDIUM-HIGH

### Gaps to Address

- **Auth model validation:** Does `webflow auth login` store credentials globally or per-project in `.env`? This is the #1 research gap. Must validate hands-on before building Phase 2.
- **`webflow auth status` command:** Does this command exist? What is its exact output format? Needed for auth detection.
- **Site listing approach:** Can sites be listed via CLI output parsing, or must we use curl to the Webflow Data API? Need to test both paths during Phase 3 planning.
- **`--no-input` flag coverage:** Which commands support `--no-input`? Changelog says "all CLI commands" but this needs verification for `cloud init` and `cloud deploy` specifically.
- **Network access via shell.exec:** Whether `shell.exec('curl', ...)` works reliably for Webflow API calls in the Tauri webview sandbox needs early validation (Phase 2).
- **Mount path source of truth:** How to programmatically determine what mount path a Webflow site expects (from CLI output, API, or webflow.json) needs validation during Phase 3.

## Sources

### Primary (HIGH confidence)
- plugin-vercel source code (`plugin-vercel/src/index.tsx`, ~1680 lines) -- complete reference implementation
- plugin-starter CLAUDE.md -- plugin architecture guide and contract
- plugin-vercel `vite.config.ts`, `plugin.json`, `package.json` -- build and manifest patterns

### Secondary (MEDIUM confidence)
- [Webflow CLI Command Reference](https://developers.webflow.com/cli/command-reference) -- CLI commands and flags
- [Webflow Cloud Getting Started](https://developers.webflow.com/webflow-cloud/getting-started) -- setup flow, prerequisites
- [Webflow Cloud Configuration](https://developers.webflow.com/webflow-cloud/environment/configuration) -- webflow.json, mount paths
- [Webflow Cloud Deployments](https://developers.webflow.com/webflow-cloud/deployments) -- deploy process, no status API confirmed
- [Webflow Cloud Bring Your Own App](https://developers.webflow.com/webflow-cloud/bring-your-own-app) -- framework requirements
- [Webflow CLI Authentication](https://developers.webflow.com/cli/authentication) -- auth model details
- [@webflow/webflow-cli on npm](https://www.npmjs.com/package/@webflow/webflow-cli) -- package info
- [webflow-api on npm](https://www.npmjs.com/package/webflow-api) -- v3.2.2, sites.list()

### Tertiary (LOW confidence)
- Webflow CLI `--no-input` flag (added v1.8.50, Dec 2025) -- mentioned in changelog but not fully tested
- `webflow cloud init` non-interactive flag completeness -- documented but untested combinations

---
*Research completed: 2026-03-08*
*Ready for roadmap: yes*

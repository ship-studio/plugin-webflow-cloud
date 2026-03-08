# Webflow Cloud Plugin for Ship Studio

## What This Is

A Ship Studio toolbar plugin that enables developers to deploy full-stack web applications (Next.js/Astro) to Webflow Cloud directly from Ship Studio. It mirrors the UX of the existing Vercel plugin — CLI wrapper with interactive terminal auth, project linking, framework detection, and one-click deploy — adapted for Webflow Cloud's GitHub-based deployment model and mount path architecture.

## Core Value

Developers can connect their Ship Studio project to Webflow Cloud and deploy with one click, without leaving the IDE.

## Requirements

### Validated

(None yet — ship to validate)

### Active

- [ ] CLI installation detection and guided install (`@webflow/webflow-cli`)
- [ ] Interactive authentication via `webflow auth login` in Ship Studio terminal
- [ ] Account status display (logged in user)
- [ ] Framework detection (Next.js 15+ or Astro) with validation
- [ ] Webflow site selection via API (list user's sites, pick one to connect)
- [ ] Mount path configuration during setup (auto-configure basePath/assetPrefix in framework config)
- [ ] GitHub repo connection setup via `webflow cloud init`
- [ ] One-click deploy via `webflow cloud deploy` CLI command
- [ ] Link to Webflow dashboard for deployment status monitoring
- [ ] Account switching and disconnect functionality
- [ ] Project connection state management (not-linked, connected, account-mismatch)
- [ ] Toolbar button with contextual state display
- [ ] Modal dialog for initial project setup (similar to Vercel plugin's connect flow)

### Out of Scope

- Real-time deployment status polling — Webflow Cloud has no deployment status API or webhooks
- Deployment log streaming — no API available
- DevLink component sync — separate concern, not a deploy workflow
- Environment variable management — handled in Webflow dashboard
- Multi-environment management (staging/production) — keep v1 simple, deploy to production only
- Rollback functionality — users can revert via git and redeploy

## Context

- **Sibling plugin:** The Vercel plugin (`plugin-vercel/`) is the UX reference. Same plugin architecture, same toolbar slot, same Ship Studio context API.
- **Starter template:** Based on `ship-studio/plugin-starter` — Vite + React 19 + TypeScript, single `dist/index.js` output, host-provided React via window globals.
- **Webflow Cloud runtime:** Runs on Cloudflare Workers (edge runtime). Supports Next.js 15+ via `@opennextjs/cloudflare` adapter and Astro via native Cloudflare adapter.
- **Webflow CLI:** `@webflow/webflow-cli` — provides `webflow auth login`, `webflow cloud init`, `webflow cloud deploy`.
- **Deploy model:** Unlike Vercel (which has a rich REST API), Webflow Cloud deploys are triggered by GitHub push or CLI command only. No public API for deployment management.
- **Mount paths:** Webflow Cloud apps are served under a path on the Webflow domain (e.g., `mysite.webflow.io/app`). The framework config must match (`basePath`, `assetPrefix`).
- **Configuration files:** `webflow.json` identifies framework; framework-specific configs need `basePath` matching mount path.

## Constraints

- **Tech stack**: React 19 + TypeScript + Vite (required by Ship Studio plugin system)
- **Single file output**: Must compile to single `dist/index.js` (host loads via dynamic import)
- **No bundled React**: Must use host's React via `window.__SHIPSTUDIO_REACT__` globals
- **Toolbar slot only**: Only available UI slot in Ship Studio plugin system currently
- **No deployment API**: Webflow Cloud has no REST API for deployments — must use CLI
- **GitHub required**: Webflow Cloud only supports GitHub repos as source
- **npm only**: Webflow Cloud doesn't support yarn/pnpm
- **Frameworks**: Only Next.js 15+ and Astro are supported by Webflow Cloud

## Key Decisions

| Decision | Rationale | Outcome |
|----------|-----------|---------|
| CLI wrapper approach (not API) | Webflow Cloud has no public deployment API | — Pending |
| Interactive terminal for auth | Matches Vercel plugin UX, `webflow auth login` uses OAuth flow | — Pending |
| Skip deployment status polling | No API/webhooks available; link to dashboard instead | — Pending |
| Framework detection + config | Mount path coordination is critical and error-prone | — Pending |
| Use Webflow API for site listing | Better UX than manual entry; API available for site listing | — Pending |
| Start from plugin-starter template | Consistent with plugin ecosystem, proven build config | — Pending |

---
*Last updated: 2026-03-08 after initialization*

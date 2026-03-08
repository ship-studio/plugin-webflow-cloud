# Feature Landscape

**Domain:** Deployment integration plugin (Ship Studio toolbar plugin for Webflow Cloud)
**Researched:** 2026-03-08
**Reference:** Vercel plugin at `plugin-vercel/src/index.tsx`

## Table Stakes

Features users expect based on the Vercel plugin baseline. Missing = plugin feels broken or incomplete.

| Feature | Why Expected | Complexity | Notes |
|---------|--------------|------------|-------|
| CLI installation detection | Vercel plugin does this; user can't proceed without CLI | Low | Check `webflow --version`, prompt install via `npm install -g @webflow/webflow-cli` |
| Guided CLI install | Vercel plugin auto-installs via brew/npm; users expect zero-friction setup | Low | npm only (no brew package for webflow-cli). Single install path simplifies this vs Vercel. |
| Interactive terminal authentication | Vercel plugin opens `vercel login` in terminal modal; auth is the first gate | Med | `webflow auth login` via `ctx.actions.openTerminal()`. OAuth flow in browser, same UX pattern. |
| Auth status display | Vercel shows "Connect Vercel" / connected state on toolbar button | Low | Check `webflow whoami` or equivalent to determine logged-in user |
| Project connection modal | Vercel has full modal with team selector, new/existing toggle | Med | Webflow equivalent: site selector. List user's Webflow sites, pick one to deploy to. |
| Site selection via API | Vercel fetches teams and projects via CLI; Webflow needs site listing | Med | Use Webflow Data API to list sites, or parse `webflow cloud` CLI output. API preferred for UX. |
| One-click deploy trigger | Core value prop. Vercel does `vercel --prod --yes` | Med | `webflow cloud deploy` CLI command. Must handle timeouts gracefully. |
| Toolbar button with contextual state | Vercel shows different button states: disabled, install, connect, linked, deploying, error | Med | State machine: loading -> not-installed -> not-authenticated -> not-linked -> connected. Fewer states than Vercel (no deployment status polling). |
| Connection state management | Vercel tracks not-linked/connected/account-mismatch via `.vercel/project.json` | Med | Track via `webflow.json` presence + stored connection metadata. States: not-linked, connected, account-mismatch. |
| Dashboard link | Vercel provides "View Dashboard" in dropdown; users need to check deploy status | Low | Link to Webflow dashboard since no deployment status API exists. Critical because we cannot show status inline. |
| Account switching | Vercel supports logout + re-login flow | Low | `webflow auth logout` then re-trigger login terminal |
| Disconnect project | Vercel removes `.vercel/` directory to unlink | Low | Remove connection metadata, reset state to not-linked |
| Error display in modal | Vercel shows errors inline in the connect modal | Low | Same pattern: catch CLI errors, display in modal with red styling |
| CSS injection/cleanup | Vercel injects scoped CSS on mount, removes on unmount | Low | Standard plugin lifecycle pattern. Use `data-webflow-plugin` attribute for style tag. |
| Git remote detection | Vercel disables button until git remote exists | Low | Webflow Cloud requires GitHub. Poll for git remote, block setup until one exists. |
| Framework detection | Users need to know if their project is compatible | Med | Check for Next.js 15+ or Astro. Webflow Cloud only supports these two. Reject incompatible frameworks with clear message. |

## Differentiators

Features specific to Webflow Cloud that the Vercel plugin does NOT have, or adaptations that add value.

| Feature | Value Proposition | Complexity | Notes |
|---------|-------------------|------------|-------|
| Mount path auto-configuration | Webflow Cloud serves apps under a path (e.g., `/app`). Framework config must match (`basePath`, `assetPrefix`). Auto-setting this prevents the #1 deployment failure. | High | Must detect framework (Next.js vs Astro), find config file, validate/write `basePath` and `assetPrefix`. This is THE differentiator vs manual CLI usage. |
| Framework validation with actionable errors | Webflow Cloud only supports Next.js 15+ and Astro. Catching incompatible frameworks early saves users from cryptic build failures. | Med | Parse `package.json` for framework + version. Show specific error: "Webflow Cloud requires Next.js 15 or later. You have 14.2.1." |
| `webflow.json` generation/validation | Webflow Cloud requires `webflow.json` with framework identifier. Plugin can auto-generate this. | Med | Detect framework, write `{"framework": "nextjs"}` or `{"framework": "astro"}`. Validate if exists. |
| GitHub repo connection setup | Webflow Cloud ties deployments to a GitHub repo. `webflow cloud init` handles this. Plugin can guide through it. | Med | Run `webflow cloud init` in terminal or via shell.exec. Verify GitHub repo is connected. |
| npm-only validation | Webflow Cloud only supports npm. Detect yarn.lock/pnpm-lock.yaml and warn before deploy fails. | Low | Check for lock files, show warning: "Webflow Cloud requires npm. Found yarn.lock — please convert to npm." |
| Site-scoped mount path display | Show the user what URL their app will be available at (e.g., `mysite.webflow.io/app`) in the connected state dropdown. | Low | Combine site domain + mount path from connection metadata. Vercel shows production URL; this is the Webflow equivalent. |

## Anti-Features

Features to explicitly NOT build. These are tempting but wrong for v1 or structurally unsupported.

| Anti-Feature | Why Avoid | What to Do Instead |
|--------------|-----------|-------------------|
| Real-time deployment status polling | Webflow Cloud has NO deployment status API or webhooks. Polling the CLI is unreliable and slow. | Link to Webflow dashboard. Show "Deploy triggered" confirmation, then "View in Dashboard" button. |
| Deployment log streaming | No API available. Would require screen-scraping or CLI output parsing during deploy. | Show deploy CLI output in terminal if possible, otherwise link to dashboard for logs. |
| Build status dot on toolbar icon | Vercel polls its API every 5-15s for build status. Webflow has no equivalent API. Faking it would be misleading. | Show a simple "deployed" checkmark after CLI reports success, or nothing. Don't imply real-time awareness. |
| Optimistic build state on git push | Vercel watches `origin/branch` SHA changes to show "Building..." optimistically. Webflow deploys aren't triggered by git push (they use CLI). | Only show deploying state when the plugin itself triggers `webflow cloud deploy`. |
| Environment variable management | Handled in Webflow dashboard. Building a partial env var UI would be confusing — users would wonder why some vars are missing. | Link to Webflow dashboard env settings page. |
| Multi-environment (staging/production) | Webflow Cloud v1 is production-only. Adding staging logic adds complexity for a feature that doesn't exist upstream. | Deploy to production only. If Webflow adds environments later, can extend. |
| Rollback functionality | No rollback API. Users can revert via git and redeploy. Building a rollback UI implies capability that doesn't exist. | Document "revert via git + redeploy" in tooltips or help text. |
| DevLink component sync | Separate concern from deployment. Mixing deploy + design sync in one plugin creates confused UX. | Keep as separate plugin if needed. |
| Team/org selection | Vercel has teams. Webflow Cloud sites belong to workspaces, but the CLI handles this via auth context. Adding workspace switching adds complexity with little value. | Use whatever workspace the authenticated user has access to. Sites are filtered by auth context automatically. |
| Create new/existing project toggle | Vercel lets you create a new project OR link an existing one. Webflow Cloud deploys TO a site — the site must already exist in Webflow. There's no "create new site" concept in the deploy flow. | Always show site selector. User creates sites in Webflow dashboard. |
| Preview URL generation for branches | Vercel auto-generates preview URLs per branch. Webflow Cloud doesn't support preview deployments. | Don't show branch-based preview URLs. Only show the production mount path URL. |

## Feature Dependencies

```
CLI Installation Detection
  -> Guided CLI Install (if not installed)
  -> Auth Status Check (if installed)
     -> Interactive Terminal Auth (if not authenticated)
     -> Site Selection + Connection (if authenticated but not linked)
        -> Framework Detection (validate before connecting)
        -> Mount Path Configuration (during connection setup)
        -> webflow.json Generation (during connection setup)
        -> GitHub Repo Connection (during connection setup)
        -> One-Click Deploy (if fully connected)
           -> Dashboard Link (always available when connected)

Account Switching -> Auth Status Check (re-check after switch)
Disconnect Project -> Reset to not-linked state
Git Remote Detection -> blocks entire flow until remote exists
npm-only Validation -> blocks deploy if wrong package manager detected
Framework Validation -> blocks connection if incompatible framework
```

## MVP Recommendation

**Prioritize (Phase 1 — Core deploy flow):**
1. CLI installation detection + guided install (gate for everything)
2. Interactive terminal authentication (gate for everything after install)
3. Framework detection + validation (gate for connection; prevents wasted setup)
4. Site selection via API (core connection UX)
5. Mount path auto-configuration (THE differentiator, prevents #1 failure mode)
6. `webflow.json` generation (required for deploy)
7. One-click deploy via CLI (core value)
8. Toolbar button with contextual states (UX baseline)
9. Dashboard link (compensates for no status API)

**Prioritize (Phase 2 — Polish):**
1. Connection state persistence + detection on reload
2. Account mismatch detection + switching
3. Disconnect functionality
4. npm-only validation warning
5. GitHub repo connection setup guidance
6. Error handling polish (actionable error messages)
7. Site-scoped mount path URL display in dropdown

**Defer indefinitely:**
- Deployment status polling (no API)
- Log streaming (no API)
- Environment variable management (dashboard concern)
- Multi-environment support (doesn't exist upstream)

## Vercel Plugin Feature Map (Reference)

Features the Vercel plugin implements, mapped to Webflow Cloud equivalents:

| Vercel Feature | Webflow Equivalent | Feasibility | Notes |
|----------------|-------------------|-------------|-------|
| CLI install (brew/npm) | CLI install (npm only) | Direct port | Simpler — single install path |
| `vercel login` terminal | `webflow auth login` terminal | Direct port | Same UX pattern |
| `vercel whoami` auth check | `webflow whoami` or equivalent | Direct port | Need to verify exact CLI command |
| Team/scope selector | N/A — workspace from auth context | Skip | Sites filtered by auth automatically |
| New project creation | N/A — sites exist in Webflow | Skip | Show site selector instead |
| Existing project linking | Site selection from API list | Adaptation | Core UX differs: sites not projects |
| `vercel link --project` | `webflow cloud init` | Adaptation | Different CLI semantics |
| `vercel --prod --yes` deploy | `webflow cloud deploy` | Direct port | Similar CLI-triggered deploy |
| Deploy status polling (API) | N/A — no status API | Skip | Link to dashboard instead |
| Optimistic build on git push | N/A — not push-triggered | Skip | Only show status for CLI-triggered deploys |
| Production URL display | Mount path URL display | Adaptation | e.g., `mysite.webflow.io/app` |
| Preview URL per branch | N/A — no preview deploys | Skip | Production only |
| Deploy error link to logs | Dashboard link | Adaptation | Same intent, different destination |
| `.vercel/project.json` state | Connection metadata storage | Adaptation | Store in local config or `webflow.json` |
| Account mismatch detection | Account mismatch detection | Direct port | Same pattern, different config files |
| Disconnect (rm `.vercel/`) | Disconnect (clear metadata) | Direct port | Same pattern |
| Switch account (logout+login) | Switch account (logout+login) | Direct port | Same pattern |

## Sources

- Vercel plugin source code: `/Users/juliangalluzzo/Desktop/Projects/shipstudio-plugins/plugin-vercel/src/index.tsx` (1682 lines, full implementation review)
- Project context: `.planning/PROJECT.md` (project requirements, constraints, out-of-scope decisions)
- Webflow Cloud constraints from PROJECT.md: no deployment API, no webhooks, GitHub-only, npm-only, Next.js 15+/Astro only

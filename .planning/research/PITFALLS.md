# Pitfalls Research

**Domain:** Ship Studio plugin wrapping Webflow Cloud CLI for deployment
**Researched:** 2026-03-08
**Confidence:** MEDIUM-HIGH (official docs verified, but Webflow Cloud is new and evolving rapidly)

## Critical Pitfalls

### Pitfall 1: Auth Model Mismatch — Webflow CLI Uses Project-Scoped .env, Not Global Auth

**What goes wrong:**
The Vercel plugin checks a global auth file (`~/.vercel/auth.json`) and uses `vercel whoami` to detect login status. The Webflow CLI works fundamentally differently: `webflow auth login` stores credentials in a **project-local `.env` file** (`WEBFLOW_SITE_ID` and `WEBFLOW_SITE_API_TOKEN`). There is no `webflow whoami` equivalent. Blindly copying the Vercel plugin's auth detection pattern will produce a non-functional auth flow.

**Why it happens:**
The Vercel plugin is the reference implementation, and it is natural to assume the auth model is similar. Webflow CLI's auth model is per-project, not per-user-session.

**How to avoid:**
- Auth detection must check for the presence and validity of `WEBFLOW_SITE_API_TOKEN` in the project's `.env` file
- "Logged in" state is per-project, not global. A user can be "authenticated" in one project directory but not another
- Consider running a lightweight Webflow API call (e.g., list sites) with the stored token to verify it has not expired
- The `webflow auth login` command opens a browser OAuth flow and writes to `.env` — this maps well to the `openTerminal` pattern from the Vercel plugin

**Warning signs:**
- Auth status check returns "not authenticated" even after successful login
- Plugin shows "Connect" button despite `.env` containing valid tokens
- Auth state does not persist when user reopens the project

**Phase to address:**
Phase 1 (Auth & CLI Detection) — this is foundational; everything depends on correctly detecting auth state

---

### Pitfall 2: Mount Path / basePath Desynchronization

**What goes wrong:**
Webflow Cloud serves apps at a subpath (e.g., `mysite.webflow.io/app`). The framework config (`basePath` in Next.js, `base` in Astro) and asset prefix must exactly match the mount path set in the Webflow Cloud environment. If they diverge, the app loads but all assets 404, routes break, and API endpoints fail silently. This is the single most common cause of "app deploys but doesn't work" on Webflow Cloud.

**Why it happens:**
- The mount path is set in Webflow Cloud (during `cloud init` or in the dashboard), but `basePath`/`assetPrefix` are in the framework config file
- These are two separate sources of truth with no automatic synchronization
- Developers hard-code paths instead of using the `BASE_URL` and `ASSETS_PREFIX` environment variables that Webflow Cloud provides at runtime
- During development (localhost), mount path is typically `/` but production uses `/app` — local testing masks the issue

**How to avoid:**
- During the "connect project" flow, detect the framework (Next.js vs Astro) and read the current `basePath`/`base` from the config file
- Compare against the mount path the user selected and warn if they differ
- Offer to auto-configure the framework config to match the mount path
- Provide clear guidance: "Your app will be served at `yoursite.webflow.io/app` — your framework config must use `/app` as the basePath"

**Warning signs:**
- `next.config.ts` has no `basePath` or it does not match the Webflow Cloud mount path
- `astro.config.mjs` has no `base` property or it differs from mount path
- User reports "blank page" or "all styles missing" after deploy

**Phase to address:**
Phase 2 (Project Linking & Framework Detection) — must validate config during the connect flow, before first deploy

---

### Pitfall 3: No Deployment Status API — Cannot Mirror Vercel's Real-Time Feedback

**What goes wrong:**
The Vercel plugin polls `vercel ls` to show real-time deployment status (building, ready, error) with status dots, toast notifications on completion, and optimistic build detection via git SHA watching. Webflow Cloud has **no deployment status API, no webhooks, and no CLI command to check deployment status**. Attempting to replicate Vercel's deployment monitoring UX will result in either a broken feature or an overly complex workaround that is fragile.

**Why it happens:**
The Vercel plugin's deployment status polling is a major UX feature (lines 566-676 in the Vercel plugin). It is tempting to try to replicate it. But Webflow Cloud is fundamentally a "fire and forget" deployment model from the CLI's perspective.

**How to avoid:**
- Accept this limitation explicitly in the plugin design. Do NOT attempt to poll for deployment status
- After `webflow cloud deploy`, show a "Deployed! View in Webflow Dashboard" link with a toast notification
- Provide a direct link to the Webflow Cloud dashboard where the user can see build logs and deployment status
- The toolbar button's "connected" state should show the site URL and dashboard link, not deployment status
- This is already called out in PROJECT.md's "Out of Scope" — enforce this boundary strictly

**Warning signs:**
- Feature requests or scope creep to "show deployment status in the toolbar"
- Investigating undocumented Webflow APIs for status polling
- Building a git-SHA-watching workaround (fragile, race-prone)

**Phase to address:**
Phase 3 (Deploy Flow) — design the post-deploy UX around dashboard links, not status polling

---

### Pitfall 4: GitHub Requirement Creates Multi-Step Setup That Users Abandon

**What goes wrong:**
Webflow Cloud requires a GitHub repository connected via the Webflow GitHub App. Unlike Vercel (which can deploy from local files via CLI), Webflow Cloud's `cloud deploy` requires the project to be in a GitHub repo, the Webflow GitHub App installed on that repo, and the environment linked to a branch. If any of these prerequisites are missing, the deploy fails. Users who hit a wall at "install GitHub App" will abandon the setup flow.

**Why it happens:**
- The Vercel plugin's setup is: install CLI, login, link project, deploy. Two of these steps happen automatically
- Webflow Cloud's setup is: install CLI, login, ensure GitHub repo exists, ensure GitHub App is installed, link to Webflow site, set mount path, configure framework, deploy. Many of these require leaving Ship Studio
- The GitHub App installation happens on github.com, not in the CLI or in Ship Studio

**How to avoid:**
- Detect each prerequisite independently and show clear, specific error messages
- Check for git remote early (the Vercel plugin already does this — line 552-563)
- Check for GitHub specifically (not just any git remote — Webflow Cloud only supports GitHub)
- If GitHub App is not installed, provide a direct link to the GitHub App installation page
- Make the setup flow a step-by-step wizard that can resume from where the user left off
- Consider storing setup progress so users don't have to restart the entire flow

**Warning signs:**
- High drop-off rate during setup
- Users report "deploy failed" but the real issue is missing GitHub App access
- Plugin shows generic "deploy failed" instead of specific prerequisite errors

**Phase to address:**
Phase 2 (Project Linking) — the connect flow must gracefully handle all prerequisite states

---

### Pitfall 5: `webflow cloud deploy` Interactive Prompts Block Non-Interactive Execution

**What goes wrong:**
The `webflow cloud deploy` command has interactive prompts (mount path selection, environment selection) that will hang indefinitely when executed via `shell.exec()` (which has no TTY). The Vercel plugin avoids this by using `--yes` flags, but the Webflow CLI's non-interactive flags are different and not well-documented.

**Why it happens:**
- `shell.exec()` in Ship Studio runs commands without a TTY
- The Webflow CLI was designed for interactive terminal use first
- The `--env` and `--mount` flags together enable non-interactive mode for `cloud deploy`, but this is not obvious
- The `--skip-mount-path-check` flag exists but is easy to miss
- `webflow cloud init` has `-f`, `-m`, `-s` flags but may still prompt for other inputs

**How to avoid:**
- Always pass `--env` and `--mount` together for `cloud deploy` to avoid interactive prompts
- Use `--skip-mount-path-check` when the mount path is already configured
- For `cloud init`, pass `-f` (framework), `-m` (mount), and `-s` (site-id) to minimize prompts
- Use `openTerminal` (interactive terminal modal) for commands that cannot be made non-interactive (like `auth login`)
- Test every CLI command both with and without flags to identify hidden prompts

**Warning signs:**
- `shell.exec()` calls hang with no output and eventually timeout
- Deploy works in terminal but fails in plugin
- Inconsistent behavior between first deploy and subsequent deploys

**Phase to address:**
Phase 1 (CLI Detection) and Phase 3 (Deploy Flow) — must map out which commands need `openTerminal` vs `shell.exec()` early

---

### Pitfall 6: Framework Detection False Positives and webflow.json Misalignment

**What goes wrong:**
The plugin must detect whether the project uses Next.js 15+ or Astro, and ensure `webflow.json` declares the correct framework. If the detection is wrong (e.g., detecting Next.js 14, which is unsupported), the deploy will fail at build time on Cloudflare Workers. If `webflow.json` is missing or declares the wrong framework, the build pipeline produces garbage.

**Why it happens:**
- Webflow Cloud only supports Next.js **15+** (not 14 or earlier) and Astro
- The `@opennextjs/cloudflare` adapter is required for Next.js and must be at a specific version (`@1.6.5` documented)
- A project might have both Next.js and Astro configs if it was migrated
- `webflow.json` is a separate file that must be manually created for "bring your own app" projects

**How to avoid:**
- Read `package.json` to detect framework and version — check `next` version is `>=15.0.0`
- Verify `webflow.json` exists and its `framework` field matches the detected framework
- If `webflow.json` is missing, offer to create it
- Check for the presence of required adapter packages (`@opennextjs/cloudflare` for Next.js, `@astrojs/cloudflare` for Astro)
- Show a clear error if Next.js version is < 15: "Webflow Cloud requires Next.js 15 or newer"

**Warning signs:**
- Deploy fails with cryptic build errors about missing adapters
- "Unsupported framework" errors in Webflow Cloud build logs
- User has Next.js 14 and wonders why deploy fails

**Phase to address:**
Phase 2 (Framework Detection) — validate everything before the user ever clicks "Deploy"

---

## Technical Debt Patterns

| Shortcut | Immediate Benefit | Long-term Cost | When Acceptable |
|----------|-------------------|----------------|-----------------|
| Hard-code CLI command strings | Fast to implement | Breaks when CLI changes flags or output format | MVP only — abstract CLI interaction behind a service layer |
| Parse CLI stdout with regex | Works for current output | Webflow CLI output format is not stable; any update breaks parsing | MVP only — but keep parsing isolated in one module |
| Skip mount path validation | Fewer setup steps | Users deploy broken apps, blame the plugin | Never — always validate mount path matches framework config |
| Store auth state in React state only | Simple, no persistence | Auth check runs on every mount, slow startup | MVP — but add localStorage caching in Phase 2 |
| Skip `.env` gitignore check | Fewer prompts during setup | Users commit `WEBFLOW_SITE_API_TOKEN` to GitHub | Never — always check and warn |

## Integration Gotchas

| Integration | Common Mistake | Correct Approach |
|-------------|----------------|------------------|
| Webflow CLI auth | Assuming global auth like Vercel | Check project-local `.env` for `WEBFLOW_SITE_API_TOKEN` |
| GitHub App | Assuming any git remote works | Verify remote is GitHub specifically; check App access |
| `webflow cloud deploy` | Running without `--env` and `--mount` flags | Always provide both flags for non-interactive execution |
| `webflow auth login` | Trying to run via `shell.exec()` | Use `openTerminal()` — it requires browser OAuth interaction |
| Framework config | Only checking `webflow.json` | Must also verify framework config (`basePath`, adapters, etc.) |
| Webflow Data API (site listing) | Using CLI output to list sites | Use the Webflow Data API with the stored token to list sites programmatically |
| `.env` file | Reading with `dotenv` or regex | Use `shell.exec('node', ['-e', 'require("dotenv").config()...'])` to parse reliably |

## Performance Traps

| Trap | Symptoms | Prevention | When It Breaks |
|------|----------|------------|----------------|
| Running `webflow cloud deploy` via `shell.exec()` with default timeout | Command times out; deploy appears to fail but actually succeeds | Set timeout to 300+ seconds; consider using `openTerminal` for long deploys | Any project that takes > 2 min to build |
| Checking auth on every render | Toolbar button flickers; multiple shell calls per second | Cache auth state; only re-check on explicit refresh or after login flow | Immediately — this is a UX issue from day one |
| Polling git remote for GitHub detection | Unnecessary shell calls when remote is already known | Check once on mount and after git operations; cache result | Not a scale issue, but a UX polish issue |

## Security Mistakes

| Mistake | Risk | Prevention |
|---------|------|------------|
| Not checking if `.env` is in `.gitignore` | `WEBFLOW_SITE_API_TOKEN` committed to public repo | On setup, verify `.gitignore` contains `.env`; warn loudly if not |
| Displaying token values in UI | Token visible in error messages or debug output | Never render token values; mask in any displayed output |
| Storing tokens in plugin state accessible via window globals | Other plugins or scripts could read the token | Only read tokens via `shell.exec` when needed; never store in React state |

## UX Pitfalls

| Pitfall | User Impact | Better Approach |
|---------|-------------|-----------------|
| Showing "Deploy" button when prerequisites are not met | User clicks deploy, waits, gets cryptic error | Show specific prerequisite steps (install CLI, login, connect GitHub, etc.) |
| Generic error messages from CLI failures | User cannot diagnose or fix the problem | Parse CLI stderr for known error patterns; show actionable messages |
| Requiring user to know their mount path | User does not know what a "mount path" is | Fetch environments from Webflow API; show dropdown of existing mount paths |
| No feedback after `cloud deploy` completes | User does not know if deploy succeeded | Show toast + link to Webflow Cloud dashboard immediately after CLI exits |
| Making the user re-enter info after a failed step | Setup is frustrating; users abandon | Persist partial setup state; resume from the failed step |
| Not explaining the GitHub App requirement upfront | User hits a wall mid-setup | Show a checklist of prerequisites before starting the connect flow |

## "Looks Done But Isn't" Checklist

- [ ] **Auth detection:** Does it handle expired tokens? `.env` might exist but token might be revoked
- [ ] **Framework detection:** Does it check Next.js version >= 15, not just "Next.js is present"?
- [ ] **Mount path validation:** Does it verify BOTH `webflow.json` AND framework config match?
- [ ] **GitHub remote check:** Does it verify the remote is GitHub specifically, not just any git remote?
- [ ] **CLI install check:** Does it verify `@webflow/webflow-cli` specifically (not just `webflow` command, which could be something else)?
- [ ] **Deploy timeout:** Is the `shell.exec` timeout long enough for real-world builds (3-5 minutes)?
- [ ] **`.env` safety:** Does the plugin verify `.env` is gitignored before/after `webflow auth login` creates it?
- [ ] **npm-only check:** Does it warn if the project uses `yarn.lock` or `pnpm-lock.yaml`? Webflow Cloud only supports npm
- [ ] **Disconnect flow:** Does disconnecting properly clean up connection state without deleting user's `.env` tokens?
- [ ] **Edge runtime compatibility:** Does framework detection warn about Node.js-only middleware in Next.js projects?

## Recovery Strategies

| Pitfall | Recovery Cost | Recovery Steps |
|---------|---------------|----------------|
| Mount path mismatch | LOW | Update framework config to match mount path; redeploy |
| Wrong framework in webflow.json | LOW | Update webflow.json; redeploy |
| Committed .env to git | HIGH | Revoke token in Webflow dashboard; re-authenticate; rewrite git history |
| GitHub App not installed | LOW | Direct user to GitHub App install page; retry deploy |
| Next.js 14 detected too late | MEDIUM | User must upgrade to Next.js 15 — may involve breaking changes |
| Auth token expired mid-session | LOW | Re-run `webflow auth login`; plugin should detect and prompt |

## Pitfall-to-Phase Mapping

| Pitfall | Prevention Phase | Verification |
|---------|------------------|--------------|
| Auth model mismatch | Phase 1 (Auth & CLI) | Auth detection correctly reads `.env` tokens; no false negatives after login |
| Mount path desync | Phase 2 (Project Linking) | Framework config basePath matches Webflow Cloud mount path before deploy |
| No deployment status API | Phase 3 (Deploy) | Post-deploy UX shows dashboard link, not status polling |
| GitHub multi-step setup | Phase 2 (Project Linking) | Each prerequisite has a specific error message and recovery action |
| Interactive prompt blocking | Phase 1 + Phase 3 | All `shell.exec()` calls complete without hanging; `openTerminal` used for auth |
| Framework detection errors | Phase 2 (Framework Detection) | Next.js version >= 15 verified; webflow.json matches; adapters present |

## Sources

- [Webflow Cloud Getting Started](https://developers.webflow.com/webflow-cloud/getting-started)
- [Webflow Cloud Configuration](https://developers.webflow.com/webflow-cloud/environment/configuration)
- [Webflow Cloud Bring Your Own App](https://developers.webflow.com/webflow-cloud/bring-your-own-app)
- [Webflow Cloud Deployments](https://developers.webflow.com/webflow-cloud/deployments)
- [Webflow Cloud Environments](https://developers.webflow.com/webflow-cloud/environments)
- [Webflow CLI Command Reference](https://developers.webflow.com/cli/command-reference)
- [Webflow CLI Authentication](https://developers.webflow.com/cli/authentication)
- [Webflow Cloud Framework Optimization](https://developers.webflow.com/webflow-cloud/environment/framework-customization)
- [@webflow/webflow-cli on npm](https://www.npmjs.com/package/@webflow/webflow-cli)
- Vercel plugin source code (`plugin-vercel/src/index.tsx`) — patterns and edge cases learned from sibling plugin

---
*Pitfalls research for: Ship Studio Webflow Cloud deployment plugin*
*Researched: 2026-03-08*

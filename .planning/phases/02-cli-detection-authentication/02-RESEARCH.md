# Phase 2: CLI Detection + Authentication - Research

**Researched:** 2026-03-08
**Domain:** Webflow CLI detection, installation, and authentication within a Ship Studio plugin
**Confidence:** MEDIUM (auth model has gaps that need runtime validation)

## Summary

This phase makes the Webflow toolbar button functional for CLI detection (installed or not) and authentication (logged in or not). The core interactions are: (1) check if `@webflow/webflow-cli` is installed via `shell.exec`, (2) install it via `npm install -g`, (3) check for incompatible lock files, (4) run `webflow auth login` in an interactive terminal, and (5) display auth status on the toolbar.

**Critical finding:** The Webflow CLI stores authentication in a **project-level `.env` file** (`WEBFLOW_SITE_ID` + `WEBFLOW_SITE_API_TOKEN`), not in global credentials like Vercel CLI. The `webflow whoami` command referenced in CONTEXT.md does **not appear to exist** in the Webflow CLI command reference. Auth status must be checked by verifying the `.env` file contents or by running a command that requires auth and checking for failure. The CONTEXT.md also references `focusTerminal()` for the login flow, but the established Vercel plugin pattern uses `openTerminal(command, args, { title })` which runs a command in an interactive terminal and returns a Promise on close -- the correct API for this use case.

**Primary recommendation:** Adapt the Vercel plugin's proven `openTerminal` + `whoami`-check pattern, substituting `.env` file presence/parsing for auth status detection since Webflow CLI lacks a `whoami` command.

<user_constraints>

## User Constraints (from CONTEXT.md)

### Locked Decisions
- Auto-install via `shell.exec` running `npm install -g @webflow/webflow-cli`
- During install, show spinner + status text in the modal ("Installing Webflow CLI..." then success/error)
- On failure: show the error message and paste a message the user can send to Claude Code to install it for them
- After successful install: auto-advance -- re-check CLI status and transition to `not-authenticated` state automatically
- Check for `yarn.lock` / `pnpm-lock.yaml` during the CLI install flow (not on every mount)
- Display package manager warning as a yellow warning banner inside the InstallModal
- Blocking: disable the Install button until the incompatible lock file is resolved
- Provide actionable guidance: explain which lock file was found and suggest removing it + running `npm install`
- Open Ship Studio terminal via `focusTerminal()`, run `webflow auth login` -- matches Vercel plugin UX
- Toolbar shows a waiting/pulsing state while OAuth flow is in progress in the browser
- If user closes terminal or cancels mid-auth: silent return to `not-authenticated` state, no error shown
- Account switching is two-step: "Log Out" in dropdown returns to `not-authenticated`, user then clicks toolbar to start login again
- Toolbar button tooltip shows email: "Webflow: user@example.com" (from `webflow whoami` output)
- Check auth on mount + after login/logout actions only -- no continuous polling
- Cache last-known auth state in `storage.write()` -- on mount show cached state immediately, verify with `webflow whoami` in background (fast startup, eventually consistent)

### Claude's Discretion
- Error fallback behavior when `webflow whoami` fails (CLI crash, network issue)
- Exact spinner/pulsing animation design for waiting states
- Error message copy and formatting

### Deferred Ideas (OUT OF SCOPE)
None -- discussion stayed within phase scope

</user_constraints>

<phase_requirements>

## Phase Requirements

| ID | Description | Research Support |
|----|-------------|-----------------|
| CLI-01 | Plugin detects whether `@webflow/webflow-cli` is installed via `webflow --version` | Vercel plugin pattern: `shell.exec('webflow', ['--version'])`, check `exit_code === 0` |
| CLI-02 | Plugin guides user through CLI installation via `npm install -g @webflow/webflow-cli` | Replace placeholder `InstallModal` with functional version: spinner, auto-install via `shell.exec`, error handling with Claude Code paste message |
| CLI-03 | Plugin detects incompatible package manager (yarn.lock/pnpm-lock.yaml) and warns user | Check during install flow using `shell.exec` to test file existence; yellow warning banner, blocking install button |
| AUTH-01 | User can authenticate with Webflow via interactive terminal (`webflow auth login`) | Use `openTerminal('webflow', ['auth', 'login'], { title: 'Webflow Account' })` -- see Architecture note on `openTerminal` vs `focusTerminal` |
| AUTH-02 | Plugin displays current auth status (logged-in user) on toolbar button | Check `.env` for `WEBFLOW_SITE_API_TOKEN` presence; email display requires runtime validation (see Open Questions) |
| AUTH-03 | User can switch Webflow account (logout + re-login) | Delete `.env` credentials or run auth login again to re-auth with different account |

</phase_requirements>

## Critical Research Finding: API Discrepancy

### `focusTerminal()` vs `openTerminal()`

The CONTEXT.md specifies using `focusTerminal()` to run the auth login. However:

- **`focusTerminal()`** (in current Webflow plugin interface): Takes no arguments, simply focuses the terminal panel. Does NOT run a command or return a Promise.
- **`openTerminal(command, args, options)`** (in Vercel plugin interface): Runs a command in an interactive terminal, returns `Promise<number | null>` that resolves when the terminal closes.

The Vercel plugin's `handleLogin` uses `openTerminal` -- it awaits completion, then re-checks auth. This is the correct pattern for interactive CLI flows.

**Recommendation:** Update the `PluginContextValue` interface to include `openTerminal` (matching the Vercel plugin's API). The `focusTerminal` function cannot achieve the required behavior since `webflow auth login` needs to run as a command, and the plugin needs to know when the user finishes.

**Note:** Ship Studio likely already supports `openTerminal` on the host side (the Vercel plugin uses it successfully). The Webflow plugin's Phase 1 interface just didn't declare it.

### `webflow whoami` Does Not Exist

The official Webflow CLI command reference lists these commands: `auth login`, `cloud init`, `cloud list`, `cloud deploy`, `devlink sync`, `library share`, `library bundle`, `library log`, `extension init/list/bundle/serve`. There is **no `whoami` command**.

The Webflow CLI uses **project-level `.env` files** for auth, not global credentials. After `webflow auth login`, the CLI creates/updates `.env` with:
- `WEBFLOW_SITE_ID`
- `WEBFLOW_SITE_API_TOKEN`

**Auth status detection alternatives:**
1. **Check `.env` file** -- parse for `WEBFLOW_SITE_API_TOKEN` presence. Does not give email/identity.
2. **Run a command that requires auth** -- e.g., `webflow cloud deploy --help` or similar, check exit code. Fragile.
3. **Parse `webflow auth login` output** -- the auth flow may print user info during the flow. Needs runtime validation.

**Impact on CONTEXT.md decisions:**
- "Toolbar button tooltip shows email from `webflow whoami`" -- Cannot be implemented as specified. Alternative: show site name from `WEBFLOW_SITE_ID`, or show "Authenticated" without email.
- "Cache last-known auth state via `storage.write()`" -- Still valid, but cached data will be site ID rather than email.
- "Verify with `webflow whoami` in background" -- Must use `.env` file check instead.

## Standard Stack

### Core
| Library | Version | Purpose | Why Standard |
|---------|---------|---------|--------------|
| React | ^19.0.0 | UI rendering | Host-provided via Ship Studio |
| @webflow/webflow-cli | latest | CLI being detected/installed | Target CLI for the plugin |

### Supporting
No additional libraries needed. This phase uses only the Ship Studio plugin context APIs (`shell.exec`, `openTerminal`, `storage`, `showToast`) and built-in React hooks.

## Architecture Patterns

### Recommended Component Structure

All code remains in `src/index.tsx` (single-file architecture per Phase 1 convention). New logic added as:

```
src/index.tsx
  - PluginContextValue interface (UPDATE: add openTerminal)
  - WebflowState type (existing)
  - useWebflowStatus() hook (NEW: encapsulates CLI + auth detection)
  - InstallModal (REPLACE: functional version with install logic)
  - AuthModal (REPLACE: functional version with login trigger)
  - WebflowToolbar (UPDATE: use real detection, wire up modals)
```

### Pattern 1: CLI Detection Chain (from Vercel plugin)

**What:** Sequential check: CLI installed? -> Authenticated? -> transition to correct state
**When to use:** On component mount and after install/login actions

```typescript
// Adapted from Vercel plugin (plugin-vercel/src/index.tsx lines 684-698)
const checkStatus = async () => {
  setState('loading');

  // 1. Check CLI installed
  const versionResult = await shell.exec('webflow', ['--version']);
  if (versionResult.exit_code !== 0) {
    setState('not-installed');
    return;
  }

  // 2. Check auth (.env file has credentials)
  const envResult = await shell.exec('cat', ['.env']);
  const hasAuth = envResult.exit_code === 0 &&
    envResult.stdout.includes('WEBFLOW_SITE_API_TOKEN');

  if (!hasAuth) {
    setState('not-authenticated');
    return;
  }

  setState('not-linked'); // or further checks for Phase 3
};
```

### Pattern 2: Interactive Terminal Auth (from Vercel plugin)

**What:** Run interactive CLI command in Ship Studio terminal, await completion, re-check status
**When to use:** For `webflow auth login` flow

```typescript
// Adapted from Vercel plugin (plugin-vercel/src/index.tsx lines 936-946)
const handleLogin = async () => {
  setIsLoggingIn(true);
  try {
    await actions.openTerminal('webflow', ['auth', 'login'], {
      title: 'Webflow Account'
    });
    // Terminal closed -- re-check auth status
    await checkStatus();
  } finally {
    setIsLoggingIn(false);
  }
};
```

### Pattern 3: Cached State with Background Verification

**What:** Show cached state instantly on mount, verify in background
**When to use:** Auth status on plugin load

```typescript
// On mount:
const cached = await storage.read();
if (cached.webflowState) {
  setState(cached.webflowState as WebflowState); // instant display
}
// Then verify in background:
await checkStatus(); // updates state if different
```

### Pattern 4: Install with Spinner (from CONTEXT.md)

**What:** Show modal with spinner, run install command, handle success/failure
**When to use:** CLI installation flow

```typescript
const handleInstall = async () => {
  setInstalling(true);
  setInstallError(null);
  try {
    const result = await shell.exec('npm', ['install', '-g', '@webflow/webflow-cli']);
    if (result.exit_code !== 0) {
      const errorMsg = result.stderr || result.stdout;
      setInstallError(errorMsg);
      return;
    }
    // Success: auto-advance
    await checkStatus(); // will transition to not-authenticated
  } catch (err) {
    setInstallError(String(err));
  } finally {
    setInstalling(false);
  }
};
```

### Anti-Patterns to Avoid
- **Polling for auth status:** CONTEXT.md explicitly says check on mount + after login/logout only, no continuous polling
- **Using `focusTerminal()` for auth login:** This just focuses the panel; use `openTerminal()` which runs the command and awaits completion
- **Assuming `webflow whoami` exists:** No such command in the Webflow CLI
- **Hardcoding `.env` path:** Use the project path from `project.path` context to construct the full path
- **Running `webflow auth login` via `shell.exec`:** This is an interactive browser-based flow that requires a real terminal, not a background shell call

## Don't Hand-Roll

| Problem | Don't Build | Use Instead | Why |
|---------|-------------|-------------|-----|
| CLI detection | Custom PATH scanning | `shell.exec('webflow', ['--version'])` | Shell resolves PATH automatically |
| Interactive auth | Custom OAuth flow | `openTerminal('webflow', ['auth', 'login'])` | CLI handles browser OAuth, token storage |
| Lock file detection | `fs.readdir` equivalent | `shell.exec('test', ['-f', 'yarn.lock'])` or `shell.exec('ls', ['yarn.lock'])` | Plugin has no direct fs access, only shell |
| State persistence | localStorage | `storage.read()` / `storage.write()` | Ship Studio provides scoped storage API |

## Common Pitfalls

### Pitfall 1: Auth is Project-Scoped, Not Global
**What goes wrong:** Assuming auth persists across projects like Vercel CLI's global `~/.vercel/auth.json`
**Why it happens:** Webflow CLI stores credentials in project-level `.env`, not global config
**How to avoid:** Check `.env` in the current project directory specifically. Auth status may differ per project.
**Warning signs:** User appears authenticated in one project but not another

### Pitfall 2: `webflow auth login` Requires Site Selection
**What goes wrong:** Assuming login only authenticates the user. It also prompts for site selection and writes `WEBFLOW_SITE_ID`.
**Why it happens:** The Webflow CLI bundles auth + site linking into one command
**How to avoid:** Understand that after `webflow auth login`, the user IS already partially "linked" (site selected). This may overlap with Phase 3 scope.
**Warning signs:** `.env` already has `WEBFLOW_SITE_ID` after auth, making Phase 3's "site selection" step redundant

### Pitfall 3: Install Requires npm Permissions
**What goes wrong:** `npm install -g` fails with EACCES permission errors on macOS/Linux without nvm
**Why it happens:** Global npm installs require write access to `/usr/local/lib/node_modules`
**How to avoid:** The error message should include actionable guidance (e.g., "Try running with sudo, or use nvm to manage Node.js"). The Claude Code paste message fallback is good for this.
**Warning signs:** `exit_code !== 0` with `EACCES` in stderr

### Pitfall 4: `.env` Already Exists with Other Variables
**What goes wrong:** Parsing `.env` incorrectly or overwriting existing variables
**Why it happens:** Project may have other env vars; `webflow auth login` appends to `.env`
**How to avoid:** Check for specific key presence (`WEBFLOW_SITE_API_TOKEN`), don't assume `.env` structure
**Warning signs:** `.env` exists but doesn't contain Webflow tokens

### Pitfall 5: Terminal Closes Before Auth Completes
**What goes wrong:** User closes terminal tab during OAuth browser flow; plugin doesn't know if auth succeeded
**Why it happens:** `openTerminal` resolves when terminal closes, regardless of auth completion
**How to avoid:** Always re-check auth status after `openTerminal` resolves, even if exit code is null/non-zero. CONTEXT.md correctly specifies "silent return to not-authenticated" for cancellation.

## Code Examples

### CLI Version Check
```typescript
// Source: Vercel plugin pattern (plugin-vercel/src/index.tsx:685)
const versionResult = await shell.exec('webflow', ['--version']);
const isInstalled = versionResult.exit_code === 0;
// stdout will be something like "@webflow/webflow-cli/X.Y.Z"
```

### Lock File Detection
```typescript
// Check during install flow per CONTEXT.md
const checkLockFiles = async (): Promise<string | null> => {
  const yarnCheck = await shell.exec('test', ['-f', 'yarn.lock']);
  if (yarnCheck.exit_code === 0) return 'yarn.lock';

  const pnpmCheck = await shell.exec('test', ['-f', 'pnpm-lock.yaml']);
  if (pnpmCheck.exit_code === 0) return 'pnpm-lock.yaml';

  return null;
};
```

### Auth Status Check via .env
```typescript
// Since webflow whoami doesn't exist, check .env for auth tokens
const checkAuth = async (): Promise<{ authenticated: boolean; siteId: string | null }> => {
  const result = await shell.exec('cat', ['.env']);
  if (result.exit_code !== 0) {
    return { authenticated: false, siteId: null };
  }

  const hasToken = result.stdout.includes('WEBFLOW_SITE_API_TOKEN=');
  const siteIdMatch = result.stdout.match(/WEBFLOW_SITE_ID=(\S+)/);

  return {
    authenticated: hasToken,
    siteId: siteIdMatch ? siteIdMatch[1] : null,
  };
};
```

### Storage Caching Pattern
```typescript
// Cache auth state for fast startup
const cacheState = async (state: WebflowState, siteId?: string) => {
  await storage.write({
    webflowState: state,
    webflowSiteId: siteId || null,
    cachedAt: Date.now()
  });
};

// Restore on mount
const cached = await storage.read();
if (cached.webflowState) {
  setState(cached.webflowState as WebflowState);
}
```

### Account Switch (Logout + Re-login)
```typescript
// Adapted from Vercel plugin (plugin-vercel/src/index.tsx:972-984)
const handleSwitchAccount = async () => {
  // Remove .env credentials (or specific Webflow keys)
  await shell.exec('sh', ['-c',
    'grep -v "^WEBFLOW_" .env > .env.tmp && mv .env.tmp .env'
  ]).catch(() => {});

  setState('not-authenticated');
  await cacheState('not-authenticated');

  // User can then click toolbar to start login again
};
```

## State of the Art

| Old Approach | Current Approach | When Changed | Impact |
|--------------|------------------|--------------|--------|
| Vercel-style global auth | Webflow uses project-level .env | Current | Auth check must read project .env, not global config |
| `whoami` command for identity | No whoami; .env token presence check | Current | Cannot display email in tooltip; show site ID or "Authenticated" instead |

## Open Questions

1. **Does `webflow auth login` print user email during the flow?**
   - What we know: It opens browser, prompts site selection, writes .env
   - What's unclear: Whether the terminal output includes the authenticated user's email
   - Recommendation: Runtime validation needed. If email is not available, adjust tooltip to show site name instead of email. Flag this as needing hands-on testing.

2. **How does the Webflow CLI behave when `.env` has stale/revoked tokens?**
   - What we know: Tokens are stored in `.env`; CLI uses them for API calls
   - What's unclear: Does `webflow cloud deploy` (or similar) give a clear "auth expired" error?
   - Recommendation: For Phase 2, treat token presence as "authenticated." Token validity matters in Phase 3+ when commands actually use the token.

3. **Does `webflow auth login` overwrite or append to `.env`?**
   - What we know: Docs say "creates or updates" the `.env` file
   - What's unclear: Whether it preserves existing non-Webflow env vars
   - Recommendation: Assume it's safe (updates specific keys). Validate at runtime.

4. **Is `openTerminal` available in Ship Studio's plugin API?**
   - What we know: The Vercel plugin uses `ctx.actions.openTerminal()` successfully
   - What's unclear: Whether the Phase 1 `PluginContextValue` interface needs updating or if it's already available at runtime
   - Recommendation: Add `openTerminal` to the interface definition. It likely exists on the host already.

5. **What does "Log Out" mean without a `webflow auth logout` command?**
   - What we know: Webflow CLI has no documented `logout` command
   - What's unclear: How to properly "log out" -- just delete .env tokens?
   - Recommendation: Logout = remove Webflow-specific keys from `.env`. This effectively deauthenticates the project.

## Validation Architecture

### Test Framework
| Property | Value |
|----------|-------|
| Framework | Manual testing (no test framework in project) |
| Config file | none |
| Quick run command | `npm run build` (build succeeds = no type errors) |
| Full suite command | `npm run build` |

### Phase Requirements to Test Map
| Req ID | Behavior | Test Type | Automated Command | File Exists? |
|--------|----------|-----------|-------------------|-------------|
| CLI-01 | Detect CLI via `webflow --version` | manual | Build check only | N/A |
| CLI-02 | Install CLI via npm, show spinner, handle errors | manual | Build check only | N/A |
| CLI-03 | Detect yarn.lock/pnpm-lock.yaml, show warning | manual | Build check only | N/A |
| AUTH-01 | Auth via interactive terminal | manual-only | N/A (requires Ship Studio runtime) | N/A |
| AUTH-02 | Display auth status on toolbar | manual-only | N/A (requires Ship Studio runtime) | N/A |
| AUTH-03 | Switch accounts (logout + re-login) | manual-only | N/A (requires Ship Studio runtime) | N/A |

### Sampling Rate
- **Per task commit:** `npm run build` (ensures TypeScript compiles)
- **Per wave merge:** `npm run build` + manual test in Ship Studio
- **Phase gate:** All 6 requirements manually verified in Ship Studio

### Wave 0 Gaps
None -- this is a UI plugin that requires Ship Studio runtime for meaningful testing. Build compilation is the only automated check available.

## Sources

### Primary (HIGH confidence)
- [Webflow CLI Command Reference](https://developers.webflow.com/cli/command-reference) - Complete list of CLI commands (no whoami found)
- [Webflow CLI Authentication](https://developers.webflow.com/cli/authentication) - Auth flow details, .env storage
- [Webflow Cloud Getting Started](https://developers.webflow.com/webflow-cloud/getting-started) - CLI install, auth, deploy flow
- Vercel plugin source (plugin-vercel/src/index.tsx) - Proven Ship Studio plugin patterns for CLI detection, terminal auth, account switching

### Secondary (MEDIUM confidence)
- [Webflow CLI npm page](https://www.npmjs.com/package/@webflow/webflow-cli) - Package name, install command

### Tertiary (LOW confidence)
- `webflow whoami` non-existence -- confirmed absent from all docs but needs runtime validation to be 100% certain
- `.env` as sole auth storage -- docs are clear but runtime behavior may differ for Webflow Cloud specifically vs DevLink

## Metadata

**Confidence breakdown:**
- Standard stack: HIGH - straightforward React + Ship Studio APIs
- Architecture: HIGH - Vercel plugin provides proven reference implementation
- Auth model: MEDIUM - `.env`-based auth is documented but `whoami` absence and logout approach need runtime validation
- Pitfalls: MEDIUM - based on docs analysis; runtime edge cases may surface

**Research date:** 2026-03-08
**Valid until:** 2026-04-08 (Webflow CLI is evolving; recheck if CLI version changes significantly)

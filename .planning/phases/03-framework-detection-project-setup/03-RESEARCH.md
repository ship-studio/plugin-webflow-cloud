# Phase 3: Framework Detection + Project Setup - Research

**Researched:** 2026-03-08
**Domain:** Webflow CLI Cloud commands, framework detection, config file modification
**Confidence:** MEDIUM-HIGH

## Summary

This phase replaces the placeholder `SetupModal` with a functional 3-step wizard: Framework Check, Git Check, and Connect. The implementation uses existing plugin patterns (`shell.exec` for detection, `openTerminal` for interactive CLI) and modifies framework config files to set mount paths. The primary complexity lies in detecting/parsing framework configs across multiple file formats (Next.js supports `.js`, `.mjs`, `.ts`; Astro supports `.mjs`, `.js`, `.ts`) and defensively parsing the outputs of `webflow cloud init`.

**Primary recommendation:** Use simple regex/string-based config modification for framework configs (not AST parsing) since the modifications are append-only properties (`basePath`, `assetPrefix`), and leverage `webflow cloud init` with flags (`-f`, `-m`, `-s`) for the connection step via interactive terminal.

<user_constraints>
## User Constraints (from CONTEXT.md)

### Locked Decisions
- Step wizard with progress indicator, 3 steps: Framework Check -> Git Check -> Connect
- Steps 3 and 4 from the original plan are merged -- `webflow cloud init` handles both site selection and GitHub connection, so they become a single "Connect" step
- User can navigate back to previous steps
- Each step validates when the user reaches it (not pre-validated on modal open)
- Detect framework from package.json (Next.js or Astro)
- Validate version compatibility (Next.js 15+ required)
- Auto-generate `webflow.json` with correct framework identifier if missing -- show what was generated as confirmation
- If framework missing or version incompatible: block with actionable message, disable "Next" button, provide "Re-check" button (manual click, no polling)
- Check `git remote -v` for a GitHub remote specifically (not just any remote)
- If no GitHub remote: block with message + instructions; "Re-check" button
- If origin points to GitLab/Bitbucket: specific message mentioning GitHub requirement
- Opens interactive terminal directly via `openTerminal('webflow', ['cloud', 'init'])` -- no confirmation step before terminal
- Modal shows "waiting" state while terminal is open
- When terminal closes, detect connection result by parsing both `.env` file and `webflow.json` -- defensive parsing with graceful fallbacks
- On success: transition plugin state to `connected`, close wizard
- Apply basePath and assetPrefix to framework config after `webflow cloud init` completes
- Auto-modify existing next.config.js or astro.config.mjs
- If config already has a different basePath: ask the user before overwriting (show conflict)
- If no conflict: auto-apply and show what was changed
- All step failures: block with actionable message + disabled "Next" button + "Re-check" button
- `webflow cloud init` failure: show error from CLI + Claude Code paste message
- Defensive parsing of .env and webflow.json

### Claude's Discretion
- Exact wizard UI design (step indicator style, transitions between steps)
- How to parse/modify framework config files (regex, AST, string replacement)
- Mount path extraction method from webflow.json
- Exact error message copy and formatting
- Whether `webflow cloud init` needs any flags or runs with defaults

### Deferred Ideas (OUT OF SCOPE)
None -- discussion stayed within phase scope
</user_constraints>

<phase_requirements>
## Phase Requirements

| ID | Description | Research Support |
|----|-------------|-----------------|
| FRMK-01 | Plugin detects project framework (Next.js or Astro) from package.json | Parse package.json dependencies for `next` or `astro` package |
| FRMK-02 | Plugin validates framework version compatibility (Next.js 15+ or Astro) and shows actionable error | Semver check on `next` version from package.json; Astro has no minimum version constraint from Webflow docs |
| FRMK-03 | Plugin generates or validates `webflow.json` with correct framework identifier | Write `{ "cloud": { "framework": "nextjs" } }` or `{ "cloud": { "framework": "astro" } }` |
| SETUP-01 | Plugin lists user's Webflow sites via API and lets user select one | Handled by `webflow cloud init` interactive terminal (site selection is part of CLI flow) |
| SETUP-02 | Plugin provides a connection modal dialog for initial project setup flow | 3-step wizard replacing placeholder SetupModal |
| SETUP-03 | Plugin detects git remote and blocks setup until a GitHub remote exists | Parse `git remote -v` output for github.com URLs |
| SETUP-04 | Plugin auto-configures mount path by setting basePath and assetPrefix | Modify next.config.{js,mjs,ts} or astro.config.{mjs,js,ts} after cloud init |
| SETUP-05 | Plugin runs `webflow cloud init` to establish GitHub repo connection | `openTerminal('webflow', ['cloud', 'init'])` -- interactive terminal |
</phase_requirements>

## Standard Stack

### Core (Already in Project)
| Library | Version | Purpose | Why Standard |
|---------|---------|---------|--------------|
| React | ^19.0.0 | UI rendering | Host-provided via Ship Studio |
| Vite | ^6.0.0 | Build tooling | Already configured in Phase 1 |

### No Additional Dependencies Needed
This phase requires no new npm dependencies. All operations use:
- `shell.exec` for non-interactive commands (reading package.json, git remote, file contents)
- `openTerminal` for interactive CLI (`webflow cloud init`)
- Built-in string/regex for config file parsing and modification

## Architecture Patterns

### Wizard Component Structure
```
SetupModal (replaces placeholder)
  +-- StepIndicator (3 dots/labels showing progress)
  +-- FrameworkStep (Step 1)
  +-- GitCheckStep (Step 2)
  +-- ConnectStep (Step 3)
```

Each step component receives:
- `shell` for CLI commands
- `onNext` / `onBack` callbacks
- Step-specific state

### Pattern 1: Framework Detection via package.json
**What:** Read and parse package.json to detect Next.js or Astro
**When to use:** Step 1 of wizard, on reaching the step (not pre-validated)
**Example:**
```typescript
// Read package.json via shell.exec
const result = await shell.exec('cat', ['package.json']);
if (result.exit_code !== 0) {
  // No package.json found
  return { error: 'No package.json found in project root' };
}

const pkg = JSON.parse(result.stdout);
const deps = { ...pkg.dependencies, ...pkg.devDependencies };

if (deps['next']) {
  const version = deps['next'].replace(/[\^~>=<]/g, '');
  const major = parseInt(version.split('.')[0], 10);
  if (major < 15) {
    return {
      framework: 'nextjs',
      version: deps['next'],
      error: `Next.js ${deps['next']} detected -- Webflow Cloud requires 15+. Update with: npm install next@latest`
    };
  }
  return { framework: 'nextjs', version: deps['next'] };
} else if (deps['astro']) {
  return { framework: 'astro', version: deps['astro'] };
} else {
  return { error: 'No supported framework found. Webflow Cloud requires Next.js 15+ or Astro.' };
}
```

### Pattern 2: webflow.json Generation/Validation
**What:** Create or validate webflow.json with correct framework identifier
**When to use:** After framework detection succeeds in Step 1

The webflow.json for Webflow Cloud requires this structure:
```json
{
  "cloud": {
    "framework": "nextjs",
    "projectId": "<set-by-webflow-cloud-init>"
  }
}
```

Framework identifiers (confirmed from official docs):
- Next.js: `"nextjs"`
- Astro: `"astro"`

**Important:** `projectId` is automatically set by `webflow cloud init`. When pre-generating webflow.json, only set the `framework` field. If webflow.json already exists (e.g., with other sections like `library` for code components), merge the `cloud` section rather than overwriting.

```typescript
// Read existing webflow.json
const existing = await shell.exec('cat', ['webflow.json']);
let config: Record<string, any> = {};
if (existing.exit_code === 0) {
  try { config = JSON.parse(existing.stdout); } catch { /* malformed, start fresh */ }
}

// Set/update cloud.framework
if (!config.cloud) config.cloud = {};
config.cloud.framework = detectedFramework; // 'nextjs' or 'astro'

// Write back
await shell.exec('sh', ['-c', `cat > webflow.json << 'WEOF'\n${JSON.stringify(config, null, 2)}\nWEOF`]);
```

### Pattern 3: Git Remote Detection
**What:** Check for GitHub remote specifically
**When to use:** Step 2 of wizard
```typescript
const result = await shell.exec('git', ['remote', '-v']);
if (result.exit_code !== 0) {
  return { error: 'Not a git repository. Initialize with: git init' };
}

const lines = result.stdout.split('\n');
const githubRemote = lines.find(line => line.includes('github.com'));

if (!githubRemote) {
  // Check for other providers to give specific message
  const hasGitlab = lines.some(l => l.includes('gitlab.com'));
  const hasBitbucket = lines.some(l => l.includes('bitbucket.org'));
  if (hasGitlab || hasBitbucket) {
    return { error: 'Webflow Cloud requires a GitHub repository. Your remote points to ' +
      (hasGitlab ? 'GitLab' : 'Bitbucket') + '. Push your code to GitHub and add a GitHub remote.' };
  }
  return { error: 'No GitHub remote found. Add one with: git remote add origin https://github.com/your-user/your-repo.git' };
}

return { success: true };
```

### Pattern 4: Connect via webflow cloud init
**What:** Run interactive CLI to connect GitHub repo to Webflow Cloud
**When to use:** Step 3 of wizard

```typescript
// Open interactive terminal -- this handles site selection, auth, and GitHub connection
const exitCode = await actions.openTerminal('webflow', ['cloud', 'init']);

// Terminal closed -- check results defensively
// webflow cloud init writes to both .env and webflow.json
```

The `webflow cloud init` command:
- Accepts optional flags: `--framework`/`-f`, `--mount`/`-m`, `--site-id`/`-s`
- Interactive mode: prompts for framework, mount path, site selection
- Writes `WEBFLOW_SITE_ID` and `WEBFLOW_SITE_API_TOKEN` to `.env`
- Sets `cloud.projectId` in `webflow.json`
- Scaffolds a project from template (in the "new project" flow), but for existing projects with webflow.json already present, it connects the existing project

### Pattern 5: Post-Connect Config Modification
**What:** Set basePath/assetPrefix in framework config after successful cloud init
**When to use:** After terminal closes and connection is verified

**Next.js config files to check (in order):**
1. `next.config.ts` (Next.js 15 default for new projects)
2. `next.config.mjs`
3. `next.config.js`

**Next.js config modification:**
```typescript
// Detect which config file exists
const configFiles = ['next.config.ts', 'next.config.mjs', 'next.config.js'];
let configFile = null;
for (const f of configFiles) {
  const check = await shell.exec('test', ['-f', f]);
  if (check.exit_code === 0) { configFile = f; break; }
}

// Read existing config
const content = (await shell.exec('cat', [configFile])).stdout;

// Check for existing basePath
const existingBasePath = content.match(/basePath\s*:\s*['"]([^'"]+)['"]/);
if (existingBasePath && existingBasePath[1] !== mountPath) {
  // Conflict -- ask user before overwriting
  return { conflict: true, existing: existingBasePath[1], proposed: mountPath };
}

// For simple configs, append/modify basePath and assetPrefix
// Strategy: find the exported config object and inject properties
```

**Astro config files to check:**
1. `astro.config.mjs` (most common)
2. `astro.config.js`
3. `astro.config.ts`

**Astro config modification:**
- Set `base: "/mount-path"` in defineConfig
- Set `build: { assetsPrefix: "/mount-path" }` in defineConfig

### Anti-Patterns to Avoid
- **Pre-validating all steps on modal open:** Each step validates only when reached (user decision)
- **Polling for re-check:** Use manual "Re-check" button only (user decision)
- **Overwriting webflow.json entirely:** Merge `cloud` section, preserve other sections (e.g., `library`)
- **Hardcoding config file format:** Always detect which config file exists first
- **Using AST parsing for simple modifications:** Regex/string replacement is sufficient for basePath/assetPrefix insertion and avoids heavy dependencies

## Don't Hand-Roll

| Problem | Don't Build | Use Instead | Why |
|---------|-------------|-------------|-----|
| Site selection | Custom site listing/API integration | `webflow cloud init` interactive CLI | CLI handles auth, site listing, GitHub connection in one flow |
| GitHub connection | Manual API calls to Webflow | `webflow cloud init` | CLI manages the OAuth flow and repo connection |
| Semver parsing | Full semver library | Simple major version extraction | Only need `>= 15` check for Next.js; caret/tilde stripping + parseInt suffices |

## Common Pitfalls

### Pitfall 1: webflow cloud init Scaffolds a New Project
**What goes wrong:** Running `webflow cloud init` in an existing project directory may try to scaffold new files, overwriting existing code.
**Why it happens:** The command is designed primarily for creating new projects from templates.
**How to avoid:** Pre-generate `webflow.json` with the correct `cloud.framework` field BEFORE running `cloud init`. This signals to the CLI that a project already exists. If `cloud init` still scaffolds, fall back to `webflow cloud deploy` which also handles initial connection.
**Warning signs:** New directories like `/devlink` appearing, or file overwrite warnings in terminal output.

### Pitfall 2: Multiple Next.js Config File Formats
**What goes wrong:** Code assumes `next.config.js` but project uses `next.config.ts` or `next.config.mjs`.
**Why it happens:** Next.js 15 defaults to `next.config.ts` for new projects. Older projects use `.js` or `.mjs`.
**How to avoid:** Always check all three extensions in order: `.ts`, `.mjs`, `.js`. The first one found is the config file.
**Warning signs:** "Config file not found" when user clearly has Next.js installed.

### Pitfall 3: Config File Modification Breaking Syntax
**What goes wrong:** Regex-based config modification produces invalid JavaScript/TypeScript.
**Why it happens:** Config files can have many shapes: default exports, named exports, wrapped in `withPlugins()`, using spread operators, etc.
**How to avoid:** Be conservative -- if the config file structure is not recognized (no clear export pattern), show the user what to add manually rather than attempting auto-modification. Provide a "Copy to clipboard" fallback.
**Warning signs:** Build failures after config modification.

### Pitfall 4: Mount Path Not Available After cloud init
**What goes wrong:** After `webflow cloud init` completes, the mount path may not be written to any local file (it's set in the Webflow Cloud environment, not locally).
**Why it happens:** Mount path is an environment-level setting in Webflow Cloud, not a project-level config.
**How to avoid:** After cloud init completes, prompt the user to enter their mount path, OR parse the `--mount` flag if passed, OR check if `BASE_URL` env var is set. The safest approach is to ask the user to confirm the mount path since it's set in the Webflow Cloud UI.
**Warning signs:** basePath set to undefined or incorrect value.

### Pitfall 5: .env File May Not Exist Before cloud init
**What goes wrong:** Checking `.env` for connection state fails because the file doesn't exist yet.
**Why it happens:** `.env` is created by `webflow auth login` and updated by `webflow cloud init`.
**How to avoid:** Always use defensive parsing -- check exit_code of `cat .env` before parsing. If file missing, that's a valid "not connected" state.

### Pitfall 6: webflow.json Existing with Other Sections
**What goes wrong:** Overwriting webflow.json destroys existing `library` or `devlink` configuration.
**Why it happens:** webflow.json is shared across Webflow CLI products (Code Components, DevLink, Cloud).
**How to avoid:** Always read existing webflow.json first, parse as JSON, merge the `cloud` section only, and write back the full object.

## Code Examples

### webflow.json for Webflow Cloud
```json
// Source: https://developers.webflow.com/webflow-cloud/bring-your-own-app
// Minimal webflow.json for Cloud
{
  "cloud": {
    "framework": "nextjs"
  }
}

// After webflow cloud init adds projectId:
{
  "cloud": {
    "framework": "nextjs",
    "projectId": "abc123"
  }
}
```

### Next.js Config with basePath (Next.js 15+)
```typescript
// Source: https://developers.webflow.com/webflow-cloud/bring-your-own-app
// next.config.ts
import type { NextConfig } from 'next';

const nextConfig: NextConfig = {
  basePath: '/app',
  assetPrefix: '/app',
};

export default nextConfig;
```

### Astro Config with base path
```javascript
// Source: https://developers.webflow.com/webflow-cloud/bring-your-own-app
// astro.config.mjs
import { defineConfig } from 'astro/config';

export default defineConfig({
  base: "/app",
  build: {
    assetsPrefix: "/app",
  },
});
```

### Detecting Connection Success After cloud init
```typescript
// Source: Established plugin patterns from Phase 2
async function checkConnectionAfterInit(shell): Promise<{connected: boolean; siteId?: string; projectId?: string}> {
  // Check .env for WEBFLOW_SITE_ID
  const envResult = await shell.exec('cat', ['.env']);
  const hasSiteId = envResult.exit_code === 0 && envResult.stdout.includes('WEBFLOW_SITE_ID=');
  const siteIdMatch = envResult.stdout?.match(/WEBFLOW_SITE_ID=(\S+)/);

  // Check webflow.json for cloud.projectId
  const wfResult = await shell.exec('cat', ['webflow.json']);
  let projectId = null;
  if (wfResult.exit_code === 0) {
    try {
      const wfConfig = JSON.parse(wfResult.stdout);
      projectId = wfConfig?.cloud?.projectId || null;
    } catch { /* malformed JSON */ }
  }

  // Connected if BOTH .env has site ID AND webflow.json has projectId
  // Graceful: if only one is present, still consider connected (defensive)
  const connected = hasSiteId || !!projectId;
  return {
    connected,
    siteId: siteIdMatch?.[1] || null,
    projectId,
  };
}
```

## State of the Art

| Old Approach | Current Approach | When Changed | Impact |
|--------------|------------------|--------------|--------|
| next.config.js (CommonJS) | next.config.ts (TypeScript) | Next.js 15 (Oct 2024) | Must check .ts first |
| Manual GitHub connection via UI | `webflow cloud init` CLI | Webflow CLI 2024-2025 | Single command handles connection |
| Separate site + GitHub linking | Combined in `cloud init` | Webflow CLI 2024-2025 | Simplifies wizard to single terminal step |

## Open Questions

1. **`webflow cloud init` behavior in existing project directory**
   - What we know: The command is primarily for scaffolding new projects from templates. It accepts `--framework`, `--mount`, `--site-id` flags.
   - What's unclear: Whether running it in an existing project with a pre-existing webflow.json will skip scaffolding and only do the connection step. The docs describe a "bring your own app" flow that uses `cloud deploy` instead.
   - Recommendation: Try `webflow cloud init` first (user's locked decision). If it scaffolds unwanted files, document this and potentially fall back to `cloud deploy` for the connection step. The user noted in CONTEXT.md specifics that research should "actually run `webflow cloud init`" -- this should be validated during implementation.

2. **Mount path availability after cloud init**
   - What we know: Mount path is set during environment creation in Webflow Cloud UI. `webflow cloud init` prompts for it via `--mount` flag.
   - What's unclear: Whether the mount path is written to any local file (webflow.json, .env, or elsewhere) after cloud init completes.
   - Recommendation: After cloud init, check webflow.json for any mount-related fields. If not found, prompt user to enter/confirm mount path. Consider using the `--mount` flag when calling cloud init so the value is known.

3. **Config file modification safety**
   - What we know: Next.js configs can be `.ts`, `.mjs`, `.js` with various export patterns. Astro configs are typically `.mjs`.
   - What's unclear: How to safely modify configs wrapped in higher-order functions (e.g., `withPlugins(nextConfig)`) or using complex TypeScript types.
   - Recommendation: Handle the common cases (simple export default object, module.exports object). For unrecognized patterns, show the user a "manual add" fallback with copyable code.

## Validation Architecture

### Test Framework
| Property | Value |
|----------|-------|
| Framework | Manual testing via Ship Studio host |
| Config file | None -- plugin is tested within Ship Studio IDE |
| Quick run command | `npm run build` (build check only) |
| Full suite command | `npm run build` + manual test in Ship Studio |

### Phase Requirements -> Test Map
| Req ID | Behavior | Test Type | Automated Command | File Exists? |
|--------|----------|-----------|-------------------|-------------|
| FRMK-01 | Detects Next.js or Astro from package.json | manual-only | N/A -- requires Ship Studio host context | N/A |
| FRMK-02 | Shows error for Next.js < 15 | manual-only | N/A -- requires UI interaction | N/A |
| FRMK-03 | Generates/validates webflow.json | manual-only | N/A -- requires Ship Studio host context | N/A |
| SETUP-01 | Site selection via cloud init terminal | manual-only | N/A -- interactive terminal | N/A |
| SETUP-02 | Setup modal wizard with 3 steps | manual-only | N/A -- UI component | N/A |
| SETUP-03 | Blocks on missing GitHub remote | manual-only | N/A -- requires git repo context | N/A |
| SETUP-04 | Auto-configures basePath/assetPrefix | manual-only | N/A -- requires filesystem access | N/A |
| SETUP-05 | Runs webflow cloud init | manual-only | N/A -- interactive terminal | N/A |

**Justification for manual-only:** This is a Ship Studio plugin that runs inside the host IDE. All operations require the plugin context API (`shell.exec`, `openTerminal`, `storage`), filesystem access to a real project, and interactive terminal sessions. Unit tests would require mocking the entire Ship Studio API surface, which adds complexity without proportional value for a plugin of this size.

### Sampling Rate
- **Per task commit:** `npm run build` (catches TypeScript/syntax errors)
- **Per wave merge:** `npm run build` + manual walkthrough in Ship Studio
- **Phase gate:** Full manual test of all 3 wizard steps + verify framework config modification

### Wave 0 Gaps
None -- no automated test infrastructure applicable for this plugin type. Build check (`npm run build`) is the primary automated validation.

## Sources

### Primary (HIGH confidence)
- [Webflow CLI Command Reference](https://developers.webflow.com/cli/command-reference) - `cloud init` flags and options
- [Webflow CLI Configuration](https://developers.webflow.com/cli/configuration) - webflow.json schema, `cloud.framework` and `cloud.projectId` fields
- [Bring Your Own App Guide](https://developers.webflow.com/webflow-cloud/bring-your-own-app) - webflow.json format, basePath/assetPrefix setup, .env variables
- [Framework Customization](https://developers.webflow.com/webflow-cloud/environment/framework-customization) - Next.js/Astro specific requirements
- [Getting Started](https://developers.webflow.com/webflow-cloud/getting-started) - cloud init behavior, setup flow
- [Environment Configuration](https://developers.webflow.com/webflow-cloud/environment/configuration) - mount path, BASE_URL, ASSETS_PREFIX

### Secondary (MEDIUM confidence)
- [Next.js Config Reference](https://nextjs.org/docs/app/api-reference/config/next-config-js) - config file formats (.ts, .mjs, .js)
- [Astro Configuration Reference](https://docs.astro.build/en/reference/configuration-reference/) - base, build.assetsPrefix

### Tertiary (LOW confidence)
- `webflow cloud init` behavior for existing projects (conflicting info between "scaffolding new" vs "connecting existing") -- needs real-world validation

## Metadata

**Confidence breakdown:**
- Standard stack: HIGH - no new dependencies needed, uses established plugin patterns
- Architecture: HIGH - wizard component pattern is straightforward React, established modal pattern exists
- Framework detection: HIGH - package.json parsing is well-understood
- webflow.json format: HIGH - confirmed from official docs (`cloud.framework`, `cloud.projectId`)
- Config file modification: MEDIUM - common cases are clear, edge cases (complex configs) need fallback strategy
- `webflow cloud init` exact behavior: MEDIUM - documented flags confirmed, but behavior in existing project dir needs validation
- Mount path extraction: LOW - unclear if/where mount path is persisted locally after cloud init

**Research date:** 2026-03-08
**Valid until:** 2026-04-08 (Webflow CLI is relatively stable)

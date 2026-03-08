# Architecture Patterns

**Domain:** Ship Studio deployment plugin (Webflow Cloud)
**Researched:** 2026-03-08
**Confidence:** HIGH (derived from direct analysis of production Vercel plugin)

## Recommended Architecture

Single-file React component plugin following the established Ship Studio plugin pattern. The plugin is a toolbar-slot component that wraps Webflow CLI commands via the host's shell API and manages a linear state machine for the connection lifecycle.

### System Overview

```
+---------------------------------------------------+
|                   Ship Studio Host                  |
|                                                     |
|  window.__SHIPSTUDIO_PLUGIN_CONTEXT__               |
|    .project   { name, path, currentBranch }         |
|    .shell     { exec(cmd, args, opts) }             |
|    .actions   { showToast, openUrl, openTerminal }  |
+----------------------------+------------------------+
                             |
                     Plugin Context API
                             |
+----------------------------v------------------------+
|              plugin-webflow-cloud/dist/index.js     |
|                                                     |
|  +-----------+  +----------+  +-----------------+   |
|  | State     |  | CLI      |  | UI Components   |   |
|  | Machine   |  | Wrapper  |  | (Toolbar +      |   |
|  | (hooks)   |  | Layer    |  |  Modal + Dropdown)|  |
|  +-----------+  +----------+  +-----------------+   |
+----------------------------+------------------------+
                             |
                    shell.exec / openTerminal
                             |
+----------------------------v------------------------+
|              Webflow CLI (@webflow/webflow-cli)      |
|                                                     |
|  webflow auth login    (OAuth via browser)           |
|  webflow cloud init    (GitHub + site linking)       |
|  webflow cloud deploy  (trigger deployment)          |
+----------------------------+------------------------+
                             |
                     CLI talks to...
                             |
     +-----------------------+------------------------+
     |                       |                        |
+----v----+           +------v------+          +------v------+
| Webflow |           |   GitHub    |          | Webflow     |
| API     |           |   (repo     |          | Cloud       |
| (sites) |           |   connect)  |          | (Cloudflare)|
+---------+           +-------------+          +-------------+
```

### Component Boundaries

| Component | Responsibility | Communicates With |
|-----------|---------------|-------------------|
| **Plugin Manifest** (`plugin.json`) | Declares plugin ID, name, version, slot binding | Ship Studio host (plugin loader) |
| **Vite Build Config** (`vite.config.ts`) | Compiles to single ESM file, externalizes React | Build tooling only |
| **Plugin Entry** (`src/index.tsx`) | Exports `name` and `slots` map for host consumption | Ship Studio host |
| **State Machine** (React hooks in toolbar component) | Tracks connection lifecycle: cli-check -> auth -> site-link -> connected | All other components |
| **CLI Wrapper** (async functions using `shell.exec`) | Translates plugin actions into Webflow CLI commands, parses CLI output | Webflow CLI via host shell proxy |
| **Terminal Integration** (via `actions.openTerminal`) | Handles interactive CLI flows (OAuth login) in a visible terminal | Host terminal system |
| **UI: Toolbar Button** | Entry point icon with contextual state (disabled, connect, deploying, connected) | State machine, host CSS variables |
| **UI: Setup Modal** | Multi-step setup flow (site selection, mount path config, GitHub init) | CLI wrapper, state machine |
| **UI: Connected Dropdown** | Post-connection actions (deploy, view dashboard, switch account, disconnect) | CLI wrapper, state machine, `actions.openUrl` |
| **CSS Injection** | Injects scoped styles on mount, removes on unmount | DOM directly |
| **Framework Detector** | Reads project files to determine Next.js vs Astro, validates compatibility | `shell.exec` for file reads |
| **Mount Path Configurator** | Reads/writes framework config to set basePath matching Webflow mount path | `shell.exec` for file reads/writes |

### Data Flow

**Initialization (on mount):**
```
Component mounts
  -> Inject CSS into <head>
  -> checkStatus()
     -> shell.exec("webflow", ["--version"])          // CLI installed?
     -> shell.exec("webflow", ["auth", "status"])     // Authenticated?
     -> shell.exec("cat", ["webflow.json"])           // Project linked?
     -> Derive state: not-installed | not-authenticated | not-linked | connected
  -> Set state, render appropriate UI
```

**Authentication Flow:**
```
User clicks "Connect Webflow"
  -> actions.openTerminal("webflow", ["auth", "login"])
  -> Terminal opens with interactive OAuth flow
  -> User completes auth in browser
  -> Terminal closes
  -> checkStatus() re-runs
  -> State transitions to authenticated
```

**Project Setup Flow (Webflow Cloud specific):**
```
User clicks "Connect" (authenticated, not linked)
  -> Open setup modal
  -> Step 1: Detect framework (Next.js 15+ or Astro)
     -> shell.exec("cat", ["package.json"])
     -> Validate supported framework
  -> Step 2: Select Webflow site
     -> shell.exec("webflow", ["sites", "list"]) or API call
     -> User picks site
  -> Step 3: Configure mount path
     -> Read mount path from site config
     -> Write basePath/assetPrefix to next.config.js or astro.config.mjs
  -> Step 4: Initialize cloud project
     -> shell.exec("webflow", ["cloud", "init"])
     -> Links GitHub repo + Webflow site
  -> State transitions to connected
```

**Deploy Flow:**
```
User clicks "Deploy"
  -> shell.exec("webflow", ["cloud", "deploy"])
  -> Show deploying state on toolbar button
  -> On completion: toast success, link to dashboard
  -> No status polling available (Webflow limitation)
```

**Disconnect Flow:**
```
User clicks "Disconnect" in dropdown
  -> Remove local connection state (webflow.json cleanup)
  -> State transitions back to not-linked
  -> Toast confirmation
```

## Patterns to Follow

### Pattern 1: Single-File Plugin with CSS Injection
**What:** The entire plugin is one file. CSS is a template literal string injected into `<head>` on mount and removed on unmount.
**When:** Always -- this is the Ship Studio plugin contract.
**Why:** Plugin isolation. No CSS files to load separately. Clean removal when plugin unmounts.
**Example:**
```typescript
const WEBFLOW_CSS = `
.webflow-button { ... }
.webflow-modal { ... }
`;

useEffect(() => {
  const style = document.createElement('style');
  style.setAttribute('data-webflow-plugin', 'true');
  style.textContent = WEBFLOW_CSS;
  document.head.appendChild(style);
  return () => { style.remove(); };
}, []);
```

### Pattern 2: Host Context via Window Global
**What:** Plugin reads `window.__SHIPSTUDIO_PLUGIN_CONTEXT__` for shell access, project info, and host actions.
**When:** Every interaction with the host system.
**Why:** Decouples plugin from host internals. Host provides a stable API contract.
**Example:**
```typescript
interface PluginContext {
  pluginId: string;
  project: { name: string; path: string; currentBranch: string } | null;
  actions: {
    showToast: (msg: string, type?: 'success' | 'error') => void;
    openUrl: (url: string) => void;
    openTerminal: (command: string, args: string[], options?: { title?: string }) => Promise<number | null>;
  };
  shell: {
    exec: (command: string, args: string[], options?: { timeout?: number })
      => Promise<{ stdout: string; stderr: string; exit_code: number }>;
  };
}

function getCtx(): PluginContext {
  const ctx = (window as any).__SHIPSTUDIO_PLUGIN_CONTEXT__;
  if (!ctx) throw new Error('Plugin context not available');
  return ctx;
}
```

### Pattern 3: Conditional Rendering State Machine
**What:** The toolbar component returns different JSX based on the current state of the connection lifecycle. No router, no sub-pages -- just conditional returns.
**When:** Always -- this is how the Vercel plugin handles its 6+ distinct UI states.
**Why:** Simple, no dependencies, easy to reason about. States are: loading -> not-installed -> not-authenticated -> not-linked -> connected (with sub-states for deploying, mismatch, etc.).
**Example:**
```typescript
function WebflowToolbar() {
  const [cliStatus, setCliStatus] = useState<CliStatus | null>(null);
  const [projectStatus, setProjectStatus] = useState<ProjectStatus | null>(null);

  // Loading state
  if (!cliStatus || !project) return <button disabled><WebflowIcon /></button>;

  // Not installed
  if (!cliStatus.installed) return <InstallButton />;

  // Not authenticated
  if (!cliStatus.authenticated) return <LoginButton />;

  // Connected
  if (projectStatus?.status === 'connected') return <ConnectedDropdown />;

  // Not linked (default)
  return <ConnectButton />;
}
```

### Pattern 4: CLI Output Parsing
**What:** Execute CLI commands via `shell.exec()` and parse their text output to extract structured data.
**When:** Every CLI interaction.
**Why:** No direct API access -- the CLI is the interface. Parse stdout/stderr for results.
**Important:** Always handle: (1) non-zero exit codes, (2) combined stdout+stderr (`2>&1`), (3) ANSI color code stripping, (4) timeouts.

### Pattern 5: Interactive Terminal for OAuth
**What:** Use `actions.openTerminal()` for commands requiring user interaction (OAuth browser flow).
**When:** Authentication flows.
**Why:** `shell.exec()` is non-interactive (no stdin). OAuth flows need a visible terminal that can open a browser.

### Pattern 6: Exported Plugin Contract
**What:** The module must export `name` (string) and `slots` (Record<string, ComponentType>).
**When:** Always -- this is how Ship Studio discovers and loads the plugin.
**Example:**
```typescript
export const name = 'Webflow Cloud';
export const slots: Record<string, React.ComponentType> = {
  toolbar: WebflowToolbar,
};
```

## Anti-Patterns to Avoid

### Anti-Pattern 1: Multiple Files or Dynamic Imports
**What:** Splitting the plugin across multiple files or using lazy loading.
**Why bad:** The build must produce a single `dist/index.js`. Dynamic imports will fail because the host loads plugins via blob URLs.
**Instead:** Keep everything in one file. Use inline CSS strings. Inline SVG icons.

### Anti-Pattern 2: Bundling React
**What:** Including React or ReactDOM in the bundle.
**Why bad:** The host provides React 19 via window globals. Bundling a second React causes hook errors and doubles bundle size.
**Instead:** Use the Vite `external` + `paths` configuration from the Vercel plugin template.

### Anti-Pattern 3: Direct API Calls from the Plugin
**What:** Making fetch() calls to Webflow API directly from the plugin.
**Why bad:** Plugins run in the host's renderer process. CORS will block cross-origin requests. Auth tokens would need to be stored insecurely.
**Instead:** Use the CLI as the API layer. The CLI handles auth tokens, API calls, and CORS.

### Anti-Pattern 4: Polling Webflow for Deployment Status
**What:** Attempting to poll Webflow Cloud for build/deploy status.
**Why bad:** Webflow Cloud has no deployment status API or webhooks (confirmed out of scope in PROJECT.md). Unlike Vercel which has `vercel ls` with status output.
**Instead:** After triggering deploy, show "Deploy triggered" with a link to the Webflow dashboard. The user checks status there.

### Anti-Pattern 5: Complex State Management Libraries
**What:** Using Redux, Zustand, or other state libraries.
**Why bad:** Adds bundle size and complexity for what is essentially a linear state machine with ~5 states.
**Instead:** Use `useState` + `useEffect` + `useRef` directly, matching the Vercel plugin pattern.

## Key Architectural Differences from Vercel Plugin

The Webflow Cloud plugin follows the same structural pattern but differs in several important ways:

| Aspect | Vercel Plugin | Webflow Cloud Plugin |
|--------|--------------|---------------------|
| **CLI** | `vercel` (npm global) | `@webflow/webflow-cli` (npm global) |
| **Auth** | `vercel login` (interactive terminal) | `webflow auth login` (interactive terminal) |
| **Project linking** | `vercel link --yes --project <name>` | `webflow cloud init` (links GitHub repo + Webflow site) |
| **Deploy trigger** | `vercel --prod --yes` (direct upload) | `webflow cloud deploy` (CLI command, GitHub-based) |
| **Deploy status** | Poll `vercel ls` for status/URL/age | No API -- link to Webflow dashboard |
| **Status indicator** | Real-time status dot (building/ready/error) | Not available (no status API) |
| **Link state file** | `.vercel/project.json` | `webflow.json` (framework + cloud config) |
| **Scope/team selection** | `vercel team ls` + `--scope` flag | Not applicable (personal Webflow account) |
| **Setup complexity** | Simple: pick team, name project, deploy | Multi-step: detect framework, pick site, configure mount path, init GitHub |
| **Mount path** | Not needed (Vercel handles routing) | Critical -- must configure basePath in framework config |
| **Git remote check** | Polls for git remote presence | Required -- GitHub repo is mandatory for Webflow Cloud |

## Suggested Build Order

Based on component dependencies, build in this order:

### Phase 1: Skeleton + CLI Detection
Build first because everything depends on these:
- Plugin manifest (`plugin.json`)
- Vite build config (copy from Vercel, adjust externals)
- Plugin entry with exports (`name`, `slots`)
- Toolbar component skeleton with CSS injection
- CLI detection (`webflow --version` check)
- Install CLI prompt

**Dependencies satisfied:** Plugin loads in Ship Studio, CLI detection works.

### Phase 2: Authentication
Depends on Phase 1 (CLI must be detected first):
- Login via `actions.openTerminal("webflow", ["auth", "login"])`
- Auth status check (`webflow auth status` or similar)
- Account display
- Logout / switch account

**Dependencies satisfied:** User can authenticate.

### Phase 3: Framework Detection + Validation
Can be built in parallel with Phase 2 but needed before Phase 4:
- Read `package.json` to detect Next.js 15+ or Astro
- Validate framework version compatibility
- Error messaging for unsupported frameworks

**Dependencies satisfied:** Setup flow knows which framework to configure.

### Phase 4: Project Setup Flow
Depends on Phase 2 (auth) and Phase 3 (framework detection):
- Setup modal UI
- Webflow site selection (via CLI or API)
- Mount path configuration (read site mount path, write to framework config)
- `webflow cloud init` execution
- Connection state persistence

**Dependencies satisfied:** Project is connected to Webflow Cloud.

### Phase 5: Deploy + Connected State
Depends on Phase 4 (project must be connected):
- Deploy button / trigger via `webflow cloud deploy`
- Connected state dropdown (dashboard link, disconnect, switch account)
- Toolbar icon state (connected indicator)
- Post-deploy UX (toast + dashboard link, since no status polling)

**Dependencies satisfied:** Full deployment workflow operational.

## Scalability Considerations

| Concern | Current Scale | Notes |
|---------|--------------|-------|
| Bundle size | Single file, <50KB target | Inline everything. No external deps beyond React. |
| CLI command latency | Individual commands ~1-5s | Use optimistic UI updates. Show loading states. |
| Multiple projects | One project per Ship Studio workspace | State resets on `project.path` change via useEffect dependency. |
| Framework config writes | Editing `next.config.js` or `astro.config.mjs` | Must be idempotent. Check if basePath already set before writing. |

## Sources

- Direct analysis of `plugin-vercel/src/index.tsx` (production code, ~1680 lines)
- Direct analysis of `plugin-vercel/vite.config.ts` (build configuration)
- Direct analysis of `plugin-vercel/plugin.json` (manifest format)
- `.planning/PROJECT.md` (project requirements and constraints)

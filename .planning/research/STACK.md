# Technology Stack

**Project:** Webflow Cloud Plugin for Ship Studio
**Researched:** 2026-03-08

## Recommended Stack

### Core Framework (Mandated by Ship Studio Plugin System)

| Technology | Version | Purpose | Why |
|------------|---------|---------|-----|
| React | ^19.0.0 | UI components | Mandated. Host-provided via `window.__SHIPSTUDIO_REACT__` — must NOT be bundled. Used as peerDependency only. |
| TypeScript | ^5.6.0 | Type safety | Match plugin-starter/plugin-vercel. Use 5.x stable (5.9.3), NOT 6.0 RC — avoid bleeding edge in a constrained plugin environment. |
| Vite | ^6.0.0 | Build toolchain | Match plugin-starter/plugin-vercel. Use Vite 6.x, NOT 7.x — the existing data-URL externalization pattern for React is proven on 6.x and upgrading gains nothing for a single-file library build. |

**Confidence: HIGH** — These versions are directly observed in the sibling plugin-vercel (package.json) and plugin-starter template. Do not deviate.

### External CLIs (Runtime Dependencies via shell.exec)

| Technology | Install Method | Purpose | Why |
|------------|---------------|---------|-----|
| `@webflow/webflow-cli` | `npm install -g @webflow/webflow-cli` | Auth, cloud init, cloud deploy | The only interface to Webflow Cloud deployments. No REST API exists for deployment management. CLI provides `webflow auth login`, `webflow cloud init`, `webflow cloud deploy`. |
| `git` | System install | Branch detection, repo status | Already available — Ship Studio is a git-based IDE. Used for GitHub repo validation. |

**Confidence: HIGH** — Verified via [Webflow CLI Command Reference](https://developers.webflow.com/cli/command-reference) and [Webflow Cloud Getting Started](https://developers.webflow.com/webflow-cloud/getting-started).

### Webflow Data API (Optional — Site Listing)

| Technology | Version | Purpose | Why |
|------------|---------|---------|-----|
| `webflow-api` | ^3.2.2 | List user's Webflow sites for site selection | Better UX than manual site ID entry. However, **DO NOT bundle this** — Ship Studio plugins cannot make network requests directly. Use `shell.exec('curl', ...)` or `shell.exec('npx', ...)` instead. |

**Important constraint:** Ship Studio plugins run in a Tauri webview with no direct network access. All HTTP requests must go through `shell.exec()`. The `webflow-api` SDK cannot be used directly in plugin code. Instead, call the Webflow Sites API via curl:

```bash
curl -s -H "Authorization: Bearer $TOKEN" https://api.webflow.com/v2/sites
```

Or parse site info from CLI output if available.

**Confidence: MEDIUM** — The API exists and works, but the integration path (curl via shell.exec) needs validation during implementation. The CLI may provide site listing via `webflow cloud init` interactive mode that could be parsed instead.

### Dev Dependencies

| Library | Version | Purpose | Why |
|---------|---------|---------|-----|
| `@types/react` | ^19.0.0 | React type definitions | Match plugin-starter. Required for TypeScript JSX compilation. |

**Confidence: HIGH** — Directly observed in plugin-vercel package.json.

### Supporting Libraries

| Library | Version | Purpose | When to Use |
|---------|---------|---------|-------------|
| None | — | — | The plugin should have ZERO runtime dependencies beyond React (provided by host). All functionality comes from shell.exec() calls to the Webflow CLI. This matches plugin-vercel which also has zero runtime deps. |

**Confidence: HIGH** — The Vercel plugin demonstrates that a full deployment integration plugin works with zero bundled dependencies.

## Build Configuration

### vite.config.ts (Copy from plugin-starter verbatim)

The Vite config must:
1. Output ES module format (`formats: ['es']`)
2. Produce a single `dist/index.js` file
3. Externalize `react`, `react-dom`, `react/jsx-runtime`
4. Rewrite React imports to `data:text/javascript,` URLs pointing to `window.__SHIPSTUDIO_REACT__`
5. Disable minification (`minify: false`)
6. Clean output directory (`emptyOutDir: true`)

This is a proven pattern — copy directly from plugin-starter's `vite.config.ts`. Do not modify.

### tsconfig.json

```json
{
  "compilerOptions": {
    "target": "ES2020",
    "module": "ESNext",
    "moduleResolution": "bundler",
    "jsx": "react-jsx",
    "strict": true,
    "esModuleInterop": true,
    "skipLibCheck": true,
    "outDir": "dist"
  },
  "include": ["src"]
}
```

Matches plugin-vercel exactly. No `declaration: true` — plugins are not libraries.

### plugin.json

```json
{
  "id": "webflow-cloud",
  "name": "Webflow Cloud",
  "version": "0.1.0",
  "description": "Deploy to Webflow Cloud directly from Ship Studio",
  "slots": ["toolbar"],
  "author": "Ship Studio",
  "repository": "",
  "min_app_version": "0.3.53",
  "icon": "",
  "required_commands": [],
  "api_version": 1
}
```

No `required_commands` needed — the plugin uses `shell.exec()` for all CLI operations, not Tauri commands. This matches plugin-vercel's approach.

## Alternatives Considered

| Category | Recommended | Alternative | Why Not |
|----------|-------------|-------------|---------|
| Build tool | Vite 6.x | Vite 7.x | Breaking change risk. The React externalization via data-URLs is delicate. Plugin-starter uses 6.x. Match it. |
| TypeScript | 5.x stable | 6.0 RC | 6.0 RC released 2026-03-06, two days ago. Never use an RC in production. 5.9.3 is stable. |
| HTTP client | `shell.exec('curl', ...)` | `webflow-api` SDK | Plugins cannot make direct network requests (Tauri webview constraint). Must go through shell. |
| State management | React useState + useEffect | Zustand, Jotai, etc. | Plugin-vercel manages complex state (auth, project linking, deployment) with plain React hooks in a single file. No state library needed for this scope. |
| CSS approach | CSS injection + host classes | Tailwind, CSS Modules | Plugin compiles to single JS file. Tailwind adds build complexity. CSS injection pattern (string template in JS) is proven in plugin-vercel. Host provides `toolbar-icon-btn`, `btn-primary`, `btn-secondary` classes. |
| Component library | None (hand-written) | shadcn, Radix | Cannot bundle UI libraries. Single-file constraint. Plugin-vercel builds all UI (modals, dropdowns, forms) inline with ~400 lines of CSS. |
| API access | curl via shell.exec | webflow-api npm package | Network restriction. The SDK expects to run in a Node.js or browser context with fetch. Plugin runs in a sandboxed Tauri webview. |

## Architecture Pattern (from plugin-vercel)

The Vercel plugin establishes the canonical pattern for deployment plugins:

1. **Single file**: Everything in `src/index.tsx` — CSS string, types, hooks, components, exports
2. **CSS injection**: CSS defined as template literal, injected via `useEffect` into `document.head`
3. **Plugin context**: Access `shell`, `storage`, `actions`, `project`, `theme` via `usePluginContext()`
4. **State machine**: Component manages states like `checking`, `not-installed`, `not-authenticated`, `not-linked`, `ready`, `deploying`
5. **CLI wrapper**: All operations via `shell.exec('command', ['args'])`
6. **Per-project storage**: Connection state (linked site, account) persisted via `storage.read()`/`storage.write()`

Follow this pattern exactly. Do not introduce new architectural ideas.

## Webflow-Specific CLI Commands

Commands the plugin will invoke via `shell.exec()`:

| Command | Purpose | Interactive? |
|---------|---------|-------------|
| `webflow --version` | Check CLI installation | No |
| `webflow auth login` | Authenticate (opens browser OAuth) | Yes — opens browser |
| `webflow auth status` | Check if authenticated | No |
| `webflow cloud init` | Initialize project for Webflow Cloud | Yes — framework, mount path, site selection prompts |
| `webflow cloud deploy` | Deploy to Webflow Cloud | Partially — may prompt for env/mount |
| `webflow cloud deploy -e production -m /path --auto-publish` | Non-interactive deploy | No |

**Key flag:** `--no-input` (added in CLI v1.8.50, Dec 2025) disables all interactive prompts. Use for automated/CI-style calls.

## Installation

```bash
# Initialize project
npm init -y

# Core dev dependencies (matches plugin-starter exactly)
npm install -D vite@^6.0.0 typescript@^5.6.0 @types/react@^19.0.0

# Peer dependency declaration only (NOT installed — provided by host)
# Add to package.json: "peerDependencies": { "react": "^19.0.0" }
```

No runtime dependencies to install. The plugin is a pure React component that calls CLIs via shell.

## File Structure

```
plugin-webflow-cloud/
  .planning/           # Planning docs (not shipped)
  dist/
    index.js           # Built bundle (MUST be committed to repo)
  src/
    index.tsx          # Single source file (all code here)
  .gitignore           # dist/ must NOT be in .gitignore
  package.json
  plugin.json          # Ship Studio manifest
  tsconfig.json
  vite.config.ts
```

Single-file architecture. Do not create multiple source files unless complexity genuinely demands it — plugin-vercel handles auth, project linking, deployment status, modals, dropdowns, and settings all in one ~1400-line file.

## Sources

- [Webflow CLI Command Reference](https://developers.webflow.com/cli/command-reference) — CLI commands and flags (MEDIUM confidence, fetched successfully)
- [Webflow Cloud Getting Started](https://developers.webflow.com/webflow-cloud/getting-started) — Setup flow, prerequisites (MEDIUM confidence, fetched successfully)
- [Webflow Cloud Deployments](https://developers.webflow.com/webflow-cloud/deployments) — Deploy process, no status API confirmed (MEDIUM confidence, fetched successfully)
- [Webflow Cloud Configuration](https://developers.webflow.com/webflow-cloud/environment/configuration) — webflow.json, mount paths, basePath (MEDIUM confidence, fetched successfully)
- [@webflow/webflow-cli on npm](https://www.npmjs.com/package/@webflow/webflow-cli) — Package info (HIGH confidence)
- [webflow-api on npm](https://www.npmjs.com/package/webflow-api) — v3.2.2, sites.list() (MEDIUM confidence)
- [Webflow CLI Changelog v1.8.50](https://developers.webflow.com/cli/changelog/2025-12-10-cli) — --no-input flag (MEDIUM confidence)
- plugin-vercel source code — Direct inspection of sibling plugin (HIGH confidence)
- plugin-starter CLAUDE.md — Plugin architecture guide (HIGH confidence)

# Phase 1: Plugin Skeleton - Research

**Researched:** 2026-03-08
**Domain:** Ship Studio plugin development (React toolbar component, Vite build, CSS injection)
**Confidence:** HIGH

## Summary

Phase 1 builds a Ship Studio plugin that loads via dynamic import, renders a Webflow-branded toolbar button with five visual states (loading, not-installed, not-authenticated, not-linked, connected), injects scoped CSS, and accesses the host context API. No actual CLI/auth/setup logic -- all action buttons are placeholder-only.

The reference implementations (plugin-vercel and plugin-starter) provide a complete, proven pattern. The Webflow plugin follows the exact same architecture: single `src/index.tsx` file, Vite lib-mode build with React externalized via `data:` URL paths, CSS injected as a `<style>` element on mount, and module exports (`name`, `slots`, `onActivate`, `onDeactivate`). The Vercel plugin is 1682 lines of production code demonstrating every pattern needed.

**Primary recommendation:** Clone the plugin-starter structure verbatim (package.json, vite.config.ts, tsconfig.json, plugin.json), then implement the toolbar component following the Vercel plugin's state-driven rendering pattern with early returns for each state.

<user_constraints>

## User Constraints (from CONTEXT.md)

### Locked Decisions
- Toolbar button states: Same Webflow icon in all states, differentiated by color/opacity
  - **Loading**: Muted/gray icon with subtle pulse animation
  - **Not installed**: Gray icon with small orange warning badge
  - **Not authenticated**: Plain gray icon, no badge
  - **Not linked**: Normal color icon
  - **Connected**: Normal color icon with small green dot overlay (bottom-right)
- Icon + color shifts approach -- no text labels on the button itself
- Tooltips on hover to show current state text
- Button interaction: Loading=disabled, Not installed=modal (CLI install), Not authenticated=modal (login), Not linked=modal (setup), Connected=dropdown menu
- Phase 1 placeholder behavior: Modals/dropdown render with real layout + placeholder content, action buttons disabled/grayed-out
- Branding: Real Webflow icon SVG, follow Vercel plugin's branding pattern exactly (`webflow-*` class prefix)

### Claude's Discretion
- File structure: single-file vs multi-file -- whatever works best for maintainability
- Exact CSS values (spacing, border-radius, shadows) -- match Vercel plugin's conventions
- Tooltip implementation approach
- Loading animation specifics

### Deferred Ideas (OUT OF SCOPE)
None -- discussion stayed within phase scope

</user_constraints>

<phase_requirements>

## Phase Requirements

| ID | Description | Research Support |
|----|-------------|-----------------|
| INFRA-01 | Plugin builds to single `dist/index.js` via Vite with host React externalization | Vite config pattern fully documented from plugin-vercel/plugin-starter; data: URL externalization proven |
| INFRA-02 | Plugin uses Ship Studio plugin context API (shell.exec, openTerminal, showToast, openUrl) | Context access pattern documented: `window.__SHIPSTUDIO_PLUGIN_CONTEXT__` or `usePluginContext()` hook; full PluginContext interface extracted |
| INFRA-03 | CSS is scoped with `webflow-*` class prefix and injected/cleaned up on mount/unmount | CSS injection pattern: create `<style>` element on mount, remove on cleanup; `data-*` attribute for identification; all classes prefixed |
| UI-01 | Toolbar button displays contextual states: loading, not-installed, not-authenticated, not-linked, connected | State-driven rendering with early returns per state; visual differentiation via icon color/opacity + badge overlays |

</phase_requirements>

## Standard Stack

### Core
| Library | Version | Purpose | Why Standard |
|---------|---------|---------|--------------|
| Vite | ^6.0.0 | Build tool | All Ship Studio plugins use Vite lib mode; matches plugin-vercel exactly |
| TypeScript | ^5.6.0 | Type safety | Matches plugin-vercel; tsconfig with `jsx: react-jsx`, `moduleResolution: bundler` |
| React | ^19.0.0 (peer) | UI rendering | Host-provided via window globals; NOT bundled |
| @types/react | ^19.0.0 (dev) | React type definitions | TypeScript support for JSX |

### Supporting
No additional libraries needed. The plugin is self-contained.

### Alternatives Considered
| Instead of | Could Use | Tradeoff |
|------------|-----------|----------|
| Single index.tsx | Multi-file structure | Single file matches Vercel pattern; for Phase 1 complexity (~500-700 lines), single file is manageable. Multi-file can be introduced in later phases if needed |
| Inline CSS string | CSS file import | Inline CSS string is the established pattern; Vite would need extra config for CSS extraction into the same JS bundle |

**Installation:**
```bash
npm init -y
npm install --save-dev vite typescript @types/react
```

Then manually set `package.json` fields (`name`, `type: "module"`, `scripts`, `peerDependencies`).

## Architecture Patterns

### Recommended Project Structure
```
plugin-webflow-cloud/
  .gitignore           # node_modules/
  package.json         # @shipstudio/plugin-webflow-cloud
  plugin.json          # Plugin metadata (id, name, slots)
  tsconfig.json        # ES2020, ESNext, react-jsx
  vite.config.ts       # Lib mode + React externalization
  src/
    index.tsx          # All plugin code (CSS, components, exports)
  dist/
    index.js           # Build output (committed to git)
```

### Pattern 1: React Externalization via data: URLs
**What:** React imports are rewritten to `data:text/javascript,...` URLs that re-export from `window.__SHIPSTUDIO_REACT__` globals. This prevents bundling a separate React instance (which breaks hooks).
**When to use:** Always -- required for all Ship Studio plugins.
**Example:**
```typescript
// vite.config.ts — from plugin-starter (reference implementation)
const reactDataUrl = `data:text/javascript,export default window.__SHIPSTUDIO_REACT__;export const useState=window.__SHIPSTUDIO_REACT__.useState;export const useEffect=window.__SHIPSTUDIO_REACT__.useEffect;export const useCallback=window.__SHIPSTUDIO_REACT__.useCallback;export const useMemo=window.__SHIPSTUDIO_REACT__.useMemo;export const useRef=window.__SHIPSTUDIO_REACT__.useRef;export const useContext=window.__SHIPSTUDIO_REACT__.useContext;export const createElement=window.__SHIPSTUDIO_REACT__.createElement;export const Fragment=window.__SHIPSTUDIO_REACT__.Fragment;`;

const jsxRuntimeDataUrl = `data:text/javascript,export const jsx=window.__SHIPSTUDIO_REACT__.createElement;export const jsxs=window.__SHIPSTUDIO_REACT__.createElement;export const Fragment=window.__SHIPSTUDIO_REACT__.Fragment;`;

const reactDomDataUrl = `data:text/javascript,export default window.__SHIPSTUDIO_REACT_DOM__`;
```

### Pattern 2: Plugin Context Access
**What:** Two patterns exist in the codebase for accessing the plugin context.
**Vercel pattern (simpler):** Direct access via `window.__SHIPSTUDIO_PLUGIN_CONTEXT__`
**Starter pattern (richer):** `usePluginContext()` hook via `window.__SHIPSTUDIO_PLUGIN_CONTEXT_REF__` + `React.useContext`

**Recommendation:** Use the starter plugin's `usePluginContext()` hook pattern -- it provides more APIs (storage, invoke, theme) and is the documented recommended approach.

```typescript
// Source: plugin-starter/src/index.tsx
function usePluginContext(): PluginContextValue {
  const React = (window as any).__SHIPSTUDIO_REACT__;
  const CtxRef = (window as any).__SHIPSTUDIO_PLUGIN_CONTEXT_REF__;
  if (CtxRef && React?.useContext) {
    const ctx = React.useContext(CtxRef) as PluginContextValue | null;
    if (ctx) return ctx;
  }
  throw new Error('Plugin context not available.');
}
```

### Pattern 3: CSS Injection on Mount
**What:** CSS is stored as a template literal string, injected into `document.head` as a `<style>` element on component mount, and removed on unmount.
**Example:**
```typescript
// Vercel pattern — uses data attribute for identification
useEffect(() => {
  const style = document.createElement('style');
  style.setAttribute('data-webflow-plugin', 'true');
  style.textContent = WEBFLOW_CSS;
  document.head.appendChild(style);
  return () => { style.remove(); };
}, []);
```

### Pattern 4: Module Exports
**What:** Ship Studio plugin loader expects specific named exports.
```typescript
export const name = 'Webflow Cloud';

export const slots = {
  toolbar: WebflowToolbar,  // The toolbar component
};

export function onActivate() {
  console.log('[webflow-cloud] Plugin activated');
}

export function onDeactivate() {
  console.log('[webflow-cloud] Plugin deactivated');
}
```

### Pattern 5: State-Driven Toolbar Rendering
**What:** The toolbar component uses sequential early returns based on state, each rendering a different button variant.
**Source:** plugin-vercel/src/index.tsx lines 900-1220
```typescript
function WebflowToolbar() {
  const [state, setState] = useState<WebflowState>('loading');

  // Early return: loading
  if (state === 'loading') {
    return <button className="toolbar-icon-btn" disabled>...</button>;
  }
  // Early return: not-installed
  if (state === 'not-installed') {
    return <button className="toolbar-icon-btn" onClick={...}>...</button>;
  }
  // ... etc for each state
}
```

### Pattern 6: Plugin JSON Metadata
```json
{
  "id": "webflow-cloud",
  "name": "Webflow Cloud",
  "version": "0.1.0",
  "description": "Connect and deploy to Webflow Cloud from Ship Studio",
  "author": "Ship Studio",
  "slots": ["toolbar"]
}
```

### Anti-Patterns to Avoid
- **Bundling React:** Never import React as a direct dependency. Always externalize via data: URLs. Bundling React breaks hooks because two React instances exist.
- **Using CSS modules or Tailwind:** The plugin runs inside the host app. CSS must be a plain string injected into `<head>`. No build-time CSS processing.
- **Importing from @shipstudio/plugin-sdk:** The SDK is not a build dependency. Inline the `usePluginContext()` hook pattern directly in the source file.
- **Using `window.__SHIPSTUDIO_PLUGIN_CONTEXT__`** (Vercel's simpler pattern) when the richer context (with storage, theme, invoke) is needed. Use `__SHIPSTUDIO_PLUGIN_CONTEXT_REF__` + `useContext` instead.

## Don't Hand-Roll

| Problem | Don't Build | Use Instead | Why |
|---------|-------------|-------------|-----|
| React externalization | Custom rollup plugin | data: URL paths in vite.config.ts | Proven pattern, handles jsx-runtime correctly |
| CSS scoping | Shadow DOM or CSS modules | `webflow-*` class prefix convention | Matches host app expectations, all other plugins use this |
| Plugin context access | Direct window global reads | `usePluginContext()` hook from starter template | Type-safe, consistent with SDK patterns |
| Modal overlay | Custom portal system | Simple fixed-position div with overlay | Vercel plugin proves this works, no portals needed |
| Dropdown positioning | Popper.js or floating-ui | CSS `position: absolute` relative to button container | Simple positioning is sufficient for toolbar dropdowns |

**Key insight:** Every infrastructure problem in this phase has an established solution in the existing plugins. Zero custom solutions are needed.

## Common Pitfalls

### Pitfall 1: Bundling React
**What goes wrong:** Plugin breaks with "Invalid hook call" errors.
**Why it happens:** Vite bundles React as a dependency instead of externalizing it, creating two React instances.
**How to avoid:** Ensure `rollupOptions.external` includes `['react', 'react-dom', 'react/jsx-runtime']` AND `output.paths` maps each to the correct `data:` URL.
**Warning signs:** `dist/index.js` is larger than ~50KB; contains React source code.

### Pitfall 2: Missing jsx-runtime Externalization
**What goes wrong:** Build succeeds but plugin fails at runtime with import errors.
**Why it happens:** `react/jsx-runtime` is not listed in externals, so Vite tries to resolve it.
**How to avoid:** Always include `'react/jsx-runtime'` in the external array and provide its data: URL path.
**Warning signs:** Build warnings about unresolved imports.

### Pitfall 3: CSS Class Collisions
**What goes wrong:** Plugin styles leak into the host app or vice versa.
**Why it happens:** Generic class names like `.button` or `.modal` conflict with host styles.
**How to avoid:** Prefix ALL custom classes with `webflow-` (e.g., `webflow-button`, `webflow-modal`). Leverage host CSS variables (e.g., `var(--bg-primary)`) for theming.
**Warning signs:** Visual glitches in other parts of the UI when plugin loads.

### Pitfall 4: CSS Not Cleaned Up on Unmount
**What goes wrong:** Stale styles remain after plugin deactivation.
**Why it happens:** useEffect cleanup function not implemented or style element reference lost.
**How to avoid:** Store reference to the style element and remove it in the cleanup return.
**Warning signs:** Styles persist after plugin toggle off/on.

### Pitfall 5: Forgetting Host CSS Classes
**What goes wrong:** Toolbar button doesn't match the visual style of other toolbar buttons.
**Why it happens:** Not using the host's `toolbar-icon-btn` CSS class on the button element.
**How to avoid:** Always include `className="toolbar-icon-btn"` on toolbar buttons. This provides base styling (padding, hover effects, etc.) from the host app.
**Warning signs:** Button looks visually different from adjacent toolbar items.

### Pitfall 6: Context Access Pattern Mismatch
**What goes wrong:** `usePluginContext()` returns null or throws.
**Why it happens:** Using the wrong window global or calling before host has initialized.
**How to avoid:** Use `__SHIPSTUDIO_PLUGIN_CONTEXT_REF__` with `React.useContext()` (not the direct `__SHIPSTUDIO_PLUGIN_CONTEXT__` global). The context ref is the React context provider pattern.
**Warning signs:** Error on first render, works on hot-reload.

## Code Examples

### Webflow Icon SVG (from Simple Icons / Font Awesome)
```typescript
// Source: https://fontawesomeicons.com/svg/icons/webflow (Simple Icons)
// viewBox 0 0 24 24, fill-based icon
function WebflowIcon() {
  return (
    <svg width="14" height="14" viewBox="0 0 24 24" fill="currentColor">
      <path d="M17.802 8.56s-1.946 6.103-2.105 6.607a4778.8 4778.8 0 0 0-1.484-11.473c-3.316 0-5.089 2.36-6.026 4.851l-2.565 6.637c-.015-.476-.36-6.565-.36-6.565-.204-3.052-3-4.91-5.262-4.91l2.739 16.6c3.474-.015 5.347-2.361 6.328-4.852 0 0 2.09-5.398 2.176-5.643.015.23 1.5 10.494 1.5 10.494 3.488 0 5.362-2.202 6.37-4.606L24 3.708c-3.445 0-5.261 2.346-6.198 4.851Z" />
    </svg>
  );
}
```

### Status Badge Overlay (for not-installed state)
```typescript
// Orange warning badge, positioned bottom-right of icon
function WarningBadge() {
  return (
    <span style={{
      position: 'absolute',
      bottom: 2,
      right: 2,
      width: 6,
      height: 6,
      borderRadius: '50%',
      background: '#f97316', // orange-500
      border: '1px solid var(--bg-primary)',
    }} />
  );
}
```

### Green Connected Dot (for connected state)
```typescript
// Green dot overlay, bottom-right of icon
function ConnectedDot() {
  return (
    <span style={{
      position: 'absolute',
      bottom: 2,
      right: 2,
      width: 6,
      height: 6,
      borderRadius: '50%',
      background: '#22c55e', // green-500
      border: '1px solid var(--bg-primary)',
    }} />
  );
}
```

### Pulse Animation for Loading State
```css
@keyframes webflow-pulse {
  0%, 100% { opacity: 0.4; }
  50% { opacity: 0.7; }
}

.webflow-button-loading svg {
  opacity: 0.4;
  animation: webflow-pulse 2s ease-in-out infinite;
}
```

### Complete Toolbar State Skeleton
```typescript
type WebflowState = 'loading' | 'not-installed' | 'not-authenticated' | 'not-linked' | 'connected';

function WebflowToolbar() {
  const [state, setState] = useState<WebflowState>('loading');
  const [showModal, setShowModal] = useState(false);
  const [showDropdown, setShowDropdown] = useState(false);

  // Inject CSS
  useEffect(() => {
    const style = document.createElement('style');
    style.setAttribute('data-webflow-plugin', 'true');
    style.textContent = WEBFLOW_CSS;
    document.head.appendChild(style);
    return () => { style.remove(); };
  }, []);

  // Simulate state check on mount (Phase 1: just show loading briefly, then settle)
  useEffect(() => {
    // In Phase 1, simulate by setting a default state after brief loading
    const timer = setTimeout(() => setState('not-installed'), 500);
    return () => clearTimeout(timer);
  }, []);

  // Loading
  if (state === 'loading') {
    return (
      <button className="toolbar-icon-btn webflow-button webflow-button-loading" disabled title="Checking Webflow status...">
        <WebflowIcon />
      </button>
    );
  }

  // Not installed
  if (state === 'not-installed') {
    return (
      <>
        <button
          className="toolbar-icon-btn webflow-button webflow-button-not-installed"
          onClick={() => setShowModal(true)}
          title="Webflow CLI not installed"
          style={{ position: 'relative' }}
        >
          <WebflowIcon />
          <WarningBadge />
        </button>
        {showModal && <InstallModal onClose={() => setShowModal(false)} />}
      </>
    );
  }

  // ... etc for each state
}
```

### Modal Pattern (from Vercel plugin)
```typescript
function PlaceholderModal({ title, children, onClose }: { title: string; children: React.ReactNode; onClose: () => void }) {
  useEffect(() => {
    const handler = (e: KeyboardEvent) => { if (e.key === 'Escape') onClose(); };
    window.addEventListener('keydown', handler);
    return () => window.removeEventListener('keydown', handler);
  }, [onClose]);

  return (
    <div className="modal-overlay" onClick={onClose}>
      <div className="modal webflow-modal" onClick={(e) => e.stopPropagation()}>
        <h3>{title}</h3>
        {children}
        <div className="modal-actions">
          <button onClick={onClose}>Close</button>
        </div>
      </div>
    </div>
  );
}
```
Note: `modal-overlay`, `modal`, `modal-actions`, and `btn-primary` are host-provided CSS classes (confirmed by Vercel plugin usage).

### Dropdown Pattern (from Vercel plugin)
```typescript
// Hover-activated dropdown positioned below button
<div
  className="webflow-button-container"
  onMouseEnter={() => setShowDropdown(true)}
  onMouseLeave={() => setShowDropdown(false)}
>
  <button className="toolbar-icon-btn webflow-button webflow-connected" style={{ position: 'relative' }}>
    <WebflowIcon />
    <ConnectedDot />
  </button>
  {showDropdown && (
    <div className="webflow-dropdown">
      <div className="webflow-dropdown-inner">
        {/* Menu items */}
      </div>
    </div>
  )}
</div>
```

## State of the Art

| Old Approach | Current Approach | When Changed | Impact |
|--------------|------------------|--------------|--------|
| @shipstudio/plugin-sdk package | Inline usePluginContext() from window globals | Current (all plugins) | No build dependency on SDK |
| window.__SHIPSTUDIO_PLUGIN_CONTEXT__ direct | __SHIPSTUDIO_PLUGIN_CONTEXT_REF__ + useContext | Current (starter template) | Richer API: storage, theme, invoke |
| Vite 5 | Vite 6 | 2024 | All plugins use ^6.0.0 |

**Deprecated/outdated:**
- Direct `__SHIPSTUDIO_PLUGIN_CONTEXT__` global (Vercel plugin's older approach) -- works but provides fewer APIs than the context ref pattern

## Open Questions

1. **Which context access pattern to use?**
   - Vercel uses `window.__SHIPSTUDIO_PLUGIN_CONTEXT__` (simpler, fewer APIs)
   - Starter uses `window.__SHIPSTUDIO_PLUGIN_CONTEXT_REF__` + `useContext` (richer, includes storage/theme/invoke)
   - Recommendation: Use the starter pattern since Phase 1 needs `storage` for later persistence and `theme` for consistent styling. Both patterns work.

2. **Phase 1 default state for testing**
   - Phase 1 has no real CLI detection, so the state machine needs a way to cycle through states for visual verification
   - Recommendation: Default to `not-installed` state after a brief loading period. Include a dev-only mechanism (e.g., clicking with a modifier key, or a keyboard shortcut) to cycle through all states for testing.

## Validation Architecture

### Test Framework
| Property | Value |
|----------|-------|
| Framework | Manual visual testing (toolbar plugin with no testable logic) |
| Config file | none |
| Quick run command | `npm run build` (verifies build succeeds) |
| Full suite command | `npm run build && ls -la dist/index.js` (verifies output exists) |

### Phase Requirements - Test Map
| Req ID | Behavior | Test Type | Automated Command | File Exists? |
|--------|----------|-----------|-------------------|-------------|
| INFRA-01 | Builds to single dist/index.js | smoke | `npm run build && test -f dist/index.js` | Wave 0 |
| INFRA-02 | Uses Ship Studio context API | manual-only | Load plugin in Ship Studio, verify no errors | N/A |
| INFRA-03 | CSS injected with webflow-* prefix, cleaned on unmount | manual-only | Inspect DOM in Ship Studio DevTools | N/A |
| UI-01 | Toolbar shows 5 contextual states | manual-only | Load plugin, cycle through states visually | N/A |

**Manual-only justification:** This is a UI plugin that renders inside a host application (Ship Studio). The toolbar button, CSS injection, and state rendering can only be verified by loading the plugin in the actual host environment. Unit tests would require mocking the entire Ship Studio runtime (window globals, React context, DOM) which provides low value for Phase 1's scope.

### Sampling Rate
- **Per task commit:** `npm run build` (build must succeed)
- **Per wave merge:** `npm run build && test -f dist/index.js && wc -c < dist/index.js` (verify output size is reasonable)
- **Phase gate:** Load in Ship Studio, verify all 5 states render correctly

### Wave 0 Gaps
- [ ] `package.json` with build script -- needed before any build verification
- [ ] `vite.config.ts` -- needed for build to work
- [ ] `tsconfig.json` -- needed for TypeScript compilation

## Sources

### Primary (HIGH confidence)
- plugin-vercel/src/index.tsx -- Full reference implementation (1682 lines), CSS injection, state-driven toolbar, modal/dropdown patterns, context access
- plugin-starter/src/index.tsx -- Plugin starter template, usePluginContext() hook, useInjectStyles pattern, full PluginContextValue interface
- plugin-vercel/vite.config.ts -- Vite lib mode config with React externalization
- plugin-starter/vite.config.ts -- Same pattern with clearer variable naming
- plugin-vercel/package.json -- Package dependencies and scripts
- plugin-vercel/plugin.json -- Plugin metadata format

### Secondary (MEDIUM confidence)
- [Font Awesome Icons - Webflow SVG](https://fontawesomeicons.com/svg/icons/webflow) -- Webflow icon SVG path data (Simple Icons source)
- [Tabler Icons - brand-webflow](https://tabler.io/icons/icon/brand-webflow) -- Alternative Webflow icon (stroke-based)

### Tertiary (LOW confidence)
- None

## Metadata

**Confidence breakdown:**
- Standard stack: HIGH - Directly extracted from working reference plugins in the same monorepo
- Architecture: HIGH - All patterns copied from production plugins (plugin-vercel, plugin-starter)
- Pitfalls: HIGH - Identified from actual code patterns and React externalization requirements
- Webflow SVG icon: MEDIUM - Sourced from Simple Icons via Font Awesome; should match official branding but not verified against Webflow's brand guidelines

**Research date:** 2026-03-08
**Valid until:** 2026-04-08 (stable -- Ship Studio plugin API is internal and changes infrequently)

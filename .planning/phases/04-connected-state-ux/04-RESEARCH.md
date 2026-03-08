# Phase 4: Connected State UX - Research

**Researched:** 2026-03-08
**Domain:** React component UI, state management, plugin context API
**Confidence:** HIGH

## Summary

Phase 4 replaces the placeholder `ConnectedDropdown` component (line 1444) with a fully functional connected-state dropdown. The work is entirely within the existing single-file architecture (`src/index.tsx`) using established patterns: CSS classes (`webflow-dropdown-*`), plugin context APIs (`actions.openUrl`, `actions.showToast`, `storage.write`), and the `useWebflowStatus` hook state machine.

The main engineering tasks are: (1) capturing dashboard URL and site domain during the cloud init flow in `ConnectStep`, (2) storing them in `storage` for the connected state to consume, (3) implementing the new dropdown layout with clickable site URL, dashboard link, disconnect, and logout, and (4) implementing disconnect logic that cleans up `webflow.json` and cached storage while preserving auth tokens.

**Primary recommendation:** Extend `storage.write()` calls to include `dashboardUrl` and `siteDomain` fields captured during ConnectStep, then rewrite ConnectedDropdown to consume these from storage via the hook.

<user_constraints>
## User Constraints (from CONTEXT.md)

### Locked Decisions
- Two links: "Open Dashboard" (Webflow Cloud project page) and the live site URL (clickable mount path URL at top of dropdown)
- Dashboard URL extracted from `webflow cloud init` output during setup -- stored for later use
- If dashboard URL can't be extracted: show "Open Dashboard" button but disabled with tooltip "Dashboard URL not available"
- Links open in system browser via `actions.openUrl()` -- one click to get there
- Site domain extracted from `webflow cloud init` output during setup -- stored alongside dashboard URL
- Displayed as clickable link at top of dropdown (e.g., `mysite.webflow.io/app`) -- clicking opens live site in browser
- The clickable URL replaces a separate "Open Live Site" button -- the URL display IS the live site link
- If domain unavailable: show mount path only (e.g., `/app`) -- still useful for knowing the basePath
- Disconnect = reset project link, stay authenticated (transitions to `not-linked` state)
- Cleanup: remove `cloud.projectId` from webflow.json (preserve `cloud.framework`), clear cached state in `storage`
- Leave .env auth tokens intact -- user stays authenticated
- Requires confirmation prompt: "Disconnect from Webflow Cloud? You can reconnect anytime."
- After disconnect: show toast notification "Disconnected from Webflow Cloud"
- Both Disconnect and Log Out actions exist in the connected dropdown -- different purposes
- Disconnect = clear project link, keep auth (-> not-linked); Log Out = clear auth tokens, lose everything (-> not-authenticated)
- Disconnect styled with red text (destructive action via `webflow-dropdown-action` CSS class)
- Log Out styled in normal text -- less destructive since disconnect already exists as the bigger action
- Layout top to bottom: Clickable site URL -> separator -> Open Dashboard -> separator -> Disconnect (red) -> Log Out
- Dropdown closes automatically after any action click

### Claude's Discretion
- Exact confirmation dialog design for disconnect
- How to extract and store dashboard URL and site domain from cloud init
- Toast notification duration and styling
- Disabled state styling for "Open Dashboard" when URL unavailable
- External link icon placement and design

### Deferred Ideas (OUT OF SCOPE)
None -- discussion stayed within phase scope
</user_constraints>

<phase_requirements>
## Phase Requirements

| ID | Description | Research Support |
|----|-------------|-----------------|
| UI-02 | Connected state dropdown shows dashboard link for deployment status monitoring | Dashboard link implementation via `actions.openUrl()`, URL stored in plugin storage during ConnectStep |
| UI-03 | Connected state dropdown shows the site's mount path URL (e.g., `mysite.webflow.io/app`) | Site domain + mount path composed into clickable URL at top of dropdown |
| UI-04 | User can disconnect project and reset to not-linked state | Disconnect cleans `webflow.json` (remove `cloud.projectId`), clears storage, transitions state to `not-linked` |
</phase_requirements>

## Standard Stack

### Core
| Library | Version | Purpose | Why Standard |
|---------|---------|---------|--------------|
| React | ^19.0.0 | UI rendering | Host-provided via `window.__SHIPSTUDIO_REACT__` |
| Vite | ^6.0.0 | Build tooling | Already configured, single-file bundle |

### Supporting
No additional libraries needed. All functionality is achievable with:
- `actions.openUrl(url)` -- opens system browser
- `actions.showToast(message, type)` -- post-action notifications
- `storage.read()` / `storage.write(data)` -- persistent state
- `shell.exec(cmd, args)` -- file manipulation for webflow.json

### Alternatives Considered
None -- this phase uses only existing APIs and patterns.

## Architecture Patterns

### Current Single-File Structure
```
src/
└── index.tsx          # Everything: hooks, components, CSS, exports (~1630 lines)
```

All changes happen within `src/index.tsx`. No new files needed.

### Pattern 1: Storage as Data Bus Between Wizard and Dropdown
**What:** ConnectStep writes `dashboardUrl` and `siteDomain` to storage during cloud init. ConnectedDropdown reads them on render.
**When to use:** Whenever wizard-phase data needs to survive across component lifecycles.

Current storage shape (from codebase):
```typescript
{
  webflowState: 'connected',
  webflowSiteId: 'abc123',
  cachedAt: 1709900000000
}
```

Extended storage shape for Phase 4:
```typescript
{
  webflowState: 'connected',
  webflowSiteId: 'abc123',
  dashboardUrl: 'https://webflow.com/dashboard/sites/abc123' | null,
  siteDomain: 'mysite.webflow.io' | null,
  mountPath: '/app',
  cachedAt: 1709900000000
}
```

### Pattern 2: Extracting Data from webflow.json Post-Init
**What:** After `webflow cloud init` completes, read `webflow.json` to extract cloud-related data.
**When to use:** The `detectConnection()` function (line 1040) already reads webflow.json after init. Extend it.

The `webflow.json` structure after `webflow cloud init` typically contains:
```json
{
  "cloud": {
    "framework": "nextjs",
    "projectId": "proj_xxx",
    "mountPath": "/app"
  }
}
```

Dashboard URL and site domain may NOT be directly in webflow.json. Two approaches:
1. **Parse webflow.json for any domain/URL fields** that `webflow cloud init` may add (check after init)
2. **Construct from known data:** Site domain can be constructed as `{siteName}.webflow.io` if a site name is available, or parsed from .env `WEBFLOW_SITE_URL` if present
3. **Fallback:** Store mount path only; dashboard URL defaults to null (shows disabled state per user decision)

**Recommendation:** In ConnectStep, after `detectConnection()` succeeds, read webflow.json thoroughly and check .env for any URL-like fields. Store whatever is found. The fallback behavior (disabled dashboard, mount-path-only display) is already designed for missing data.

### Pattern 3: Disconnect via JSON Manipulation
**What:** Remove `cloud.projectId` from webflow.json while preserving `cloud.framework`.
**When to use:** Disconnect action.

```typescript
// Read, modify, write webflow.json
const wfResult = await shell.exec('cat', ['webflow.json']);
const config = JSON.parse(wfResult.stdout);
delete config.cloud.projectId;
// Also remove any other cloud-specific fields except framework
const jsonContent = JSON.stringify(config, null, 2);
await shell.exec('sh', ['-c', `cat > webflow.json << 'WEOF'\n${jsonContent}\nWEOF`]);
```

This follows the exact same file-write pattern used in the framework step (line 831).

### Pattern 4: Confirmation Dialog for Destructive Actions
**What:** Simple inline confirmation before disconnect.
**When to use:** Disconnect button click.

Two viable approaches (Claude's discretion):
1. **window.confirm()** -- simplest, native browser dialog, zero CSS needed
2. **Inline state toggle** -- button text changes to "Confirm Disconnect?" on first click, executes on second click, resets after timeout

Recommendation: `window.confirm()` is sufficient and matches the simplicity of this plugin. The confirmation text is locked: "Disconnect from Webflow Cloud? You can reconnect anytime."

### Anti-Patterns to Avoid
- **Don't add new state to useWebflowStatus for URL data:** The hook manages state transitions. URL/domain data is display-only and should come from storage reads, not hook state proliferation.
- **Don't construct URLs with assumptions:** If domain data isn't available from webflow.json or .env, don't guess. Use the fallback paths (disabled dashboard, mount-path-only).
- **Don't clear .env on disconnect:** User decision explicitly says "Leave .env auth tokens intact."

## Don't Hand-Roll

| Problem | Don't Build | Use Instead | Why |
|---------|-------------|-------------|-----|
| Browser URL opening | Custom window.open logic | `actions.openUrl(url)` | Plugin context handles platform differences |
| Toast notifications | Custom notification UI | `actions.showToast(msg, type)` | Consistent with Ship Studio UX |
| Confirmation dialogs | Custom modal component | `window.confirm()` | Simple, zero overhead, sufficient for this use case |
| JSON file read/write | fs APIs | `shell.exec('cat', [...])` + `shell.exec('sh', ['-c', ...])` | Established pattern from Phase 2/3 |

## Common Pitfalls

### Pitfall 1: Race Condition on Disconnect State Transition
**What goes wrong:** Disconnect modifies webflow.json AND clears storage AND changes state. If these happen out of order, `checkStatus()` may re-detect the old state from a file that hasn't been cleaned yet.
**Why it happens:** Async operations complete at different times.
**How to avoid:** Set state to `not-linked` FIRST (via `setState`), then clean up files and storage. The UI updates immediately. Don't call `checkStatus()` after disconnect -- just set the state directly.
**Warning signs:** Flicker between connected and not-linked after disconnect.

### Pitfall 2: ConnectedDropdown Needs Storage Data But Doesn't Have It
**What goes wrong:** The current ConnectedDropdown only receives `siteId` and `onLogout` as props. It needs `dashboardUrl`, `siteDomain`, and `mountPath` too.
**Why it happens:** These props don't exist yet.
**How to avoid:** Either pass additional props from WebflowToolbar (which reads from storage on mount), or have ConnectedDropdown read from storage directly. Props from parent is cleaner since WebflowToolbar already manages state.
**Warning signs:** Undefined/null URLs that should have values.

### Pitfall 3: Disconnect Doesn't Clean Up Enough (or Cleans Too Much)
**What goes wrong:** After disconnect, reconnecting shows stale dashboard URL from old connection; or disconnect removes framework config causing Phase 3 to re-run.
**Why it happens:** Incomplete cleanup specification.
**How to avoid:** Disconnect must: (1) delete `cloud.projectId` from webflow.json, (2) preserve `cloud.framework`, (3) clear `dashboardUrl`, `siteDomain`, `mountPath` from storage, (4) keep .env intact. Explicitly list what stays and what goes.
**Warning signs:** Stale data after reconnecting, or having to redo framework detection.

### Pitfall 4: Storage Shape Migration
**What goes wrong:** Existing cached storage from Phase 2/3 doesn't have `dashboardUrl`/`siteDomain` fields. First load in connected state shows undefined.
**Why it happens:** Storage was written before these fields existed.
**How to avoid:** Always use fallback values when reading: `cached.dashboardUrl || null`. The UI already handles null cases (disabled dashboard, mount-path-only display).

## Code Examples

### ConnectedDropdown Rewrite (Skeleton)
```typescript
function ConnectedDropdown({ siteId, dashboardUrl, siteUrl, mountPath, onDisconnect, onLogout }: {
  siteId: string | null;
  dashboardUrl: string | null;
  siteUrl: string | null;  // e.g., "mysite.webflow.io/app"
  mountPath: string | null;
  onDisconnect: () => void;
  onLogout: () => void;
}) {
  const ctx = usePluginContext();
  const displayUrl = siteUrl || mountPath || 'Connected';

  return (
    <div className="webflow-dropdown">
      <div className="webflow-dropdown-inner">
        {/* Clickable site URL at top */}
        <button
          className="webflow-dropdown-item"
          onClick={() => siteUrl && ctx.actions.openUrl(`https://${siteUrl}`)}
          disabled={!siteUrl}
          title={siteUrl ? `Open ${siteUrl}` : 'Site URL not available'}
        >
          <span>{displayUrl}</span>
          {siteUrl && <ExternalLinkIcon />}
        </button>

        <div className="webflow-dropdown-separator" />

        {/* Open Dashboard */}
        <button
          className="webflow-dropdown-item"
          onClick={() => dashboardUrl && ctx.actions.openUrl(dashboardUrl)}
          disabled={!dashboardUrl}
          title={dashboardUrl ? 'Open Webflow Dashboard' : 'Dashboard URL not available'}
        >
          <ExternalLinkIcon />
          <span>Open Dashboard</span>
        </button>

        <div className="webflow-dropdown-separator" />

        {/* Disconnect (red/destructive) */}
        <button
          className="webflow-dropdown-item webflow-dropdown-action"
          onClick={onDisconnect}
        >
          <DisconnectIcon />
          <span>Disconnect</span>
        </button>

        {/* Log Out (normal styling) */}
        <button
          className="webflow-dropdown-item"
          onClick={onLogout}
        >
          <span>Log Out</span>
        </button>
      </div>
    </div>
  );
}
```

### Disconnect Handler
```typescript
const handleDisconnect = useCallback(async () => {
  const confirmed = window.confirm('Disconnect from Webflow Cloud? You can reconnect anytime.');
  if (!confirmed) return;

  // 1. Remove cloud.projectId from webflow.json (keep cloud.framework)
  try {
    const wfResult = await ctx.shell.exec('cat', ['webflow.json']);
    if (wfResult.exit_code === 0) {
      const config = JSON.parse(wfResult.stdout);
      if (config.cloud) {
        delete config.cloud.projectId;
        delete config.cloud.mountPath;
        // Keep config.cloud.framework
      }
      const jsonContent = JSON.stringify(config, null, 2);
      await ctx.shell.exec('sh', ['-c', `cat > webflow.json << 'WEOF'\n${jsonContent}\nWEOF`]);
    }
  } catch { /* webflow.json missing, nothing to clean */ }

  // 2. Update state immediately
  setState('not-linked');
  setShowDropdown(false);

  // 3. Clear connected-state storage (keep webflowSiteId since auth is preserved)
  await ctx.storage.write({
    webflowState: 'not-linked',
    webflowSiteId: siteId,
    dashboardUrl: null,
    siteDomain: null,
    mountPath: null,
    cachedAt: Date.now(),
  });

  // 4. Toast
  ctx.actions.showToast('Disconnected from Webflow Cloud', 'success');
}, [ctx.shell, ctx.storage, ctx.actions, setState, siteId]);
```

### Data Capture in ConnectStep (Extension)
```typescript
// After detectConnection() succeeds in handleConnect:
if (result.success) {
  // ... existing code ...

  // Extract additional data for connected dropdown
  let dashboardUrl: string | null = null;
  let siteDomain: string | null = null;

  try {
    const wfResult = await shell.exec('cat', ['webflow.json']);
    if (wfResult.exit_code === 0) {
      const config = JSON.parse(wfResult.stdout);
      // Check for any URL/domain fields webflow cloud init may have written
      if (config?.cloud?.siteUrl) siteDomain = config.cloud.siteUrl;
      if (config?.cloud?.dashboardUrl) dashboardUrl = config.cloud.dashboardUrl;
    }
  } catch { /* ignore */ }

  // Also check .env for site URL
  try {
    const envResult = await shell.exec('cat', ['.env']);
    if (envResult.exit_code === 0) {
      const urlMatch = envResult.stdout.match(/WEBFLOW_SITE_URL=(\S+)/);
      if (urlMatch) siteDomain = urlMatch[1];
    }
  } catch { /* ignore */ }

  // Store for ConnectedDropdown consumption
  // (storage.write happens later in checkStatus, but we can augment)
}
```

## State of the Art

| Old Approach | Current Approach | When Changed | Impact |
|--------------|------------------|--------------|--------|
| Placeholder ConnectedDropdown | Functional dropdown with real actions | Phase 4 | Users get actual connected-state UX |
| Only `onLogout` in dropdown | Separate Disconnect + Log Out | Phase 4 | Users can unlink without losing auth |
| No URL display | Clickable site URL + dashboard link | Phase 4 | Quick access to deployed site and dashboard |

## Open Questions

1. **What fields does `webflow cloud init` actually write to webflow.json?**
   - What we know: It writes `cloud.projectId` and `cloud.mountPath` (confirmed from codebase)
   - What's unclear: Whether it writes a site domain or dashboard URL field
   - Recommendation: After cloud init, read webflow.json thoroughly and log all fields. Parse whatever is available. Fallback UI handles missing data gracefully.

2. **Does .env contain a site URL field after cloud init?**
   - What we know: .env contains `WEBFLOW_SITE_API_TOKEN` and `WEBFLOW_SITE_ID`
   - What's unclear: Whether `WEBFLOW_SITE_URL` or similar exists
   - Recommendation: Check for URL-like fields in .env after init. If none, construct from site ID if a pattern exists, otherwise accept null.

3. **Dashboard URL format**
   - What we know: Webflow Cloud dashboard exists at webflow.com
   - What's unclear: Exact URL pattern for a specific project
   - Recommendation: If discoverable from webflow.json fields, use it. Otherwise, could try `https://webflow.com/dashboard/sites/{siteId}` as a reasonable guess, or leave null for disabled state.

## Validation Architecture

### Test Framework
| Property | Value |
|----------|-------|
| Framework | None currently installed |
| Config file | none -- see Wave 0 |
| Quick run command | N/A |
| Full suite command | N/A |

### Phase Requirements -> Test Map
| Req ID | Behavior | Test Type | Automated Command | File Exists? |
|--------|----------|-----------|-------------------|-------------|
| UI-02 | Dashboard link renders, opens URL on click, disabled when URL null | manual-only | N/A -- UI component in plugin host | No |
| UI-03 | Site URL displays at top, clickable when available, shows mount path fallback | manual-only | N/A -- UI component in plugin host | No |
| UI-04 | Disconnect removes projectId from webflow.json, clears storage, transitions to not-linked, shows toast | manual-only | N/A -- UI component in plugin host | No |

**Justification for manual-only:** This plugin runs inside Ship Studio's plugin host with injected React and plugin context APIs (`actions.openUrl`, `shell.exec`, `storage.read/write`). There is no test framework, no JSDOM-compatible mock layer, and the single-file architecture with host-injected dependencies makes unit testing impractical without significant infrastructure investment that is out of scope for v1.

### Sampling Rate
- **Per task commit:** Manual verification in Ship Studio plugin host
- **Per wave merge:** Full manual walkthrough of connected state dropdown
- **Phase gate:** Verify all three requirements manually before `/gsd:verify-work`

### Wave 0 Gaps
- No test infrastructure exists and none is practical to add for this plugin architecture
- Manual verification checklist serves as the validation mechanism

## Sources

### Primary (HIGH confidence)
- Source code analysis: `src/index.tsx` -- full codebase review of ConnectedDropdown (line 1444), useWebflowStatus hook (line 86), ConnectStep (line 1015), CSS classes (line 246), icon components (line 525)
- CONTEXT.md -- user decisions locked

### Secondary (MEDIUM confidence)
- webflow.json structure inferred from codebase write operations (lines 827-831) and read operations (lines 1053-1060, 1087-1094)

### Tertiary (LOW confidence)
- Dashboard URL format -- unknown, needs runtime discovery
- .env fields after cloud init -- only `WEBFLOW_SITE_API_TOKEN` and `WEBFLOW_SITE_ID` confirmed

## Metadata

**Confidence breakdown:**
- Standard stack: HIGH -- no new dependencies, all existing APIs
- Architecture: HIGH -- follows established single-file patterns exactly
- Pitfalls: HIGH -- derived from codebase analysis of actual async flows and state management
- Data extraction (URLs): MEDIUM -- webflow.json field availability after cloud init unconfirmed, but fallback UI handles gracefully

**Research date:** 2026-03-08
**Valid until:** 2026-04-08 (stable -- no external dependency changes expected)

# Phase 5: State Persistence + Polish - Research

**Researched:** 2026-03-08
**Domain:** React state persistence, token hashing, mismatch detection UX
**Confidence:** HIGH

## Summary

Phase 5 adds account mismatch detection (UI-05) and formally verifies state persistence (UI-06). The persistence system already works correctly -- cached state is restored on mount and verified via `checkStatus()` in the background. The primary new work is hashing the `WEBFLOW_SITE_API_TOKEN` during the connect flow, storing the hash, and comparing it on subsequent mounts to detect when a different Webflow account is active.

The implementation is scoped to modifying the existing `useWebflowStatus` hook (add hash comparison in `checkStatus()`, add `connectedTokenHash` to storage schema), extending `ConnectedDropdown` with a dismissible warning banner, and wiring a "Reconnect" action that chains disconnect + SetupModal open.

**Primary recommendation:** Use `crypto.subtle.digest('SHA-256', ...)` for token hashing (built-in, no dependencies), add `mismatchDetected` boolean state to the hook, and render a conditional yellow banner at the top of ConnectedDropdown.

<user_constraints>
## User Constraints (from CONTEXT.md)

### Locked Decisions
- Hash the WEBFLOW_SITE_API_TOKEN when the project is connected and store the hash in plugin storage (`connectedTokenHash` field)
- On mount, during `checkStatus()`, compare the current .env token's hash to the stored hash
- Different hash = mismatch detected; set a `mismatchDetected` boolean flag
- Same hash or no stored hash = no mismatch
- Check runs only during `checkStatus()` on mount -- no periodic polling
- Plugin stays in `connected` state when mismatch is detected (no new state machine value)
- Yellow warning banner at the top of ConnectedDropdown, using existing `webflow-warning-banner` CSS class
- Warning text: "You may be logged in with a different Webflow account than the one used to connect this project."
- Banner includes an inline "Reconnect" link/button
- Dismissible per session -- small X to dismiss, warning returns on next reload if mismatch still exists
- "Reconnect" triggers: disconnect flow (handleDisconnect) then automatically opens SetupModal
- Current persistence behavior is correct and sufficient
- Silent correction when cache and reality diverge
- No cache expiration
- Storage corruption handled by existing try/catch

### Claude's Discretion
- Hashing implementation (crypto.subtle vs simple hash function)
- Exact banner styling within the `webflow-warning-banner` class
- How to wire the "Reconnect" action to trigger disconnect + open SetupModal in sequence
- Whether to update the stored token hash when the user reconnects (should be automatic via the connect flow)

### Deferred Ideas (OUT OF SCOPE)
None -- discussion stayed within phase scope
</user_constraints>

<phase_requirements>
## Phase Requirements

| ID | Description | Research Support |
|----|-------------|-----------------|
| UI-05 | Plugin detects account mismatch (different user than who connected) and shows warning | Token hash comparison in `checkStatus()`, `mismatchDetected` boolean flag, warning banner in ConnectedDropdown with Reconnect action |
| UI-06 | Plugin persists connection state and restores it on reload | Already implemented -- cached state restored on mount, verified via background `checkStatus()`. Phase formalizes verification |
</phase_requirements>

## Standard Stack

### Core
| Library | Version | Purpose | Why Standard |
|---------|---------|---------|--------------|
| Web Crypto API | Built-in | SHA-256 hashing of tokens | No dependencies, available in all modern browsers/Electron, async |
| React (host) | 19.x | UI components, state management | Already externalized from host Ship Studio |

### Supporting
No additional libraries needed. All functionality is covered by existing dependencies and browser APIs.

### Alternatives Considered
| Instead of | Could Use | Tradeoff |
|------------|-----------|----------|
| crypto.subtle.digest | Simple djb2/FNV hash | Simpler sync code but not cryptographically secure; since we are hashing API tokens, SHA-256 is more appropriate even though collision resistance is not critical here |

**Installation:**
```bash
# No new packages needed
```

## Architecture Patterns

### Recommended Changes Structure
```
src/index.tsx modifications:
  useWebflowStatus hook:
    + hashToken() helper function
    + mismatchDetected state
    + connectedTokenHash in storage writes
    + hash comparison in checkStatus()
  ConnectedDropdown component:
    + mismatchDetected prop
    + mismatchDismissed local state
    + Warning banner with Reconnect button
  WebflowToolbar component:
    + mismatchDetected passed through
    + handleReconnect callback (disconnect + open SetupModal)
```

### Pattern 1: Token Hashing with Web Crypto API
**What:** Hash the WEBFLOW_SITE_API_TOKEN using SHA-256 and store as hex string
**When to use:** During connect flow (store hash) and during `checkStatus()` (compare hash)
**Example:**
```typescript
// Source: MDN Web Crypto API docs
async function hashToken(token: string): Promise<string> {
  const encoder = new TextEncoder();
  const data = encoder.encode(token);
  const hashBuffer = await crypto.subtle.digest('SHA-256', data);
  const hashArray = Array.from(new Uint8Array(hashBuffer));
  return hashArray.map(b => b.toString(16).padStart(2, '0')).join('');
}
```

### Pattern 2: Mismatch Detection in checkStatus()
**What:** After reading .env token and confirming connected state, hash current token and compare to stored hash
**When to use:** Inside `checkStatus()`, after the connected state is confirmed (line ~142)
**Example:**
```typescript
// Inside checkStatus(), after setState('connected'):
const tokenMatch = envResult.stdout.match(/WEBFLOW_SITE_API_TOKEN=(\S+)/);
if (tokenMatch) {
  const currentHash = await hashToken(tokenMatch[1]);
  const cached = await storage.read();
  const storedHash = cached.connectedTokenHash as string | undefined;
  if (storedHash && storedHash !== currentHash) {
    setMismatchDetected(true);
  } else {
    setMismatchDetected(false);
  }
}
```

### Pattern 3: Session-Dismissible Warning
**What:** Local React state (`mismatchDismissed`) controls banner visibility within a session
**When to use:** In ConnectedDropdown, render warning when `mismatchDetected && !mismatchDismissed`
**Example:**
```typescript
const [mismatchDismissed, setMismatchDismissed] = useState(false);
// Banner shown when mismatchDetected && !mismatchDismissed
// Dismiss sets mismatchDismissed = true (resets on remount/reload)
```

### Pattern 4: Reconnect Flow Wiring
**What:** Reconnect triggers disconnect then opens SetupModal automatically
**When to use:** When user clicks "Reconnect" in the mismatch warning banner
**Example:**
```typescript
// In WebflowToolbar, create handleReconnect:
const handleReconnect = useCallback(async () => {
  // Perform disconnect without confirmation prompt
  setState('not-linked');
  setShowDropdown(false);
  // ... same cleanup as handleDisconnect but without window.confirm ...
  // Then open SetupModal
  setShowModal(true);
}, [/* deps */]);
```

### Anti-Patterns to Avoid
- **Adding a new state machine value for mismatch:** The user explicitly decided against this. Use a boolean flag alongside the existing `connected` state.
- **Polling for mismatch:** Check runs ONLY during `checkStatus()` on mount. No interval, no periodic re-check.
- **Persisting dismissal state:** Dismissal is per-session only (React state). Do not write dismissal to storage.

## Don't Hand-Roll

| Problem | Don't Build | Use Instead | Why |
|---------|-------------|-------------|-----|
| String hashing | Custom hash function | `crypto.subtle.digest('SHA-256', ...)` | Built-in, async, well-tested, appropriate for token material |

**Key insight:** The Web Crypto API is available in Electron (Ship Studio's runtime) and handles the async hashing cleanly without any additional dependencies.

## Common Pitfalls

### Pitfall 1: Token Extraction Regex
**What goes wrong:** The .env token value might contain special characters or be quoted
**Why it happens:** `.env` files can use quotes, have trailing whitespace, or include comments
**How to avoid:** Use a regex that handles common .env formats: `/WEBFLOW_SITE_API_TOKEN=["']?(\S+?)["']?\s*$/m`
**Warning signs:** Hashes never match despite same account

### Pitfall 2: Race Condition in Reconnect Flow
**What goes wrong:** SetupModal opens before disconnect cleanup finishes, leading to stale state
**Why it happens:** Disconnect involves async file operations (webflow.json cleanup, storage write)
**How to avoid:** Await the disconnect operations before setting `showModal = true`. The existing `handleDisconnect` pattern sets state first then does async cleanup -- for Reconnect, skip the confirm dialog but keep the await chain, then open modal.
**Warning signs:** SetupModal shows old connection data

### Pitfall 3: connectedTokenHash Not Stored During Connect
**What goes wrong:** Mismatch detection never triggers because no hash was stored initially
**Why it happens:** The connect flow (ConnectStep's `onConnected` callback) calls `checkStatus()` which writes to storage, but does not yet include `connectedTokenHash`
**How to avoid:** Store the token hash in `checkStatus()` whenever the state resolves to `connected` AND no `connectedTokenHash` exists yet (or always update it when transitioning to connected). This way reconnecting automatically updates the hash.
**Warning signs:** `connectedTokenHash` is always undefined in storage

### Pitfall 4: Async hashToken Inside useCallback
**What goes wrong:** `crypto.subtle.digest` returns a Promise; forgetting to await causes undefined comparisons
**Why it happens:** The `checkStatus` callback is already async, so this fits naturally, but easy to miss
**How to avoid:** Ensure `hashToken()` is awaited within the already-async `checkStatus()`
**Warning signs:** mismatchDetected is always false

## Code Examples

### Token Hash Storage Schema Extension
```typescript
// Current storage shape:
{ webflowState, webflowSiteId, dashboardUrl, siteDomain, mountPath, cachedAt }

// Extended with:
{ webflowState, webflowSiteId, dashboardUrl, siteDomain, mountPath, cachedAt, connectedTokenHash }
```

### Warning Banner in ConnectedDropdown
```typescript
// Inside ConnectedDropdown, before the site URL button:
{mismatchDetected && !mismatchDismissed && (
  <div className="webflow-warning-banner" style={{ position: 'relative' }}>
    <span>You may be logged in with a different Webflow account than the one used to connect this project. </span>
    <button onClick={onReconnect} style={{ /* inline link style */ }}>
      Reconnect
    </button>
    <button onClick={() => setMismatchDismissed(true)} style={{ /* X button style */ }}>
      x
    </button>
  </div>
)}
```

### Reconnect Handler (Toolbar Level)
```typescript
// Skip window.confirm, do disconnect cleanup, then open modal
const handleReconnect = useCallback(async () => {
  setState('not-linked');
  setShowDropdown(false);
  // Clean webflow.json (same as handleDisconnect minus confirm)
  try {
    const wfResult = await ctx.shell.exec('cat', ['webflow.json']);
    if (wfResult.exit_code === 0) {
      const config = JSON.parse(wfResult.stdout);
      if (config?.cloud) {
        delete config.cloud.projectId;
        if (config.cloud.mountPath) delete config.cloud.mountPath;
      }
      const jsonContent = JSON.stringify(config, null, 2);
      await ctx.shell.exec('sh', ['-c', `cat > webflow.json << 'WEOF'\n${jsonContent}\nWEOF`]);
    }
  } catch { /* ignore */ }
  setDashboardUrl(null);
  setSiteDomain(null);
  setMountPath(null);
  await ctx.storage.write({ webflowState: 'not-linked', webflowSiteId: siteId, dashboardUrl: null, siteDomain: null, mountPath: null, cachedAt: Date.now() });
  // Now open SetupModal for reconnection
  setShowModal(true);
}, [/* deps */]);
```

## State of the Art

| Old Approach | Current Approach | When Changed | Impact |
|--------------|------------------|--------------|--------|
| Node.js crypto module | Web Crypto API (crypto.subtle) | Widely available since 2020+ | No polyfill needed in modern Electron |
| Sync hash functions | Async crypto.subtle.digest | Standard practice | Fits naturally in async checkStatus |

**Deprecated/outdated:**
- Node.js `crypto` module: Not applicable in browser/Electron renderer context. Use Web Crypto API instead.

## Open Questions

1. **Token value format in .env**
   - What we know: The token is stored as `WEBFLOW_SITE_API_TOKEN=<value>` in .env
   - What's unclear: Whether the value is ever quoted or contains special characters
   - Recommendation: Use a robust regex that strips optional quotes, and trim whitespace. Test with actual .env file from a real Webflow connection.

## Validation Architecture

### Test Framework
| Property | Value |
|----------|-------|
| Framework | None currently configured |
| Config file | none -- see Wave 0 |
| Quick run command | N/A |
| Full suite command | N/A |

### Phase Requirements to Test Map
| Req ID | Behavior | Test Type | Automated Command | File Exists? |
|--------|----------|-----------|-------------------|-------------|
| UI-05 | Mismatch detected when token hash differs | manual-only | Manual: Alt+click cycle + verify banner | N/A |
| UI-05 | Warning banner renders with Reconnect button | manual-only | Manual: Inspect ConnectedDropdown UI | N/A |
| UI-05 | Reconnect flow (disconnect + SetupModal) | manual-only | Manual: Click Reconnect, verify flow | N/A |
| UI-05 | Warning dismissible per session | manual-only | Manual: Click X, verify banner gone, reload to verify it returns | N/A |
| UI-06 | State persists across reload | manual-only | Manual: Connect, reload Ship Studio, verify state restored | N/A |
| UI-06 | Silent correction on cache/reality diverge | manual-only | Manual: Manually edit storage, reload, verify correction | N/A |

**Justification for manual-only:** This is a Ship Studio plugin that runs inside the host application's Electron renderer. No test framework is configured, and the plugin depends on host-provided context (shell.exec, storage API, openTerminal). Unit testing would require mocking the entire PluginContextValue interface. Given the plugin is a single-file architecture with 5 phases nearly complete, adding a test framework at this stage is not warranted.

### Sampling Rate
- **Per task commit:** Manual verification in Ship Studio dev mode
- **Per wave merge:** Full manual walkthrough of mismatch detection + persistence
- **Phase gate:** All 6 behaviors verified manually before `/gsd:verify-work`

### Wave 0 Gaps
None -- manual testing is appropriate for this plugin architecture. No test framework investment needed.

## Sources

### Primary (HIGH confidence)
- [MDN SubtleCrypto.digest()](https://developer.mozilla.org/en-US/docs/Web/API/SubtleCrypto/digest) - Web Crypto API usage, SHA-256 hashing pattern
- Source code analysis: `src/index.tsx` lines 86-192 (useWebflowStatus hook), 1456-1506 (ConnectedDropdown), 1512-1688 (WebflowToolbar)

### Secondary (MEDIUM confidence)
- [MDN Non-cryptographic uses of SubtleCrypto](https://developer.mozilla.org/en-US/docs/Web/API/Web_Crypto_API/Non-cryptographic_uses_of_subtle_crypto) - Confirms appropriateness for fingerprinting/comparison use cases

## Metadata

**Confidence breakdown:**
- Standard stack: HIGH - No new dependencies, Web Crypto API is well-documented and universally available
- Architecture: HIGH - Clear extension points in existing code, CONTEXT.md provides precise integration points with line numbers
- Pitfalls: HIGH - Identified from direct code analysis of the existing implementation

**Research date:** 2026-03-08
**Valid until:** 2026-04-08 (stable domain, no fast-moving dependencies)

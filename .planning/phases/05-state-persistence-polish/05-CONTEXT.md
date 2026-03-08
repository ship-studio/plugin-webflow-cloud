# Phase 5: State Persistence + Polish - Context

**Gathered:** 2026-03-08
**Status:** Ready for planning

<domain>
## Phase Boundary

Plugin connection state survives reloads and edge cases like account mismatches are handled gracefully. This phase adds account mismatch detection (UI-05) and formally verifies that state persistence (UI-06) works correctly. The persistence system already functions — Phase 5's primary work is mismatch detection.

</domain>

<decisions>
## Implementation Decisions

### Account mismatch detection
- Hash the WEBFLOW_SITE_API_TOKEN when the project is connected and store the hash in plugin storage (`connectedTokenHash` field)
- On mount, during `checkStatus()`, compare the current .env token's hash to the stored hash
- Different hash = mismatch detected → set a `mismatchDetected` boolean flag
- Same hash or no stored hash = no mismatch
- Check runs only during `checkStatus()` on mount — no periodic polling, no separate check cycle
- Plugin stays in `connected` state when mismatch is detected (no new state machine value)

### Mismatch warning UX
- Yellow warning banner at the top of ConnectedDropdown (above the site URL), using existing `webflow-warning-banner` CSS class
- Warning text: "You may be logged in with a different Webflow account than the one used to connect this project."
- Banner includes an inline "Reconnect" link/button
- Dismissible per session — small X to dismiss, warning returns on next reload if mismatch still exists
- "Reconnect" triggers: disconnect flow (handleDisconnect) → automatically opens SetupModal so user can reconnect with current account. Seamless two-step resolution

### State persistence
- Current behavior is correct and sufficient — cached state restored on mount, verified via `checkStatus()` in background
- Silent correction when cache and reality diverge (no toast, no notification — state machine self-heals)
- No cache expiration — `cachedAt` stays for debugging but isn't used for decisions
- Storage corruption handled by existing try/catch — falls through to fresh `checkStatus()`

### Claude's Discretion
- Hashing implementation (crypto.subtle vs simple hash function)
- Exact banner styling within the `webflow-warning-banner` class
- How to wire the "Reconnect" action to trigger disconnect + open SetupModal in sequence
- Whether to update the stored token hash when the user reconnects (should be automatic via the connect flow)

</decisions>

<code_context>
## Existing Code Insights

### Reusable Assets
- `useWebflowStatus` hook (line 86): already has storage caching, `checkStatus()` with .env parsing, state restoration on mount — extend with token hash comparison
- `webflow-warning-banner` CSS class: ready for yellow warning banner styling
- `ConnectedDropdown` component (line 1456): add warning banner above site URL
- `handleDisconnect` (line 1533): reuse for Reconnect flow (disconnect + transition)
- `storage.write()` calls: extend storage schema with `connectedTokenHash` field

### Established Patterns
- Storage schema: `{ webflowState, webflowSiteId, dashboardUrl, siteDomain, mountPath, cachedAt }` — add `connectedTokenHash`
- `.env` parsing in `checkStatus()`: already reads `WEBFLOW_SITE_API_TOKEN` — hash it and compare
- State machine stays as-is: `loading | not-installed | not-authenticated | not-linked | connected`
- Boolean flags for UI hints: pattern matches `isLoggingIn` flag already in use

### Integration Points
- `checkStatus()` line 99: add token hash comparison after .env read (line 112-113)
- `ConnectedDropdown` component: conditionally render warning banner based on `mismatchDetected` prop
- Connect flow (ConnectStep): store token hash in storage when connection succeeds
- `handleDisconnect`: clear `connectedTokenHash` from storage on disconnect

</code_context>

<specifics>
## Specific Ideas

- Reconnect = disconnect + auto-open setup wizard in one click — user shouldn't need two separate actions
- Warning is per-session dismissible — acknowledges user might know what they're doing but reminds on next reload
- No new state machine values — keep the 5-state model clean, use boolean flag for mismatch
- Persistence is already working — this phase is primarily about mismatch detection with persistence formally verified

</specifics>

<deferred>
## Deferred Ideas

None — discussion stayed within phase scope

</deferred>

---

*Phase: 05-state-persistence-polish*
*Context gathered: 2026-03-08*

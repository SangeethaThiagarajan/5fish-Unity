# 5fish persists via gap-storage; Capacitor backend is a 5fish-owned unstorage driver

5fish routes all client-side persistence through GAP's existing `$storage` ([`gap/modules/gap-storage/`](../../gap/modules/gap-storage/)) rather than building a parallel storage layer. The Capacitor `Preferences` backend (needed because iOS WKWebView can evict `localStorage` under storage pressure) is implemented as a 5fish-owned `unstorage` driver and registered with GAP via a `clientStorage` runtime-config hook on the gap-storage plugin. This buys cross-device snapshot sync (already implemented in gap-storage, opt-out per-key via `{ persist: false }`) and TTL/checksum/expiry semantics for free.

## Considered options

- **Parallel storage module in 5fish.** Rejected: forfeits gap-storage's snapshot-sync infrastructure (which we need for cross-device personalisation) and creates two storage abstractions in one codebase.
- **Capacitor driver lives inside `gap-storage`.** Rejected: 5fish is currently the only Capacitor consumer of GAP (Rekordo doesn't use Capacitor), so adding a Capacitor dependency to GAP would burden a framework consumer that doesn't need it. Also painful in practice — `gap/` is a submodule, so every iteration on the driver would require an upstream GAP release plus a submodule bump.
- **Driver in 5fish, plugged into GAP via a hook.** **Chosen.** Keeps Capacitor knowledge in 5fish; GAP just exposes the hook (the `clientStorage` field in `StorageModuleOptions` is declared but currently unused — making it load-bearing is a small upstream change).

## Consequences

- The `clientStorage` hook in `gap-storage`'s plugin must be wired up upstream in GAP before the deepening can land. This is a one-time submodule change.
- Each persistence call site must make an explicit `persist: true | false` decision: user state (library, settings, play positions) syncs across devices; pure caches and device-local state (download manifest, GraphQL response cache) do not.
- Cross-device sync activates automatically once anonymous auth (Phase 1.4 → GitLab #7) lands. Until then, `syncSnapshot` no-ops gracefully — no further code change required when auth ships.
- Future GAP apps that need a non-localStorage backend can plug in their own driver through the same hook; the Capacitor driver could be lifted into a shared package later if a second consumer appears, but that's premature now.

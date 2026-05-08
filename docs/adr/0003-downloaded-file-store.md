# DownloadedFileStore: file storage seam over Capacitor Filesystem and OPFS

Audio (and future video) bytes downloaded for offline playback live behind a `DownloadedFileStore` interface with two adapters today: `CapacitorFilesystemFileStore` for native (Capacitor `Filesystem` API + `Directory.Data`) and `OpfsFileStore` for web (Origin Private File System via `navigator.storage.getDirectory()`). The interface is path-based — `exists`, `read`, `write`, `delete`, `pathFor` — with no key-value semantics and no metadata. This is deliberately distinct from `$storage` (see [ADR-0001](./0001-storage-via-gap-storage.md)): `$storage` holds key-value data; bytes go through `DownloadedFileStore`; the manifest of *what's been stored* goes through `$storage`.

## Considered options

- **Use `$storage` for both manifest and file bytes.** Rejected: the underlying unstorage drivers (Capacitor Preferences, localStorage) aren't designed for large blobs. Capacitor Preferences has size limits and isn't optimised for binary data; localStorage caps at a few MB. Routing audio bytes through Preferences would push the durability story off a cliff at the first 10 MB program.
- **Use IndexedDB directly for file bytes on web.** Rejected: OPFS is purpose-built for files (large blobs, fast streaming reads, hierarchical paths) and is now broadly supported (Chrome/Edge, Firefox 111+, Safari 16.5+). IndexedDB usage in the previous code was as a *manifest mirror* against `localStorage`'s eviction risk — that role disappears once the manifest routes through `$storage` per ADR-0001.
- **Use a single web filesystem abstraction (e.g. BrowserFS, IsomorphicFS).** Rejected: introduces a dependency for what is two ~50-line adapters.

## Consequences

- Two real adapters at one seam (Capacitor Filesystem + OPFS) — meets the "two adapters = real seam" criterion.
- The name `DownloadedFileStore` is media-type-agnostic. When video downloads land (wiki specs 020-024 — Jesus Film, Bible Brain, LUMO Films, Covenant Films, Prophets' Story), they share this seam unless they need genuinely different file semantics.
- The previous IndexedDB manifest mirror in `useTrackDownload.ts` (the `5fish-downloads` database, lines 32-80) disappears entirely. The manifest is key-value data that routes through `$storage`; only file bytes go through `DownloadedFileStore`.
- File-path semantics are deliberately coarse — no atomic move, no streaming write, no quota check. If the future Phase 2.2 custom Capacitor plugin (URLSession with background config) needs richer file APIs, the interface widens at that point and not before.

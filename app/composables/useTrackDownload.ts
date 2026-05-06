import { reactive } from 'vue'

interface DownloadState {
  status: 'idle' | 'downloading' | 'complete' | 'error'
  progress: number
  label?: string
}

const downloadStates = reactive<Record<string, DownloadState>>({})
let Filesystem: any = null
let Directory: any = null
let Downloader: any = null
let dataBasePath: string | null = null
let useOpfs = false
let opfsRoot: FileSystemDirectoryHandle | null = null
const logBuffer: string[] = []

function log(...args: any[]) {
  const msg = `[DL ${new Date().toISOString()}] ${args.map((a) => (typeof a === 'object' ? JSON.stringify(a) : String(a))).join(' ')}`
  console.log(msg)
  logBuffer.push(msg)
  if (Filesystem && Directory) {
    Filesystem.appendFile({
      path: 'dl-debug.log',
      directory: Directory.Data,
      data: msg + '\n',
      encoding: 'utf8',
    }).catch(() => {})
  }
}

// --- IndexedDB manifest mirror (survives WebView kills) ---
const IDB_NAME = '5fish-downloads'
const IDB_STORE = 'manifest'

function openIdb(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    const req = indexedDB.open(IDB_NAME, 1)
    req.onupgradeneeded = () => {
      const db = req.result
      if (!db.objectStoreNames.contains(IDB_STORE)) {
        db.createObjectStore(IDB_STORE)
      }
    }
    req.onsuccess = () => resolve(req.result)
    req.onerror = () => reject(req.error)
  })
}

async function idbSaveManifest(manifest: Record<string, DownloadManifestEntry>) {
  try {
    const db = await openIdb()
    const tx = db.transaction(IDB_STORE, 'readwrite')
    tx.objectStore(IDB_STORE).put(manifest, 'downloads')
    await new Promise<void>((resolve, reject) => {
      tx.oncomplete = () => resolve()
      tx.onerror = () => reject(tx.error)
    })
    db.close()
  } catch (e) {
    log('idbSaveManifest failed:', e)
  }
}

async function idbLoadManifest(): Promise<Record<string, DownloadManifestEntry>> {
  try {
    const db = await openIdb()
    const tx = db.transaction(IDB_STORE, 'readonly')
    const req = tx.objectStore(IDB_STORE).get('downloads')
    const result = await new Promise<any>((resolve, reject) => {
      req.onsuccess = () => resolve(req.result)
      req.onerror = () => reject(req.error)
    })
    db.close()
    return result || {}
  } catch (e) {
    log('idbLoadManifest failed:', e)
    return {}
  }
}

async function ensureFilesystem() {
  if (Filesystem || useOpfs) return

  // On web (no native Capacitor bridge), skip native Filesystem and go straight to OPFS
  const isNative = typeof window !== 'undefined' && (window as any).Capacitor?.isNativePlatform?.()
  if (isNative) {
    try {
      const mod = await import('@capacitor/filesystem')
      Filesystem = mod.Filesystem
      Directory = mod.Directory
      log('Filesystem plugin loaded (native)')
      return
    } catch (e) {
      log('Filesystem plugin import failed:', e)
    }
  }

  // Web fallback: Origin Private File System
  if (typeof navigator !== 'undefined' && 'storage' in navigator && 'getDirectory' in navigator.storage) {
    try {
      opfsRoot = await navigator.storage.getDirectory()
      useOpfs = true
      log('OPFS available for web downloads')
    } catch (e2) {
      console.warn('[DL] OPFS not available:', e2)
    }
  }
}

// --- OPFS helpers ---
async function opfsGetDir(dirPath: string, create = false): Promise<FileSystemDirectoryHandle | null> {
  if (!opfsRoot) return null
  const parts = dirPath.split('/').filter(Boolean)
  let handle: FileSystemDirectoryHandle = opfsRoot
  for (const part of parts) {
    try {
      handle = await handle.getDirectoryHandle(part, { create })
    } catch {
      return null
    }
  }
  return handle
}

async function opfsWriteFile(filePath: string, data: Blob): Promise<void> {
  if (!opfsRoot) throw new Error('OPFS not available')
  const parts = filePath.split('/').filter(Boolean)
  const filename = parts.pop()!
  const dir = await opfsGetDir(parts.join('/'), true)
  if (!dir) throw new Error('Cannot create directory')
  const fileHandle = await dir.getFileHandle(filename, { create: true })
  const writable = await fileHandle.createWritable()
  await writable.write(data)
  await writable.close()
}

async function opfsReadFile(filePath: string): Promise<File | null> {
  if (!opfsRoot) return null
  const parts = filePath.split('/').filter(Boolean)
  const filename = parts.pop()!
  const dir = await opfsGetDir(parts.join('/'))
  if (!dir) return null
  try {
    const fileHandle = await dir.getFileHandle(filename)
    return await fileHandle.getFile()
  } catch {
    return null
  }
}

async function opfsFileSize(filePath: string): Promise<number> {
  const file = await opfsReadFile(filePath)
  return file?.size || 0
}

async function opfsRemoveDir(dirPath: string): Promise<void> {
  if (!opfsRoot) return
  const parts = dirPath.split('/').filter(Boolean)
  const dirName = parts.pop()!
  const parent = parts.length > 0 ? await opfsGetDir(parts.join('/')) : opfsRoot
  if (!parent) return
  try {
    await parent.removeEntry(dirName, { recursive: true })
  } catch {}
}

async function ensureDownloader() {
  if (Downloader !== null) return // null means not checked yet, false means unavailable
  try {
    const mod = await import('@capgo/capacitor-downloader')
    const candidate = mod.CapacitorDownloader
    log('Downloader plugin loaded, type:', typeof candidate, 'methods:', Object.keys(candidate || {}))

    // Verify the native bridge is actually available (web stubs throw "Method not implemented").
    // The real native plugin accepts the probe and queues a download task, so we must
    // stop() it immediately — otherwise Android's DownloadManager keeps retrying the
    // invalid URL forever, emitting a progress event per second.
    try {
      await candidate.download({ id: '__probe__', url: 'https://probe.invalid', destination: '/probe' })
    } catch (probeErr: any) {
      if (probeErr?.message?.includes('not implemented')) {
        log('Downloader is web stub, falling back to fetch')
        Downloader = false
        return
      }
      // Other errors (e.g. invalid URL) are expected — the plugin is real
    }
    try {
      await candidate.stop({ id: '__probe__' })
    } catch {}

    Downloader = candidate

    // Set up progress and completion listeners once
    Downloader.addListener('downloadProgress', (ev: { id: string; progress: number }) => {
      log('progress event:', ev.id, ev.progress)
      const state = downloadStates[ev.id]
      if (state) state.progress = Math.round(ev.progress)
    })
    Downloader.addListener('downloadCompleted', (ev: { id: string }) => {
      log('completed event:', ev.id)
      const state = downloadStates[ev.id]
      if (state) {
        state.status = 'complete'
        state.progress = 100
      }
    })
    Downloader.addListener('downloadFailed', (ev: { id: string; error: string }) => {
      log('failed event:', ev.id, ev.error)
      const state = downloadStates[ev.id]
      if (state) {
        state.status = 'error'
        state.progress = 0
      }
    })
    log('Downloader listeners registered')
  } catch (e) {
    Downloader = false
    console.warn('[DL] Native downloader not available, using fetch fallback:', e)
  }
}

async function getDataBasePath(): Promise<string | null> {
  if (dataBasePath) return dataBasePath
  await ensureFilesystem()
  if (!Filesystem) return null
  try {
    // Get the absolute path of the Data directory
    const result = await Filesystem.getUri({ path: '', directory: Directory.Data })
    // result.uri is like "file:///var/mobile/..." — strip file:// prefix
    dataBasePath = result.uri.replace(/^file:\/\//, '')
    log('dataBasePath resolved:', dataBasePath)
    return dataBasePath
  } catch (e) {
    log('dataBasePath failed:', e)
    return null
  }
}

function trackDir(programId: string) {
  return `audio/${programId}`
}

function trackFilename(trackId: string) {
  return `track_${trackId}.mp3`
}

function trackPath(programId: string, trackId: string) {
  return `${trackDir(programId)}/${trackFilename(trackId)}`
}

interface DownloadManifestEntry {
  programId: string
  name: string
  langName?: string
  langNo?: string
  thumbUrl?: string
  trackIds: string[]
  startedAt: number
}

const MANIFEST_PATH = 'audio/downloads-manifest.json'

async function loadManifest(): Promise<Record<string, DownloadManifestEntry>> {
  await ensureFilesystem()
  // Try Capacitor Filesystem first, fall back to IndexedDB
  if (Filesystem) {
    try {
      const result = await Filesystem.readFile({
        path: MANIFEST_PATH,
        directory: Directory.Data,
        encoding: 'utf8',
      })
      return JSON.parse(result.data)
    } catch {
      // File doesn't exist yet, try IndexedDB
    }
  }
  return idbLoadManifest()
}

async function saveManifest(manifest: Record<string, DownloadManifestEntry>) {
  // Write to both Capacitor Filesystem AND IndexedDB for resilience
  const idbPromise = idbSaveManifest(manifest)
  await ensureFilesystem()
  if (Filesystem) {
    try {
      await Filesystem.mkdir({
        path: 'audio',
        directory: Directory.Data,
        recursive: true,
      })
    } catch {
      // Directory may already exist
    }
    try {
      await Filesystem.writeFile({
        path: MANIFEST_PATH,
        directory: Directory.Data,
        data: JSON.stringify(manifest),
        encoding: 'utf8',
      })
    } catch (e) {
      log('saveManifest FS failed:', e)
    }
  }
  await idbPromise
}

export function useTrackDownload() {
  function getState(trackId: string): DownloadState {
    if (!downloadStates[trackId]) {
      downloadStates[trackId] = { status: 'idle', progress: 0 }
    }
    return downloadStates[trackId]
  }

  async function isDownloaded(programId: string, trackId: string): Promise<boolean> {
    await ensureFilesystem()
    if (useOpfs) {
      try {
        const size = await opfsFileSize(trackPath(programId, trackId))
        const exists = size > 1000
        log('isDownloaded (OPFS)', trackId, '→', exists, 'size:', size)
        return exists
      } catch {
        return false
      }
    }
    if (!Filesystem) return false
    try {
      const result = await Filesystem.stat({
        path: trackPath(programId, trackId),
        directory: Directory.Data,
      })
      const exists = result.size > 1000
      log('isDownloaded', trackId, '→', exists, 'size:', result.size)
      return exists
    } catch {
      return false
    }
  }

  async function getLocalUri(programId: string, trackId: string): Promise<string | null> {
    await ensureFilesystem()
    if (useOpfs) {
      try {
        const file = await opfsReadFile(trackPath(programId, trackId))
        if (!file || file.size < 1000) return null
        return URL.createObjectURL(file)
      } catch {
        return null
      }
    }
    if (!Filesystem) return null
    try {
      const result = await Filesystem.getUri({
        path: trackPath(programId, trackId),
        directory: Directory.Data,
      })
      return result.uri
    } catch {
      return null
    }
  }

  /** Download using native background downloader */
  async function downloadTrackNative(programId: string, trackId: string, audioUrl: string): Promise<boolean> {
    await ensureFilesystem()
    if (!Filesystem) {
      log('downloadTrackNative ABORT: no Filesystem')
      return false
    }

    const state = getState(trackId)
    state.status = 'downloading'
    state.progress = 0

    try {
      // Ensure directory exists
      try {
        await Filesystem.mkdir({
          path: trackDir(programId),
          directory: Directory.Data,
          recursive: true,
        })
        log('mkdir ok:', trackDir(programId))
      } catch (e) {
        log('mkdir (may exist):', trackDir(programId), e)
      }

      const basePath = await getDataBasePath()
      if (!basePath) throw new Error('Cannot resolve data directory path')

      const destination = `${basePath}/${trackPath(programId, trackId)}`

      log('downloadTrackNative START', trackId, 'url:', audioUrl.substring(0, 80), 'dest:', destination)

      // Use native downloader — downloads continue in background.
      // encodeURI because Android's DownloadManager rejects URLs with
      // unescaped characters (e.g. spaces) with HTTP 400. Browser fetch
      // auto-encodes; the native path does not.
      const result = await Downloader.download({
        id: trackId,
        url: encodeURI(audioUrl),
        destination,
        network: 'cellular',
        priority: 'normal',
      })
      log('downloadTrackNative download() returned:', trackId, JSON.stringify(result))

      // Wait for completion — check both in-memory state (event listeners) AND
      // the filesystem (handles case where events fired while JS was suspended)
      await new Promise<void>((resolve, reject) => {
        let pollCount = 0
        const check = setInterval(async () => {
          pollCount++
          const s = downloadStates[trackId]
          if (pollCount <= 5 || pollCount % 20 === 0) {
            log('poll', trackId, 'count:', pollCount, 'status:', s?.status, 'progress:', s?.progress)
          }
          if (!s) {
            clearInterval(check)
            reject(new Error('State lost'))
            return
          }
          if (s.status === 'complete') {
            clearInterval(check)
            log('poll complete:', trackId)
            resolve()
            return
          }
          if (s.status === 'error') {
            clearInterval(check)
            log('poll error:', trackId)
            reject(new Error('Download failed'))
            return
          }

          // Every 5th poll, also check the filesystem directly
          // This catches downloads that completed while the app was backgrounded
          // (native downloader finished but JS event listeners missed the callback)
          if (pollCount % 5 === 0) {
            try {
              const onDisk = await isDownloaded(programId, trackId)
              if (onDisk) {
                clearInterval(check)
                s.status = 'complete'
                s.progress = 100
                log('poll filesystem check found complete:', trackId)
                resolve()
              }
            } catch {}
          }
        }, 500)
        // Timeout after 10 minutes
        setTimeout(() => {
          clearInterval(check)
          log(
            'poll TIMEOUT:',
            trackId,
            'status:',
            downloadStates[trackId]?.status,
            'progress:',
            downloadStates[trackId]?.progress,
          )
          reject(new Error('Download timeout'))
        }, 600_000)
      })

      log('downloadTrackNative DONE:', trackId)
      return true
    } catch (e) {
      log('downloadTrackNative FAILED:', trackId, e)
      state.status = 'error'
      state.progress = 0
      return false
    }
  }

  /** Download using fetch (foreground only, works on web via OPFS) */
  async function downloadTrackFetch(programId: string, trackId: string, audioUrl: string): Promise<boolean> {
    await ensureFilesystem()
    if (!Filesystem && !useOpfs) {
      log('downloadTrackFetch ABORT: no Filesystem or OPFS')
      return false
    }

    const state = getState(trackId)
    state.status = 'downloading'
    state.progress = 0

    log('downloadTrackFetch START', trackId, 'url:', audioUrl.substring(0, 80), 'opfs:', useOpfs)

    try {
      if (Filesystem) {
        try {
          await Filesystem.mkdir({
            path: trackDir(programId),
            directory: Directory.Data,
            recursive: true,
          })
        } catch {
          // Directory may already exist
        }
      }

      const response = await fetch(audioUrl)
      if (!response.ok) throw new Error(`HTTP ${response.status}`)
      log('downloadTrackFetch response ok:', trackId, 'status:', response.status)

      const contentLength = Number(response.headers.get('content-length') || 0)
      const reader = response.body?.getReader()
      if (!reader) throw new Error('No response body')

      const chunks: Uint8Array[] = []
      let received = 0

      while (true) {
        const { done, value } = await reader.read()
        if (done) break
        chunks.push(value)
        received += value.length
        if (contentLength > 0) {
          state.progress = Math.round((received / contentLength) * 100)
        }
      }

      log('downloadTrackFetch fetched:', trackId, 'bytes:', received)

      const blob = new Blob(chunks, { type: 'audio/mpeg' })

      if (useOpfs) {
        await opfsWriteFile(trackPath(programId, trackId), blob)
      } else {
        const base64 = await new Promise<string>((resolve, reject) => {
          const fr = new FileReader()
          fr.onloadend = () => {
            const dataUrl = fr.result as string
            resolve(dataUrl.split(',')[1])
          }
          fr.onerror = reject
          fr.readAsDataURL(blob)
        })

        await Filesystem.writeFile({
          path: trackPath(programId, trackId),
          directory: Directory.Data,
          data: base64,
        })
      }

      log('downloadTrackFetch DONE:', trackId)
      state.status = 'complete'
      state.progress = 100
      return true
    } catch (e) {
      log('downloadTrackFetch FAILED:', trackId, e)
      state.status = 'error'
      state.progress = 0
      return false
    }
  }

  async function downloadTrack(programId: string, trackId: string, audioUrl: string): Promise<boolean> {
    await ensureDownloader()
    const canNative = Downloader && Downloader !== false && typeof Downloader.download === 'function' && Filesystem
    log('downloadTrack', trackId, 'native:', !!canNative, 'opfs:', useOpfs, 'url:', audioUrl.substring(0, 60))
    if (canNative) {
      return downloadTrackNative(programId, trackId, audioUrl)
    }
    return downloadTrackFetch(programId, trackId, audioUrl)
  }

  async function saveDownloadInfo(
    programId: string,
    programMeta: { name: string; langName?: string; langNo?: string; thumbUrl?: string },
    trackIds: string[],
  ) {
    const manifest = await loadManifest()
    manifest[programId] = {
      programId,
      ...programMeta,
      trackIds,
      startedAt: Date.now(),
    }
    await saveManifest(manifest)
    log('saveDownloadInfo saved manifest for', programId)
  }

  /**
   * Delete all downloaded tracks for a program, remove its manifest entry,
   * and reset per-track download states to idle.
   */
  async function deleteProgramDownload(programId: string, trackIds: string[]) {
    await ensureFilesystem()

    // Remove files from disk / OPFS
    if (useOpfs) {
      await opfsRemoveDir(trackDir(programId))
    } else if (Filesystem) {
      try {
        await Filesystem.rmdir({
          path: trackDir(programId),
          directory: Directory.Data,
          recursive: true,
        })
      } catch {
        // Directory may not exist
      }
    }

    // Remove manifest entry
    const manifest = await loadManifest()
    // eslint-disable-next-line @typescript-eslint/no-dynamic-delete -- Record<string, T> needs delete to drop the key from the persisted JSON
    delete manifest[programId]
    await saveManifest(manifest)

    // Reset per-track states
    for (const trackId of trackIds) {
      const state = getState(trackId)
      state.status = 'idle'
      state.progress = 0
    }
    log('deleteProgramDownload', programId, 'tracks:', trackIds.length)
  }

  /** Scan manifest + filesystem to find programs with completed downloads */
  async function getCompletedDownloads(): Promise<DownloadManifestEntry[]> {
    const manifest = await loadManifest()
    const completed: DownloadManifestEntry[] = []
    for (const entry of Object.values(manifest)) {
      // Check if at least one track is downloaded
      let hasAny = false
      for (const tid of entry.trackIds) {
        if (await isDownloaded(entry.programId, tid)) {
          hasAny = true
          break
        }
      }
      if (hasAny) completed.push(entry)
    }
    return completed
  }

  /**
   * Queue a native download without waiting for completion.
   * Returns true if the download was queued, false if already downloaded or unavailable.
   */
  async function queueNativeDownload(
    programId: string,
    trackId: string,
    audioUrl: string,
    label?: string,
  ): Promise<boolean> {
    await ensureDownloader()
    if (!Downloader || Downloader === false || typeof Downloader.download !== 'function') return false
    await ensureFilesystem()
    if (!Filesystem) return false

    const already = await isDownloaded(programId, trackId)
    if (already) {
      const state = getState(trackId)
      state.status = 'complete'
      state.progress = 100
      return false
    }

    const state = getState(trackId)
    state.status = 'downloading'
    state.progress = 0
    if (label) state.label = label

    try {
      try {
        await Filesystem.mkdir({
          path: trackDir(programId),
          directory: Directory.Data,
          recursive: true,
        })
      } catch {}

      const basePath = await getDataBasePath()
      if (!basePath) return false

      const destination = `${basePath}/${trackPath(programId, trackId)}`
      log('queueNativeDownload', trackId, 'url:', audioUrl.substring(0, 80))

      await Downloader.download({
        id: trackId,
        url: encodeURI(audioUrl),
        destination,
        network: 'cellular',
        priority: 'normal',
      })
      return true
    } catch (e) {
      log('queueNativeDownload FAILED:', trackId, e)
      state.status = 'error'
      return false
    }
  }

  /**
   * Wait for a set of tracks to all finish downloading.
   * Checks both in-memory state and the filesystem (for background completions).
   */
  async function waitForDownloads(programId: string, trackIds: string[], timeoutMs = 600_000): Promise<void> {
    log('waitForDownloads', programId, 'count:', trackIds.length)
    const pending = new Set(trackIds)

    await new Promise<void>((resolve, _reject) => {
      let pollCount = 0
      const check = setInterval(async () => {
        pollCount++
        for (const trackId of [...pending]) {
          const s = downloadStates[trackId]
          if (s?.status === 'complete') {
            pending.delete(trackId)
            continue
          }
          // Every 5th poll, check filesystem for background completions
          if (pollCount % 5 === 0) {
            try {
              if (await isDownloaded(programId, trackId)) {
                const state = getState(trackId)
                state.status = 'complete'
                state.progress = 100
                pending.delete(trackId)
              }
            } catch {}
          }
        }
        if (pollCount % 10 === 0) {
          log('waitForDownloads poll', programId, 'remaining:', pending.size, '/', trackIds.length)
        }
        if (pending.size === 0) {
          clearInterval(check)
          resolve()
        }
      }, 500)

      setTimeout(() => {
        clearInterval(check)
        log('waitForDownloads TIMEOUT', programId, 'remaining:', pending.size)
        // Don't reject — partial completion is OK, the rest can be reconciled later
        resolve()
      }, timeoutMs)
    })
    log('waitForDownloads DONE', programId, 'remaining:', pending.size)
  }

  async function downloadAllTracks(
    programId: string,
    tracks: Array<{ id: string; audioUrl: string; name?: string }>,
    resolveUrl: (url: string) => string,
  ) {
    await ensureDownloader()
    const useNative = Downloader && Downloader !== false && typeof Downloader.download === 'function'
    log(
      'downloadAllTracks',
      programId,
      'tracks:',
      tracks.length,
      'native:',
      useNative,
      'Downloader:',
      typeof Downloader,
      Downloader,
    )

    if (useNative) {
      // With native downloader, kick off all downloads concurrently
      // The OS manages the queue and continues in background
      const promises = tracks.map(async (track, idx) => {
        const already = await isDownloaded(programId, track.id)
        if (already) {
          log('downloadAllTracks skip (already downloaded):', track.id)
          const state = getState(track.id)
          state.status = 'complete'
          state.progress = 100
          return
        }
        const state = getState(track.id)
        if (track.name) state.label = track.name
        const url = resolveUrl(track.audioUrl)
        log('downloadAllTracks native kick off', idx, track.id, 'url:', url.substring(0, 80))
        await downloadTrackNative(programId, track.id, url)
      })
      const results = await Promise.allSettled(promises)
      log('downloadAllTracks native done, results:', results.map((r, i) => `${i}:${r.status}`).join(', '))
    } else {
      // Fetch-based: sequential to avoid overwhelming the browser
      for (const track of tracks) {
        const already = await isDownloaded(programId, track.id)
        if (already) {
          log('downloadAllTracks skip (already downloaded):', track.id)
          const state = getState(track.id)
          state.status = 'complete'
          state.progress = 100
          continue
        }
        const state = getState(track.id)
        if (track.name) state.label = track.name
        const url = resolveUrl(track.audioUrl)
        log('downloadAllTracks fetch:', track.id, 'url:', url.substring(0, 80))
        await downloadTrackFetch(programId, track.id, url)
      }
      log('downloadAllTracks fetch done')
    }
  }

  async function checkDownloadedTracks(programId: string, trackIds: string[]) {
    log('checkDownloadedTracks', programId, 'count:', trackIds.length)
    for (const id of trackIds) {
      const downloaded = await isDownloaded(programId, id)
      if (downloaded) {
        const state = getState(id)
        state.status = 'complete'
        state.progress = 100
      }
    }
  }

  /**
   * Reconcile download states on app resume.
   * Reads the manifest, checks the filesystem for each track,
   * and hydrates downloadStates so the UI reflects reality.
   * Also marks any "downloading" states as either complete or error
   * since the JS context was dead and can't know the real status.
   */
  async function reconcileOnResume() {
    log('reconcileOnResume START')
    const manifest = await loadManifest()
    const entries = Object.values(manifest)
    if (entries.length === 0) {
      log('reconcileOnResume: no manifest entries')
      return
    }

    for (const entry of entries) {
      for (const trackId of entry.trackIds) {
        const downloaded = await isDownloaded(entry.programId, trackId)
        const state = getState(trackId)
        if (downloaded) {
          state.status = 'complete'
          state.progress = 100
          continue
        }
        // Not yet complete — ask the native downloader for its current state.
        // Progress events stop firing while the WebView is suspended, so we
        // need to poll status on resume to pick up mid-flight downloads.
        if (Downloader && Downloader !== false && typeof Downloader.checkStatus === 'function') {
          try {
            const task = await Downloader.checkStatus({ id: trackId })
            if (task.state === 'DONE') {
              state.status = 'complete'
              state.progress = 100
            } else if (task.state === 'ERROR') {
              state.status = 'error'
              state.progress = 0
            } else {
              // PENDING / RUNNING / PAUSED — still in progress
              state.status = 'downloading'
              state.progress = Math.round(task.progress || 0)
            }
            continue
          } catch {
            // Task may not be tracked by the downloader anymore (e.g. app killed)
          }
        }
        if (state.status === 'downloading') {
          // No downloader task and no file — mark as error so user can retry
          state.status = 'error'
          state.progress = 0
        }
      }
    }
    log('reconcileOnResume DONE')
  }

  return {
    downloadStates,
    getState,
    isDownloaded,
    getLocalUri,
    downloadTrack,
    downloadAllTracks,
    queueNativeDownload,
    waitForDownloads,
    checkDownloadedTracks,
    saveDownloadInfo,
    getCompletedDownloads,
    reconcileOnResume,
    deleteProgramDownload,
  }
}

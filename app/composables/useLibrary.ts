import { ref, computed } from 'vue'

interface LibraryProgram {
  id: string
  name: string
  langName?: string
  thumbUrl?: string
  lastPlayed?: number
  downloaded?: boolean
}

interface LibraryLanguage {
  id: string
  name: string
  pinned: boolean
  programs: LibraryProgram[]
}

const libraryLanguages = ref<LibraryLanguage[]>([])
const recentlyPlayed = ref<LibraryProgram[]>([])
let Preferences: any = null
let loaded = false

async function ensurePreferences() {
  if (Preferences) return
  try {
    const mod = await import('@capacitor/preferences')
    Preferences = mod.Preferences
  } catch {
    // Fallback to localStorage
  }
}

async function save() {
  await ensurePreferences()
  const data = JSON.stringify({
    languages: libraryLanguages.value,
    recentlyPlayed: recentlyPlayed.value,
  })
  if (Preferences) {
    await Preferences.set({ key: 'library', value: data })
  } else {
    localStorage.setItem('library', data)
  }
}

async function load() {
  if (loaded) return
  loaded = true
  await ensurePreferences()
  let raw: string | null = null
  if (Preferences) {
    const result = await Preferences.get({ key: 'library' })
    raw = result.value
  } else {
    raw = localStorage.getItem('library')
  }
  if (raw) {
    try {
      const data = JSON.parse(raw)
      libraryLanguages.value = data.languages || []
      recentlyPlayed.value = data.recentlyPlayed || []
    } catch {
      // Corrupted data, start fresh
    }
  }
}

export function useLibrary() {
  const pinnedLanguages = computed(() =>
    libraryLanguages.value.filter(l => l.pinned),
  )

  const downloadedPrograms = computed(() => {
    const programs: LibraryProgram[] = []
    for (const lang of libraryLanguages.value) {
      for (const prog of lang.programs) {
        if (prog.downloaded) {
          programs.push(prog)
        }
      }
    }
    return programs
  })

  async function init() {
    await load()
  }

  function getOrCreateLanguage(id: string, name: string): LibraryLanguage {
    let lang = libraryLanguages.value.find(l => l.id === id)
    if (!lang) {
      lang = { id, name, pinned: false, programs: [] }
      libraryLanguages.value.push(lang)
    }
    return lang
  }

  async function pinLanguage(id: string, name: string) {
    const lang = getOrCreateLanguage(id, name)
    lang.pinned = true
    await save()
  }

  async function unpinLanguage(id: string) {
    const lang = libraryLanguages.value.find(l => l.id === id)
    if (lang) {
      lang.pinned = false
      // Remove if no programs and not pinned
      if (lang.programs.length === 0) {
        libraryLanguages.value = libraryLanguages.value.filter(l => l.id !== id)
      }
    }
    await save()
  }

  function isLanguagePinned(id: string): boolean {
    return libraryLanguages.value.find(l => l.id === id)?.pinned ?? false
  }

  async function addProgramToLibrary(
    languageId: string,
    languageName: string,
    program: LibraryProgram,
  ) {
    const lang = getOrCreateLanguage(languageId, languageName)
    const existing = lang.programs.find(p => p.id === program.id)
    if (existing) {
      Object.assign(existing, program)
    } else {
      lang.programs.push(program)
    }
    await save()
  }

  async function removeProgramFromLibrary(languageId: string, programId: string) {
    const lang = libraryLanguages.value.find(l => l.id === languageId)
    if (lang) {
      lang.programs = lang.programs.filter(p => p.id !== programId)
      if (lang.programs.length === 0 && !lang.pinned) {
        libraryLanguages.value = libraryLanguages.value.filter(l => l.id !== languageId)
      }
    }
    await save()
  }

  async function markProgramDownloaded(languageId: string, languageName: string, program: LibraryProgram) {
    await addProgramToLibrary(languageId, languageName, { ...program, downloaded: true })
  }

  async function recordRecentlyPlayed(program: LibraryProgram) {
    recentlyPlayed.value = [
      { ...program, lastPlayed: Date.now() },
      ...recentlyPlayed.value.filter(p => p.id !== program.id),
    ].slice(0, 20) // Keep last 20
    await save()
  }

  async function clearRecentlyPlayed() {
    recentlyPlayed.value = []
    await save()
  }

  async function deleteDownloadedProgram(languageId: string, programId: string) {
    // Remove from library
    await removeProgramFromLibrary(languageId, programId)

    // Delete files — try Capacitor Filesystem, then OPFS
    try {
      const { Filesystem, Directory } = await import('@capacitor/filesystem')
      await Filesystem.rmdir({
        path: `audio/${programId}`,
        directory: Directory.Data,
        recursive: true,
      })
    } catch {
      // Try OPFS fallback for web
      try {
        if ('storage' in navigator && 'getDirectory' in navigator.storage) {
          const root = await navigator.storage.getDirectory()
          const audioDir = await root.getDirectoryHandle('audio')
          await audioDir.removeEntry(programId, { recursive: true })
        }
      } catch {
        // Directory may not exist
      }
    }
  }

  return {
    libraryLanguages,
    pinnedLanguages,
    downloadedPrograms,
    recentlyPlayed,
    init,
    pinLanguage,
    unpinLanguage,
    isLanguagePinned,
    addProgramToLibrary,
    removeProgramFromLibrary,
    markProgramDownloaded,
    recordRecentlyPlayed,
    clearRecentlyPlayed,
    deleteDownloadedProgram,
  }
}

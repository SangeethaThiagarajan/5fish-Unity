import { ref } from 'vue'

const audioQuality = ref<'Auto' | 'High' | 'Low'>('Auto')
const wifiOnlyDownloads = ref(true)
const showIds = ref(false)
let Preferences: any = null
let loaded = false

async function ensurePreferences() {
  if (Preferences) return
  try {
    const mod = await import('@capacitor/preferences')
    Preferences = mod.Preferences
  } catch {}
}

async function loadSettings() {
  if (loaded) return
  loaded = true
  await ensurePreferences()
  let raw: string | null = null
  if (Preferences) {
    const result = await Preferences.get({ key: 'settings' })
    raw = result.value
  } else {
    raw = localStorage.getItem('settings')
  }
  if (raw) {
    try {
      const data = JSON.parse(raw)
      if (data.audioQuality) audioQuality.value = data.audioQuality
      if (data.wifiOnlyDownloads !== undefined) wifiOnlyDownloads.value = data.wifiOnlyDownloads
      if (data.showIds !== undefined) showIds.value = data.showIds
    } catch {}
  }
}

async function saveSettings() {
  await ensurePreferences()
  const data = JSON.stringify({
    audioQuality: audioQuality.value,
    wifiOnlyDownloads: wifiOnlyDownloads.value,
    showIds: showIds.value,
  })
  if (Preferences) {
    await Preferences.set({ key: 'settings', value: data })
  } else {
    localStorage.setItem('settings', data)
  }
}

export function useSettings() {
  if (import.meta.client && !loaded) {
    loadSettings()
  }

  return {
    audioQuality,
    wifiOnlyDownloads,
    showIds,
    loadSettings,
    saveSettings,
  }
}

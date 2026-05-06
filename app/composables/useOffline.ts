import { ref, readonly } from 'vue'

const isOffline = ref(false)
const connectionType = ref<string>('unknown')

let initialized = false

async function initCapacitorNetwork() {
  try {
    const { Network } = await import('@capacitor/network')
    const status = await Network.getStatus()
    isOffline.value = !status.connected
    connectionType.value = status.connectionType

    await Network.addListener('networkStatusChange', (status) => {
      isOffline.value = !status.connected
      connectionType.value = status.connectionType
    })
  } catch {
    // Capacitor not available — fall back to browser APIs
    isOffline.value = !navigator.onLine
    window.addEventListener('online', () => {
      isOffline.value = false
    })
    window.addEventListener('offline', () => {
      isOffline.value = true
    })
  }
}

export function useOffline() {
  if (import.meta.client && !initialized) {
    initialized = true
    initCapacitorNetwork()
  }

  return {
    isOffline: readonly(isOffline),
    connectionType: readonly(connectionType),
  }
}

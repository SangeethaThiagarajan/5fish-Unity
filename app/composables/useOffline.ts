import { ref, readonly } from 'vue'

const isOffline = ref(false)
const connectionType = ref<string>('unknown')

let initialized = false
let cleanupCapacitor: (() => void) | null = null

async function initCapacitorNetwork() {
  try {
    const { Network } = await import('@capacitor/network')
    const status = await Network.getStatus()
    isOffline.value = !status.connected
    connectionType.value = status.connectionType

    const handle = await Network.addListener('networkStatusChange', (status) => {
      isOffline.value = !status.connected
      connectionType.value = status.connectionType
    })

    cleanupCapacitor = () => handle.remove()
  } catch {
    // Capacitor not available — fall back to browser APIs
    isOffline.value = !navigator.onLine

    const onOnline = () => {
      isOffline.value = false
    }
    const onOffline = () => {
      isOffline.value = true
    }
    window.addEventListener('online', onOnline)
    window.addEventListener('offline', onOffline)

    cleanupCapacitor = () => {
      window.removeEventListener('online', onOnline)
      window.removeEventListener('offline', onOffline)
    }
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

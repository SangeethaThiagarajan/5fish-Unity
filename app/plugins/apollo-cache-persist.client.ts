import { persistCache } from 'apollo3-cache-persist'
import { get, set, del, createStore } from 'idb-keyval'

// Custom IndexedDB storage adapter using idb-keyval
const apolloStore = createStore('apollo-cache', 'cache')
const idbStorage = {
  getItem: (key: string) => get(key, apolloStore),
  setItem: (key: string, value: any) => set(key, value, apolloStore),
  removeItem: (key: string) => del(key, apolloStore),
}

export default defineNuxtPlugin(async () => {
  const { clients } = useApollo()
  const client = clients?.default

  if (!client) {
    console.warn('[apollo-cache-persist] No default Apollo client found')
    return
  }

  try {
    await persistCache({
      cache: client.cache,
      storage: idbStorage as any,
      debounce: 2000,
      maxSize: 10 * 1024 * 1024,
    })
  } catch (e) {
    console.warn('[apollo-cache-persist] Failed to restore cache:', e)
  }
})

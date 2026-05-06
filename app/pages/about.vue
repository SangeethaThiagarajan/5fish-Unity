<template>
  <div class="mx-auto pa-4" style="max-width: 600px">
    <v-btn variant="text" prepend-icon="mdi-arrow-left" class="mb-4" @click="$router.back()">
      {{ $t('back') }}
    </v-btn>

    <div class="text-center mb-6">
      <v-avatar size="80" rounded class="mb-3">
        <img src="/5fish.svg" alt="5fish" width="80" height="80" />
      </v-avatar>
      <h1 class="text-h5">5fish</h1>
      <div class="text-body-2 text-medium-emphasis">Listen to the Gospel in your language</div>
    </div>

    <v-list>
      <v-list-item>
        <v-list-item-title>Version</v-list-item-title>
        <v-list-item-subtitle>5fish Capacitor 1.0.0</v-list-item-subtitle>
      </v-list-item>
      <v-list-item>
        <v-list-item-title>Platform</v-list-item-title>
        <v-list-item-subtitle>{{ platform }}</v-list-item-subtitle>
      </v-list-item>

      <v-divider class="my-2" />
      <v-list-subheader>API Status</v-list-subheader>

      <v-list-item v-for="api in apiStatus" :key="api.name">
        <template #prepend>
          <v-icon
            :color="api.status === 'ok' ? 'success' : api.status === 'checking' ? 'grey' : 'error'"
            size="16"
            class="mr-3"
          >
            {{
              api.status === 'ok'
                ? 'mdi-check-circle'
                : api.status === 'checking'
                  ? 'mdi-progress-clock'
                  : 'mdi-alert-circle'
            }}
          </v-icon>
        </template>
        <v-list-item-title>{{ api.name }}</v-list-item-title>
        <v-list-item-subtitle>{{ api.latency ? `${api.latency}ms` : api.status }}</v-list-item-subtitle>
      </v-list-item>

      <v-divider class="my-2" />
      <v-list-subheader>Network</v-list-subheader>

      <v-list-item>
        <v-list-item-title>Connection</v-list-item-title>
        <v-list-item-subtitle>{{ networkType }}</v-list-item-subtitle>
      </v-list-item>
      <v-list-item>
        <v-list-item-title>Search indexes</v-list-item-title>
        <v-list-item-subtitle>{{ indexStatus }}</v-list-item-subtitle>
      </v-list-item>

      <v-divider class="my-2" />

      <v-list-item>
        <v-list-item-title>Website</v-list-item-title>
        <v-list-item-subtitle>fivefish.org</v-list-item-subtitle>
      </v-list-item>
      <v-list-item>
        <v-list-item-title>Developer</v-list-item-title>
        <v-list-item-subtitle>Global Recordings Network</v-list-item-subtitle>
      </v-list-item>
    </v-list>

    <v-btn variant="tonal" block class="mt-4" @click="copyDiagnostics"> Copy diagnostics </v-btn>

    <v-snackbar v-model="copied" color="success" :timeout="2000"> Copied to clipboard </v-snackbar>
  </div>
</template>

<script setup lang="ts">
const platform = ref('Web')
const networkType = ref('checking...')
const copied = ref(false)
const { dataSourceLoadStates } = useGapSearch()

interface ApiCheck {
  name: string
  status: 'checking' | 'ok' | 'error'
  latency?: number
}
const apiStatus = ref<ApiCheck[]>([
  { name: 'GRN GraphQL', status: 'checking' },
  { name: 'Arclight (Jesus Film)', status: 'checking' },
  { name: 'Bible Brain (DBP)', status: 'checking' },
])

const indexStatus = computed(() => {
  const states = dataSourceLoadStates.value
  const loaded = Object.values(states).filter((s) => s === 'loaded').length
  const total = Object.keys(states).length
  if (total === 0) return 'Not initialized'
  if (loaded === total) return `${loaded}/${total} loaded`
  return `${loaded}/${total} loaded (loading...)`
})

async function checkApi(index: number, url: string) {
  const start = Date.now()
  try {
    const res = await fetch(url, { method: 'HEAD', signal: AbortSignal.timeout(5000) })
    apiStatus.value[index] = {
      ...apiStatus.value[index],
      status: res.ok ? 'ok' : 'error',
      latency: Date.now() - start,
    }
  } catch {
    apiStatus.value[index] = {
      ...apiStatus.value[index],
      status: 'error',
      latency: Date.now() - start,
    }
  }
}

async function copyDiagnostics() {
  const lines = [
    '5fish Capacitor Diagnostics',
    `Version: 1.0.0`,
    `Platform: ${platform.value}`,
    `Network: ${networkType.value}`,
    `Indexes: ${indexStatus.value}`,
    '',
    'API Status:',
    ...apiStatus.value.map((a) => `  ${a.name}: ${a.status}${a.latency ? ` (${a.latency}ms)` : ''}`),
    '',
    `Date: ${new Date().toISOString()}`,
  ]
  try {
    await navigator.clipboard.writeText(lines.join('\n'))
    copied.value = true
  } catch {}
}

onMounted(async () => {
  try {
    const { Capacitor } = await import('@capacitor/core')
    platform.value = Capacitor.getPlatform()
  } catch {}

  try {
    const { Network } = await import('@capacitor/network')
    const status = await Network.getStatus()
    networkType.value = status.connected
      ? `${status.connectionType}${status.connectionType === 'wifi' ? '' : ' (mobile)'}`
      : 'Offline'
  } catch {
    networkType.value = navigator.onLine ? 'Online' : 'Offline'
  }

  // Ping APIs
  checkApi(0, 'https://gql.globalrecordings.net/graphql?apiKey=428f309194064f82692a11e954cdb257')
  checkApi(1, 'https://api.arclight.org/v2/media-languages?apiKey=55f6e09eadeaf1.19492573&limit=1')
  checkApi(2, 'https://4.dbt.io/api/bibles?key=6be3cdbff4ef2d5beb0c0d328cc1d584&v=4&limit=1')
})
</script>

<template>
  <div class="mx-auto pa-4" style="max-width: 600px">
    <v-btn variant="text" prepend-icon="mdi-arrow-left" class="mb-4" @click="$router.back()">
      {{ $t('back') }}
    </v-btn>

    <h1 class="text-h5 mb-4">Settings</h1>

    <v-list>
      <v-list-subheader>Playback</v-list-subheader>
      <v-list-item>
        <v-list-item-title>Audio Quality</v-list-item-title>
        <v-list-item-subtitle>Higher quality uses more data</v-list-item-subtitle>
        <template #append>
          <v-select
            v-model="audioQuality"
            :items="['Auto', 'High', 'Low']"
            density="compact"
            variant="outlined"
            style="max-width: 120px"
            hide-details
            @update:model-value="saveSettings"
          />
        </template>
      </v-list-item>

      <v-divider class="my-2" />
      <v-list-subheader>Downloads</v-list-subheader>
      <v-list-item>
        <v-list-item-title>Download over WiFi only</v-list-item-title>
        <v-list-item-subtitle>Prevent downloads on mobile data</v-list-item-subtitle>
        <template #append>
          <v-switch v-model="wifiOnlyDownloads" hide-details color="primary" @update:model-value="saveSettings" />
        </template>
      </v-list-item>

      <v-divider class="my-2" />
      <v-list-subheader>Developer</v-list-subheader>
      <v-list-item>
        <v-list-item-title>Show IDs</v-list-item-title>
        <v-list-item-subtitle>Display internal identifiers (script numbers, etc.) in the UI</v-list-item-subtitle>
        <template #append>
          <v-switch v-model="showIds" hide-details color="primary" @update:model-value="saveSettings" />
        </template>
      </v-list-item>

      <v-divider class="my-2" />
      <v-list-subheader>Storage</v-list-subheader>
      <v-list-item @click="clearCache">
        <v-list-item-title>Clear cached data</v-list-item-title>
        <v-list-item-subtitle>Free up storage space by clearing cached images and search indexes</v-list-item-subtitle>
      </v-list-item>

      <v-divider class="my-2" />
      <v-list-subheader>About</v-list-subheader>
      <v-list-item>
        <v-list-item-title>Version</v-list-item-title>
        <v-list-item-subtitle>5fish Capacitor 1.0.0</v-list-item-subtitle>
      </v-list-item>
      <v-list-item>
        <v-list-item-title>Platform</v-list-item-title>
        <v-list-item-subtitle>{{ platform }}</v-list-item-subtitle>
      </v-list-item>
    </v-list>

    <v-snackbar v-model="cacheCleared" color="success" :timeout="2000"> Cache cleared </v-snackbar>
  </div>
</template>

<script setup lang="ts">
const { audioQuality, wifiOnlyDownloads, showIds, saveSettings, loadSettings } = useSettings()
const platform = ref('Web')
const cacheCleared = ref(false)

onMounted(async () => {
  await loadSettings()
  try {
    const { Capacitor } = await import('@capacitor/core')
    platform.value = Capacitor.getPlatform()
  } catch {}
})

async function clearCache() {
  try {
    const { Preferences } = await import('@capacitor/preferences')
    await Preferences.remove({ key: 'programCache' })
  } catch {
    try {
      localStorage.removeItem('programCache')
    } catch {}
  }
  cacheCleared.value = true
}
</script>

<template>
  <v-app>
    <v-main :style="mainStyle">
      <OfflineBanner />
      <NuxtErrorBoundary>
        <template #error="{ error }">
          <GapUiError :error="error" :redirect="$route" />
        </template>
        <slot />
      </NuxtErrorBoundary>
    </v-main>

    <v-bottom-navigation grow color="primary" style="padding-bottom: env(safe-area-inset-bottom)">
      <v-btn :to="localePath('/')" value="discover">
        <v-icon>mdi-magnify</v-icon>
        <span>Discover</span>
      </v-btn>
      <v-btn :to="localePath('/library')" value="library">
        <v-icon>mdi-bookshelf</v-icon>
        <span>My Library</span>
      </v-btn>
      <v-btn :to="localePath('/more')" value="more">
        <v-icon>mdi-menu</v-icon>
        <span>{{ $t('more') }}</span>
      </v-btn>
    </v-bottom-navigation>
  </v-app>
</template>

<script setup lang="ts">
const localePath = useLocalePath()
const { currentTrack } = useNowPlaying()
const { loadState, loadIndexes } = useGapSearch()

// Add extra bottom padding when mini player is visible so content isn't hidden
const mainStyle = computed(() => {
  const base =
    'min-height: 300px; padding-top: env(safe-area-inset-top); padding-left: env(safe-area-inset-left); padding-right: env(safe-area-inset-right);'
  if (currentTrack.value) {
    return base + ' padding-bottom: 56px;'
  }
  return base
})

onMounted(async () => {
  const disableIndexLoadCookie = useCookie('disableIndexLoad')
  if (loadState.value === 'unloaded' && !(disableIndexLoadCookie.value === true)) {
    loadIndexes()
  }
})
</script>

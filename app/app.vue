<template>
  <NuxtLoadingIndicator />
  <!-- Mini Now Playing Bar -->
  <div
    v-if="showMiniPlayer"
    class="now-playing-bar"
    @click="navigateTo(`/program/${currentProgram.id}`)"
  >
    <div class="d-flex align-center px-3 py-2">
      <v-avatar size="36" rounded class="mr-3 flex-shrink-0">
        <img
          v-if="currentProgram.thumbUrl"
          :src="resolveThumbUrl(currentProgram.thumbUrl)"
          style="width: 100%; height: 100%; object-fit: cover"
        />
        <v-icon v-else size="20">mdi-music-note</v-icon>
      </v-avatar>
      <div class="flex-grow-1 overflow-hidden mr-2">
        <div class="text-body-2 font-weight-medium text-truncate">{{ currentTrack.name }}</div>
        <div class="text-caption text-medium-emphasis text-truncate">{{ currentProgram.name }}</div>
      </div>
      <v-btn icon variant="text" size="small" @click.stop="playPrevious" :disabled="!hasPrevious">
        <v-icon size="20">mdi-skip-previous</v-icon>
      </v-btn>
      <v-btn icon variant="text" size="small" @click.stop="togglePlayPause">
        <v-icon size="24">{{ isPlaying ? 'mdi-pause' : 'mdi-play' }}</v-icon>
      </v-btn>
      <v-btn icon variant="text" size="small" @click.stop="playNext" :disabled="!hasNext">
        <v-icon size="20">mdi-skip-next</v-icon>
      </v-btn>
      <v-btn icon variant="text" size="x-small" @click.stop="stopPlayback">
        <v-icon size="16">mdi-close</v-icon>
      </v-btn>
    </div>
  </div>
  <GapUi />
</template>

<script setup lang="ts">
const { resolve: resolveThumb } = useThumbUrl()
const {
  currentTrack, currentProgram, isPlaying, hasNext, hasPrevious,
  togglePlayPause, stopPlayback, playNext, playPrevious,
} = useNowPlaying()

const showMiniPlayer = computed(() => {
  if (!currentTrack.value || !currentProgram.value) return false
  // Don't show the mini-player for language samples — there's no program page
  // to open when the user taps the bar.
  if (currentTrack.value.id?.startsWith('sample-')) return false
  return true
})

function resolveThumbUrl(url: string): string {
  if (!url) return url
  const local = resolveThumb(url)
  if (local && local !== url) return local
  if (url.startsWith('http') || url.startsWith('/')) return url
  return gapUrl(url).value || url
}
</script>

<style>
.now-playing-bar {
  position: fixed;
  bottom: calc(56px + env(safe-area-inset-bottom, 0px)); /* above bottom nav */
  left: 0;
  right: 0;
  z-index: 1005;
  background: rgb(var(--v-theme-primaryContainer));
  border-top: 1px solid rgba(var(--v-theme-on-primaryContainer), 0.12);
  cursor: pointer;
  padding-bottom: 0;
}
</style>

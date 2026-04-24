<template>
  <v-list v-if="tracks.length > 0">
    <v-list-item
      v-for="(track, index) in tracks"
      :key="index"
      :title="track.title"
      :subtitle="track.duration"
    >
      <template #prepend>
        <v-btn
          icon
          variant="text"
          size="small"
          :loading="currentTrack === index && isPlaying === null"
          @click="playTrack(index)"
        >
          <v-icon>{{ currentTrack === index && isPlaying ? 'mdi-pause' : 'mdi-play' }}</v-icon>
        </v-btn>
      </template>
      <template #append>
        <v-btn
          v-if="track.downloadUrl"
          icon
          variant="text"
          size="small"
          :href="track.downloadUrl"
          target="_blank"
        >
          <v-icon>mdi-download</v-icon>
        </v-btn>
      </template>
    </v-list-item>
  </v-list>

  <audio
    ref="audioEl"
    @play="isPlaying = true"
    @pause="isPlaying = false"
    @ended="onTrackEnded"
  />
</template>

<script setup lang="ts">
export interface Track {
  title: string
  duration?: string
  url: string
  downloadUrl?: string
}

const props = defineProps<{
  tracks: Track[]
}>()

const audioEl = ref<HTMLAudioElement>()
const currentTrack = ref(-1)
const isPlaying = ref(false)

function playTrack(index: number) {
  if (!audioEl.value) return

  if (currentTrack.value === index && isPlaying.value) {
    audioEl.value.pause()
    return
  }

  currentTrack.value = index
  audioEl.value.src = props.tracks[index].url
  audioEl.value.play()
}

function onTrackEnded() {
  isPlaying.value = false
  if (currentTrack.value < props.tracks.length - 1) {
    playTrack(currentTrack.value + 1)
  }
}
</script>

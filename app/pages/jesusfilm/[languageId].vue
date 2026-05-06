<template>
  <div class="mx-auto pa-4" style="max-width: 900px">
    <v-btn variant="text" prepend-icon="mdi-arrow-left" @click="router.back()" class="mb-2">
      {{ $t('back') }}
    </v-btn>

    <h1 class="text-h5 mb-1">Jesus Film</h1>
    <div class="text-subtitle-2 text-medium-emphasis mb-4">{{ languageName }}</div>

    <v-progress-linear v-if="loading" indeterminate color="primary" class="mb-4" />

    <v-alert v-if="error" type="error" variant="tonal" class="mb-4">{{ error }}</v-alert>

    <template v-if="videos.length > 0">
      <v-card
        v-for="video in videos"
        :key="video.mediaComponentId"
        class="mb-3"
        rounded="lg"
        @click="navigateTo(`/video/${video.mediaComponentId}?lang=${jfLanguageId}`)"
      >
        <img
          v-if="video.imageUrls?.mobileCinematicHigh"
          :src="video.imageUrls.mobileCinematicHigh"
          style="width: 100%; aspect-ratio: 16/9; object-fit: cover"
          class="rounded-t-lg"
        />
        <div class="pa-3">
          <div class="text-body-1 font-weight-medium">{{ video.title }}</div>
          <div v-if="video.shortDescription" class="text-body-2 text-medium-emphasis mt-1">
            {{ video.shortDescription }}
          </div>
          <v-chip
            v-if="video.lengthInMilliseconds"
            size="x-small"
            variant="tonal"
            class="mt-2"
            prepend-icon="mdi-clock-outline"
          >
            {{ formatDuration(video.lengthInMilliseconds) }}
          </v-chip>
        </div>
      </v-card>
    </template>

    <v-alert v-else-if="!loading && !error" type="info" variant="tonal">
      No Jesus Film videos available for this language.
    </v-alert>
  </div>
</template>

<script setup lang="ts">
const route = useRoute()
const router = useRouter()
const languageId = route.params.languageId as string
const { getLanguageId, getVideos } = useJesusFilm()

const loading = ref(true)
const error = ref('')
const videos = ref<any[]>([])
const jfLanguageId = ref(529)
const languageName = ref('')

function formatDuration(ms: number): string {
  const totalMin = Math.round(ms / 60000)
  if (totalMin < 60) return `${totalMin} min`
  const h = Math.floor(totalMin / 60)
  const m = totalMin % 60
  return `${h}h ${m}m`
}

onMounted(async () => {
  try {
    // Get language name from query
    languageName.value = (route.query.name as string) || languageId

    // Get ISO code from query (passed from the language page)
    const iso3 = (route.query.iso as string) || 'eng'
    jfLanguageId.value = await getLanguageId(iso3)

    // Fetch available videos
    videos.value = await getVideos(jfLanguageId.value)
  } catch (e: any) {
    error.value = e.message || 'Failed to load videos'
  } finally {
    loading.value = false
  }
})
</script>

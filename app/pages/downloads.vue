<template>
  <div class="mx-auto pa-4" style="max-width: 600px">
    <v-btn variant="text" prepend-icon="mdi-arrow-left" @click="$router.back()" class="mb-4">
      {{ $t('back') }}
    </v-btn>

    <h1 class="text-h5 mb-4">Downloads</h1>

    <!-- Active downloads -->
    <template v-if="activeDownloads.length > 0">
      <h2 class="text-subtitle-1 font-weight-medium mb-2">Downloading</h2>
      <v-card v-for="dl in activeDownloads" :key="dl.id" class="mb-2" rounded="lg">
        <div class="d-flex align-center pa-3">
          <v-progress-circular
            :model-value="dl.progress"
            size="40"
            width="3"
            color="primary"
            class="mr-3"
          />
          <div class="flex-grow-1 overflow-hidden">
            <div class="text-body-2 font-weight-medium text-truncate">{{ dl.label || `Track ${dl.id}` }}</div>
            <div class="text-caption text-medium-emphasis">{{ dl.progress }}%</div>
          </div>
        </div>
      </v-card>
    </template>

    <!-- Downloaded programs -->
    <template v-if="allPrograms.length > 0">
      <h2 class="text-subtitle-1 font-weight-medium mb-2 mt-4">Downloaded Programs</h2>
      <v-card
        v-for="program in allPrograms"
        :key="program.id"
        class="mb-2"
        rounded="lg"
        @click="navigateTo(`/program/${program.id}`)"
      >
        <div class="d-flex align-center pa-3">
          <v-avatar size="48" rounded class="mr-3 flex-shrink-0">
            <img
              v-if="program.thumbUrl"
              :src="resolveThumbUrl(program.thumbUrl)"
              style="width: 100%; height: 100%; object-fit: cover"
            />
            <v-icon v-else color="success">mdi-check-circle</v-icon>
          </v-avatar>
          <div class="flex-grow-1 overflow-hidden">
            <div class="text-body-2 font-weight-medium text-truncate">{{ program.name }}</div>
            <div class="text-caption text-medium-emphasis">{{ program.langName }}</div>
          </div>
          <v-icon size="20" class="ml-2">mdi-chevron-right</v-icon>
        </div>
      </v-card>
    </template>

    <div v-if="activeDownloads.length === 0 && allPrograms.length === 0"
      class="text-center pa-8 text-medium-emphasis"
    >
      <v-icon size="48" class="mb-4">mdi-download-circle-outline</v-icon>
      <div class="text-body-1">No downloads</div>
      <div class="text-body-2 mt-1">Downloaded tracks will appear here</div>
    </div>
  </div>
</template>

<script setup lang="ts">
const { downloadStates, getCompletedDownloads, reconcileOnResume } = useTrackDownload()
const { downloadedPrograms, init, markProgramDownloaded } = useLibrary()
const { resolve: resolveThumb } = useThumbUrl()

const manifestPrograms = ref<Array<{ id: string; name: string; langName?: string; thumbUrl?: string }>>([])

function resolveThumbUrl(url: string): string {
  if (!url) return url
  const local = resolveThumb(url)
  if (local && local !== url) return local
  if (url.startsWith('http') || url.startsWith('/')) return url
  return gapUrl(url).value || url
}

const activeDownloads = computed(() =>
  Object.entries(downloadStates)
    .filter(([_, s]) => s.status === 'downloading')
    .map(([id, s]) => ({ id, ...s })),
)

// Merge library-tracked downloads with manifest-discovered downloads
const allPrograms = computed(() => {
  const seen = new Set(downloadedPrograms.value.map(p => p.id))
  const merged = [...downloadedPrograms.value]
  for (const mp of manifestPrograms.value) {
    if (!seen.has(mp.id)) {
      merged.push(mp)
    }
  }
  return merged
})

onMounted(async () => {
  await init()

  // Reconcile download states with filesystem (handles background completions)
  await reconcileOnResume()

  // Scan manifest for programs that completed via background download
  // but were never recorded in the library (JS context was killed)
  const completed = await getCompletedDownloads()
  manifestPrograms.value = completed.map(c => ({
    id: c.programId,
    name: c.name,
    langName: c.langName,
    thumbUrl: c.thumbUrl,
  }))

  // Sync any manifest-only entries into the library for future consistency
  for (const entry of completed) {
    const inLibrary = downloadedPrograms.value.some(p => p.id === entry.programId)
    if (!inLibrary) {
      await markProgramDownloaded(
        entry.langNo || entry.programId,
        entry.langName || '',
        {
          id: entry.programId,
          name: entry.name,
          langName: entry.langName,
          thumbUrl: entry.thumbUrl,
          downloaded: true,
        },
      )
    }
  }
})
</script>

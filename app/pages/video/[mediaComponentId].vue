<template>
  <div class="mx-auto" style="max-width: 900px">
    <v-btn
      variant="text"
      prepend-icon="mdi-arrow-left"
      @click="router.back()"
      class="mb-2 ml-2 mt-2"
    >
      {{ $t('back') }}
    </v-btn>

    <template v-if="loading">
      <v-progress-linear indeterminate color="primary" class="mb-4" />
      <div class="text-center pa-8 text-medium-emphasis">Loading video...</div>
    </template>

    <template v-else-if="error">
      <v-alert type="error" variant="tonal" class="ma-4">
        {{ error }}
      </v-alert>
    </template>

    <template v-else>
      <!-- Video Player -->
      <div class="video-container" :class="{ 'fullscreen': isFullscreen }">
        <video
          ref="videoEl"
          :poster="posterUrl"
          controls
          playsinline
          preload="metadata"
          class="video-player"
          crossorigin="anonymous"
          @ended="onEnded"
          @error="onVideoError"
        >
          <track
            v-for="sub in subtitles"
            :key="sub.languageId"
            kind="subtitles"
            :src="sub.url"
            :srclang="sub.languageTag"
            :label="sub.languageName"
          />
        </video>
      </div>

      <!-- Video Info -->
      <div class="pa-4">
        <h1 class="text-h5">{{ videoTitle }}</h1>
        <div v-if="videoDescription" class="text-body-2 text-medium-emphasis mt-2">
          {{ videoDescription }}
        </div>

        <div class="d-flex align-center ga-3 mt-3">
          <v-chip v-if="duration" size="small" variant="tonal" prepend-icon="mdi-clock-outline">
            {{ duration }}
          </v-chip>
          <v-btn
            v-if="shareUrl"
            variant="tonal"
            size="small"
            prepend-icon="mdi-share-variant"
            @click="share"
          >
            Share
          </v-btn>
        </div>
      </div>

      <!-- Quality Selection -->
      <div v-if="qualities.length > 1" class="px-4 pb-4">
        <div class="text-caption text-medium-emphasis mb-2">Quality</div>
        <v-btn-toggle v-model="selectedQuality" mandatory density="compact" variant="outlined">
          <v-btn v-for="q in qualities" :key="q.label" :value="q.url" size="small">
            {{ q.label }}
          </v-btn>
        </v-btn-toggle>
      </div>

      <!-- Subtitle Selection -->
      <div v-if="subtitles.length > 0" class="px-4 pb-4">
        <div class="text-caption text-medium-emphasis mb-2">Subtitles</div>
        <v-menu>
          <template #activator="{ props }">
            <v-btn
              v-bind="props"
              variant="outlined"
              size="small"
              prepend-icon="mdi-subtitles-outline"
              append-icon="mdi-chevron-down"
            >
              {{ activeSubtitleLabel }}
            </v-btn>
          </template>
          <v-list density="compact" max-height="300">
            <v-list-item @click="setSubtitle(-1)">
              <v-list-item-title>Off</v-list-item-title>
            </v-list-item>
            <v-divider />
            <v-list-item
              v-for="(sub, idx) in subtitles"
              :key="sub.languageId"
              :active="activeSubtitleIndex === idx"
              @click="setSubtitle(idx)"
            >
              <v-list-item-title>{{ sub.languageName }}</v-list-item-title>
            </v-list-item>
          </v-list>
        </v-menu>
      </div>

      <!-- Other Videos in this Language -->
      <div v-if="otherVideos.length > 0" class="px-4 pb-4">
        <div class="text-subtitle-2 text-medium-emphasis mb-2">More Videos</div>
        <v-card
          v-for="video in otherVideos"
          :key="video.mediaComponentId"
          class="mb-2"
          rounded="lg"
          @click="navigateTo(`/video/${video.mediaComponentId}?lang=${jfLanguageId}`)"
        >
          <div class="d-flex align-center pa-3">
            <v-avatar size="56" rounded class="mr-3 flex-shrink-0">
              <img
                v-if="video.imageUrls?.thumbnail"
                :src="video.imageUrls.thumbnail"
                style="width: 100%; height: 100%; object-fit: cover"
              />
              <v-icon v-else>mdi-movie-open</v-icon>
            </v-avatar>
            <div class="flex-grow-1 overflow-hidden">
              <div class="text-body-2 font-weight-medium text-truncate">{{ video.title }}</div>
              <div v-if="video.lengthInMilliseconds" class="text-caption text-medium-emphasis">
                {{ formatDuration(video.lengthInMilliseconds) }}
              </div>
            </div>
            <v-icon size="20" class="ml-2">mdi-chevron-right</v-icon>
          </div>
        </v-card>
      </div>
    </template>
  </div>
</template>

<script setup lang="ts">
const route = useRoute()
const router = useRouter()
const mediaComponentId = route.params.mediaComponentId as string
const { getLanguageId, getVideos, getStreamingUrls } = useJesusFilm()

let hlsInstance: any = null

const loading = ref(true)
const error = ref('')
const videoUrl = ref<string | null>(null)
const posterUrl = ref('')
const videoTitle = ref('')
const videoDescription = ref('')
const shareUrl = ref<string | null>(null)
const jfLanguageId = ref(529)
const otherVideos = ref<any[]>([])
const isFullscreen = ref(false)
const videoEl = ref<HTMLVideoElement | null>(null)

interface QualityOption { label: string; url: string }
const qualities = ref<QualityOption[]>([])
const selectedQuality = ref('')

interface SubtitleOption { languageId: number; languageName: string; languageTag: string; url: string }
const subtitles = ref<SubtitleOption[]>([])
const activeSubtitleIndex = ref(-1)

const activeSubtitleLabel = computed(() => {
  if (activeSubtitleIndex.value < 0) return 'Off'
  return subtitles.value[activeSubtitleIndex.value]?.languageName || 'Off'
})

function setSubtitle(index: number) {
  activeSubtitleIndex.value = index
  if (!videoEl.value) return
  const tracks = videoEl.value.textTracks
  for (let i = 0; i < tracks.length; i++) {
    tracks[i].mode = i === index ? 'showing' : 'hidden'
  }
}

async function setVideoSource(url: string) {
  if (!videoEl.value) return

  // Destroy previous HLS instance if any
  if (hlsInstance) {
    hlsInstance.destroy()
    hlsInstance = null
  }

  const isHls = url.includes('.m3u8')

  if (isHls && !videoEl.value.canPlayType('application/vnd.apple.mpegurl')) {
    // Non-Safari: use HLS.js
    try {
      const Hls = (await import('hls.js')).default
      if (Hls.isSupported()) {
        hlsInstance = new Hls()
        hlsInstance.loadSource(url)
        hlsInstance.attachMedia(videoEl.value)
      } else {
        // Fallback to direct src (will likely fail)
        videoEl.value.src = url
      }
    } catch {
      videoEl.value.src = url
    }
  } else {
    videoEl.value.src = url
  }
}

watch(selectedQuality, async (url) => {
  if (url && url !== videoUrl.value) {
    const currentTime = videoEl.value?.currentTime || 0
    videoUrl.value = url
    await nextTick()
    await setVideoSource(url)
    if (videoEl.value) {
      videoEl.value.currentTime = currentTime
      videoEl.value.play().catch(() => {})
    }
  }
})

function formatDuration(ms: number): string {
  const totalMin = Math.round(ms / 60000)
  if (totalMin < 60) return `${totalMin} min`
  const h = Math.floor(totalMin / 60)
  const m = totalMin % 60
  return `${h}h ${m}m`
}

function onEnded() {
  // Could auto-play next video
}

function onVideoError() {
  error.value = 'Failed to load video. Please check your connection.'
}

async function share() {
  if (!shareUrl.value) return
  try {
    const { Share } = await import('@capacitor/share')
    await Share.share({
      title: videoTitle.value,
      url: shareUrl.value,
      dialogTitle: 'Share video',
    })
  } catch {
    try { await navigator.clipboard.writeText(shareUrl.value) } catch {}
  }
}

onUnmounted(() => {
  if (hlsInstance) {
    hlsInstance.destroy()
    hlsInstance = null
  }
})

onMounted(async () => {
  try {
    // Get language ID from query params or default to English
    const langParam = route.query.lang as string
    if (langParam) {
      jfLanguageId.value = Number(langParam)
    }

    // Fetch streaming URLs
    const urls = await getStreamingUrls(mediaComponentId, jfLanguageId.value)
    shareUrl.value = urls.shareUrl

    // Build quality options from MP4 sources (deduplicate by URL)
    const mp4s = urls.mp4.filter(m => m.url)
    const seen = new Set<string>()
    const uniqueMp4s = mp4s.filter(m => {
      if (seen.has(m.url)) return false
      seen.add(m.url)
      return true
    })
    if (uniqueMp4s.length > 0) {
      const sorted = [...uniqueMp4s].sort((a, b) => a.bitrate - b.bitrate)
      qualities.value = sorted.map((m) => {
        // Extract resolution label from URL (e.g. "720p" from ".../720p.mp4")
        const resMatch = m.url.match(/\/(\d+p)\.mp4/)
        const label = resMatch ? resMatch[1] : `${Math.round(m.bitrate / 1000)}k`
        return { label, url: m.url }
      })
    }

    // Set subtitles (sorted alphabetically by language name)
    subtitles.value = [...urls.subtitles].sort((a, b) => a.languageName.localeCompare(b.languageName))

    // Set video URL (prefer HLS for adaptive, fall back to MP4)
    if (urls.hls) {
      videoUrl.value = urls.hls
    } else if (uniqueMp4s.length > 0) {
      const sorted = [...uniqueMp4s].sort((a, b) => a.bitrate - b.bitrate)
      const mid = Math.min(1, sorted.length - 1)
      videoUrl.value = sorted[mid].url
      selectedQuality.value = sorted[mid].url
    }

    // Fetch video metadata + other videos for this language
    const videos = await getVideos(jfLanguageId.value)
    const current = videos.find(v => v.mediaComponentId === mediaComponentId)
    if (current) {
      videoTitle.value = current.title
      videoDescription.value = current.longDescription || current.shortDescription
      posterUrl.value = current.imageUrls?.mobileCinematicHigh || current.imageUrls?.thumbnail || ''
    } else {
      videoTitle.value = mediaComponentId
    }

    otherVideos.value = videos.filter(v => v.mediaComponentId !== mediaComponentId)
  } catch (e: any) {
    error.value = e.message || 'Failed to load video'
  } finally {
    loading.value = false
    // Wait for video element to render, then set source (needed for HLS.js)
    if (videoUrl.value) {
      await nextTick()
      await setVideoSource(videoUrl.value)
    }
  }
})
</script>

<style scoped>
.video-container {
  width: 100%;
  background: #000;
  aspect-ratio: 16 / 9;
}

.video-player {
  width: 100%;
  height: 100%;
  object-fit: contain;
}
</style>

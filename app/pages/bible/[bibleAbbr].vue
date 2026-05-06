<template>
  <div class="mx-auto" style="max-width: 900px">
    <div class="d-flex align-center pa-2">
      <v-btn variant="text" prepend-icon="mdi-arrow-left" @click="router.back()">
        {{ $t('back') }}
      </v-btn>
      <v-spacer />
      <div class="text-end">
        <div class="text-body-2 font-weight-medium">{{ bibleName }}</div>
        <div v-if="languageName" class="text-caption text-medium-emphasis">{{ languageName }}</div>
      </div>
    </div>

    <template v-if="loading">
      <v-progress-linear indeterminate color="primary" />
    </template>

    <template v-else-if="error">
      <v-alert type="error" variant="tonal" class="ma-4">{{ error }}</v-alert>
    </template>

    <template v-else>
      <!-- Book/Chapter Picker -->
      <div class="px-4 pb-2">
        <div class="d-flex ga-2">
          <v-select
            v-model="selectedBook"
            :items="books"
            item-title="bookName"
            item-value="bookId"
            label="Book"
            density="compact"
            variant="outlined"
            hide-details
            style="max-width: 200px"
            @update:model-value="onBookChange"
          />
          <v-select
            v-model="selectedChapter"
            :items="currentChapters"
            label="Chapter"
            density="compact"
            variant="outlined"
            hide-details
            style="max-width: 100px"
            @update:model-value="loadChapter"
          />
        </div>
      </div>

      <!-- Audio Player -->
      <div v-if="audioUrl" class="px-4 pb-2">
        <v-card color="primaryContainer" rounded="lg" class="pa-3">
          <div class="d-flex align-center">
            <v-btn icon size="large" variant="text" @click="toggleAudio">
              <v-icon size="28">{{ audioPlaying ? 'mdi-pause' : 'mdi-play' }}</v-icon>
            </v-btn>
            <div class="flex-grow-1 ml-2">
              <div class="text-body-2 font-weight-medium">{{ selectedBookName }} {{ selectedChapter }}</div>
              <div class="text-caption text-medium-emphasis">
                {{ isChapterDownloaded ? 'Downloaded' : 'Audio' }}
              </div>
            </div>
            <v-btn icon size="small" variant="text" :disabled="!hasPrevChapter" @click="prevChapter">
              <v-icon>mdi-skip-previous</v-icon>
            </v-btn>
            <v-btn icon size="small" variant="text" :disabled="!hasNextChapter" @click="nextChapter">
              <v-icon>mdi-skip-next</v-icon>
            </v-btn>
            <!-- Download button -->
            <v-btn
              v-if="!isChapterDownloaded && downloadProgress === null"
              icon
              size="small"
              variant="text"
              @click="downloadChapter"
            >
              <v-icon>mdi-download</v-icon>
            </v-btn>
            <v-progress-circular
              v-else-if="downloadProgress !== null"
              :model-value="downloadProgress"
              size="24"
              width="3"
              color="primary"
              class="mx-1"
            />
            <v-icon v-else color="primary" size="20" class="mx-1">mdi-check-circle</v-icon>
          </div>
        </v-card>
      </div>

      <!-- Verse Text -->
      <div v-if="chapterLoading" class="pa-4">
        <v-progress-linear indeterminate color="primary" />
      </div>
      <div v-else-if="verses.length > 0" class="px-4 pb-8">
        <div class="bible-text">
          <span
            v-for="verse in verses"
            :key="verse.verseStart"
            :ref="
              (el) => {
                if (verse.verseStart === activeVerseNum) activeVerseEl = el as Element | null
              }
            "
            class="verse"
            :class="{ 'verse-active': activeVerseNum === verse.verseStart }"
          >
            <sup class="verse-num">{{ verse.verseStart }}</sup>
            {{ verse.verseText + ' ' }}
          </span>
        </div>
      </div>
      <div v-else-if="audioUrl" class="px-4 pb-4">
        <v-alert type="info" variant="tonal">
          Text is not available for this Bible. Audio playback is available above.
        </v-alert>
      </div>

      <!-- Chapter Navigation -->
      <div class="d-flex justify-center ga-4 pb-4">
        <v-btn variant="tonal" :disabled="!hasPrevChapter" @click="prevChapter"> Previous Chapter </v-btn>
        <v-btn variant="tonal" :disabled="!hasNextChapter" @click="nextChapter"> Next Chapter </v-btn>
      </div>

      <!-- Copyright -->
      <div v-if="copyright" class="px-4 pb-8">
        <!-- eslint-disable-next-line vue/no-v-html -- copyright string from DBL/DBP Bible API; trusted source, may contain formatting markup -->
        <div class="text-caption text-medium-emphasis text-center" v-html="copyright" />
      </div>
    </template>

    <!-- Hidden audio element -->
    <audio ref="audioEl" :src="audioUrl || undefined" @ended="onAudioEnded" />
  </div>
</template>

<script setup lang="ts">
const route = useRoute()
const router = useRouter()
const bibleAbbr = route.params.bibleAbbr as string
const { getFilesets, getAudioChapter, getTextChapter, detectApiType } = useBible()

const loading = ref(true)
const chapterLoading = ref(false)
const error = ref('')
const bibleName = ref(bibleAbbr)
const languageName = ref('')
const books = ref<Array<{ bookId: string; bookName: string; testament: string; chapters: number[] }>>([])
const audioFileset = ref<string | null>(null)
const textFileset = ref<string | null>(null)
const selectedBook = ref('')
const selectedChapter = ref(1)
const verses = ref<Array<{ bookId: string; bookName: string; chapter: number; verseStart: number; verseText: string }>>(
  [],
)
const audioUrl = ref<string | null>(null)
const audioPlaying = ref(false)
const audioEl = ref<HTMLAudioElement | null>(null)
const streamingUrl = ref<string | null>(null) // original remote URL for download
const isChapterDownloaded = ref(false)
const downloadProgress = ref<number | null>(null)
const copyright = ref<string | undefined>()
const timeCodes = ref<Array<{ verseId: string; start: number; end: number }>>([])
const activeVerseNum = ref<number | null>(null)
const activeVerseEl = ref<Element | null>(null)
const bibleSource = ref<'dbp' | 'dbl'>('dbp')

// Auto-scroll to active verse during audio playback
watch(activeVerseNum, () => {
  nextTick(() => {
    if (activeVerseEl.value && audioPlaying.value) {
      activeVerseEl.value.scrollIntoView({ behavior: 'smooth', block: 'center' })
    }
  })
})

let Filesystem: any = null
let FsDirectory: any = null

async function ensureFilesystem() {
  if (Filesystem) return
  try {
    const mod = await import('@capacitor/filesystem')
    Filesystem = mod.Filesystem
    FsDirectory = mod.Directory
  } catch {}
}

function chapterPath(book: string, chapter: number) {
  return `bible/${bibleAbbr}/${book}_${chapter}.mp3`
}

async function checkDownloaded(book: string, chapter: number): Promise<string | null> {
  await ensureFilesystem()
  if (!Filesystem) return null
  try {
    const stat = await Filesystem.stat({ path: chapterPath(book, chapter), directory: FsDirectory.Data })
    if (stat.size > 1000) {
      const uri = await Filesystem.getUri({ path: chapterPath(book, chapter), directory: FsDirectory.Data })
      return uri.uri
    }
  } catch {}
  return null
}

async function downloadChapter() {
  if (!streamingUrl.value || !selectedBook.value) return
  await ensureFilesystem()
  if (!Filesystem) return

  downloadProgress.value = 0
  try {
    await Filesystem.mkdir({
      path: `bible/${bibleAbbr}/${selectedBook.value.split('_')[0]}`,
      directory: FsDirectory.Data,
      recursive: true,
    }).catch(() => {})

    const response = await fetch(streamingUrl.value)
    if (!response.ok) throw new Error(`HTTP ${response.status}`)

    const contentLength = Number(response.headers.get('content-length') || 0)
    const reader = response.body?.getReader()
    if (!reader) throw new Error('No response body')

    const chunks: Uint8Array[] = []
    let received = 0
    while (true) {
      const { done, value } = await reader.read()
      if (done) break
      chunks.push(value)
      received += value.length
      if (contentLength > 0) downloadProgress.value = Math.round((received / contentLength) * 100)
    }

    const blob = new Blob(chunks)
    const base64 = await new Promise<string>((resolve, reject) => {
      const fr = new FileReader()
      fr.onloadend = () => resolve((fr.result as string).split(',')[1])
      fr.onerror = reject
      fr.readAsDataURL(blob)
    })

    await Filesystem.writeFile({
      path: chapterPath(selectedBook.value, selectedChapter.value),
      directory: FsDirectory.Data,
      data: base64,
    })
    downloadProgress.value = null
    isChapterDownloaded.value = true

    // Use local file for playback
    const uri = await Filesystem.getUri({
      path: chapterPath(selectedBook.value, selectedChapter.value),
      directory: FsDirectory.Data,
    })
    audioUrl.value = uri.uri
  } catch (e) {
    console.error('Bible chapter download failed:', e)
    downloadProgress.value = null
  }
}

const currentChapters = computed(() => {
  const book = books.value.find((b) => b.bookId === selectedBook.value)
  return book?.chapters || []
})

const selectedBookName = computed(() => {
  const book = books.value.find((b) => b.bookId === selectedBook.value)
  return book?.bookName || selectedBook.value
})

const hasPrevChapter = computed(() => {
  const idx = currentChapters.value.indexOf(selectedChapter.value)
  if (idx > 0) return true
  const bookIdx = books.value.findIndex((b) => b.bookId === selectedBook.value)
  return bookIdx > 0
})

const hasNextChapter = computed(() => {
  const idx = currentChapters.value.indexOf(selectedChapter.value)
  if (idx < currentChapters.value.length - 1) return true
  const bookIdx = books.value.findIndex((b) => b.bookId === selectedBook.value)
  return bookIdx < books.value.length - 1
})

function onBookChange() {
  selectedChapter.value = currentChapters.value[0] || 1
  loadChapter()
}

async function loadChapter() {
  chapterLoading.value = true
  audioUrl.value = null
  streamingUrl.value = null
  verses.value = []
  audioPlaying.value = false
  isChapterDownloaded.value = false
  downloadProgress.value = null
  timeCodes.value = []
  activeVerseNum.value = null

  try {
    // Load audio — check local file first
    if (audioFileset.value) {
      const localUri = await checkDownloaded(selectedBook.value, selectedChapter.value)
      if (localUri) {
        audioUrl.value = localUri
        isChapterDownloaded.value = true
      } else {
        const audio = await getAudioChapter(audioFileset.value, selectedBook.value, selectedChapter.value)
        if (audio?.path) {
          streamingUrl.value = audio.path
          audioUrl.value = audio.path
          if (audio.timeCodes) timeCodes.value = audio.timeCodes
        }
      }
    }

    // Load text
    if (textFileset.value) {
      verses.value = await getTextChapter(textFileset.value, selectedBook.value, selectedChapter.value)
    }
  } catch (e) {
    console.warn('Failed to load chapter:', e)
  } finally {
    chapterLoading.value = false
  }
}

/** Re-fetch audio URL when DBL URLs expire (typically 1 hour) */
async function refetchAudioUrl() {
  if (bibleSource.value !== 'dbl' || !audioFileset.value) return
  try {
    const audio = await getAudioChapter(audioFileset.value, selectedBook.value, selectedChapter.value)
    if (audio?.path) {
      streamingUrl.value = audio.path
      audioUrl.value = audio.path
    }
  } catch {}
}

/** Update active verse based on audio playback position and time codes */
function onTimeUpdate() {
  if (timeCodes.value.length === 0 || !audioEl.value) return
  const t = audioEl.value.currentTime
  let active: number | null = null
  for (let i = timeCodes.value.length - 1; i >= 0; i--) {
    if (t >= timeCodes.value[i].start) {
      // Extract verse number from verseId (e.g. "GEN.1.3" → 3)
      const parts = timeCodes.value[i].verseId.split('.')
      active = Number.parseInt(parts[parts.length - 1], 10) || null
      break
    }
  }
  activeVerseNum.value = active
}

function toggleAudio() {
  if (!audioEl.value) return
  if (audioPlaying.value) {
    audioEl.value.pause()
    audioPlaying.value = false
  } else {
    audioEl.value.play().catch(() => {})
    audioPlaying.value = true
  }
}

function onAudioEnded() {
  audioPlaying.value = false
  if (hasNextChapter.value) {
    nextChapter()
  }
}

function prevChapter() {
  const idx = currentChapters.value.indexOf(selectedChapter.value)
  if (idx > 0) {
    selectedChapter.value = currentChapters.value[idx - 1]
    loadChapter()
  } else {
    const bookIdx = books.value.findIndex((b) => b.bookId === selectedBook.value)
    if (bookIdx > 0) {
      const prevBook = books.value[bookIdx - 1]
      selectedBook.value = prevBook.bookId
      selectedChapter.value = prevBook.chapters[prevBook.chapters.length - 1] || 1
      loadChapter()
    }
  }
}

function nextChapter() {
  const idx = currentChapters.value.indexOf(selectedChapter.value)
  if (idx < currentChapters.value.length - 1) {
    selectedChapter.value = currentChapters.value[idx + 1]
    loadChapter()
  } else {
    const bookIdx = books.value.findIndex((b) => b.bookId === selectedBook.value)
    if (bookIdx < books.value.length - 1) {
      const nextBook = books.value[bookIdx + 1]
      selectedBook.value = nextBook.bookId
      selectedChapter.value = nextBook.chapters[0] || 1
      loadChapter()
    }
  }
}

onMounted(async () => {
  try {
    bibleSource.value = detectApiType(bibleAbbr)
    const data = await getFilesets(bibleAbbr)
    audioFileset.value = data.audioFileset
    textFileset.value = data.textFileset
    books.value = data.books
    if (data.copyright) copyright.value = data.copyright
    if (data.name) bibleName.value = data.name
    if (data.languageName) languageName.value = data.languageName

    if (books.value.length > 0) {
      // Default to first NT book if available, otherwise first book
      const ntBook = books.value.find((b) => b.testament === 'NT')
      const firstBook = ntBook || books.value[0]
      selectedBook.value = firstBook.bookId
      selectedChapter.value = firstBook.chapters[0] || 1
      await loadChapter()
    }

    // Set Bible name from query or use abbreviation
    const nameParam = route.query.name as string
    if (nameParam) bibleName.value = nameParam

    // Wire up timeupdate for verse highlighting (DBL time codes)
    if (audioEl.value) {
      audioEl.value.addEventListener('timeupdate', onTimeUpdate)
      // Re-fetch expired audio URLs (DBL URLs expire after ~1 hour)
      audioEl.value.addEventListener('error', refetchAudioUrl)
    }
  } catch (e: any) {
    error.value = e.message || 'Failed to load Bible'
  } finally {
    loading.value = false
  }
})
</script>

<style scoped>
.bible-text {
  font-size: 1.1rem;
  line-height: 1.8;
  text-align: justify;
}

.verse-num {
  font-size: 0.7em;
  font-weight: 600;
  color: rgb(var(--v-theme-primary));
  margin-right: 2px;
  vertical-align: super;
}

.verse-active {
  background-color: rgba(var(--v-theme-primary), 0.12);
  border-radius: 4px;
  padding: 2px 0;
  transition: background-color 0.3s ease;
}
</style>

<template>
  <div style="max-width: 900px; margin: 0 auto">
    <!-- Toolbar -->
    <div class="d-flex align-center px-3 pt-3 pb-1 ga-2">
      <!-- Sort menu -->
      <v-menu v-if="tab === 'programs' && allPrograms.length > 0">
        <template #activator="{ props }">
          <v-btn v-bind="props" icon variant="text" size="small">
            <v-icon>mdi-sort</v-icon>
          </v-btn>
        </template>
        <v-list density="compact">
          <v-list-item
            v-for="opt in SORT_OPTIONS"
            :key="opt.value"
            :title="opt.label"
            :active="sortBy === opt.value"
            active-color="primary"
            @click="sortBy = opt.value"
          />
        </v-list>
      </v-menu>

      <v-tabs v-model="tab" color="primary" density="compact" class="flex-grow-1">
        <v-tab value="programs">Programs</v-tab>
        <v-tab value="languages">Languages</v-tab>
      </v-tabs>

      <!-- Grid/list toggle (Programs tab only) -->
      <v-btn
        v-if="tab === 'programs' && allPrograms.length > 0 && !selecting"
        :icon="gridView ? 'mdi-view-list' : 'mdi-view-grid'"
        variant="text"
        size="small"
        @click="gridView = !gridView"
      />

      <!-- Select mode actions -->
      <template v-if="selecting">
        <v-btn variant="text" size="small" @click="exitSelect">Cancel</v-btn>
        <v-btn v-if="selected.size > 0" color="error" variant="text" size="small" @click="confirmBulkDelete">
          Delete ({{ selected.size }})
        </v-btn>
      </template>
    </div>

    <v-tabs-window v-model="tab">
      <!-- Programs Tab -->
      <v-tabs-window-item value="programs">
        <!-- Empty state -->
        <div v-if="allPrograms.length === 0" class="text-center pa-10">
          <v-icon size="56" class="mb-4 text-medium-emphasis">mdi-bookshelf</v-icon>
          <div class="text-body-1 font-weight-medium mb-2">Your library is empty</div>
          <div class="text-body-2 text-medium-emphasis">
            A language will be added to your Library once you play or download it. Use Discover to choose a language.
          </div>
          <v-btn variant="tonal" class="mt-4" @click="navigateTo('/')">Go to Discover</v-btn>
        </div>

        <template v-else>
          <!-- Grouped by language -->
          <div v-for="group in groupedPrograms" :key="group.languageId" class="mb-2">
            <!-- Language header -->
            <div class="d-flex align-center justify-space-between px-4 pt-3 pb-1">
              <div class="text-subtitle-2 font-weight-medium">{{ group.languageName }}</div>
              <v-btn
                v-if="group.programs.length > 6"
                variant="text"
                size="small"
                :append-icon="expandedGroups.has(group.languageId) ? 'mdi-chevron-up' : 'mdi-chevron-right'"
                @click="toggleGroup(group.languageId)"
              >
                View all {{ group.programs.length }}
              </v-btn>
            </div>

            <!-- Grid view -->
            <div v-if="gridView" class="px-3 d-flex flex-wrap ga-2">
              <div
                v-for="prog in visiblePrograms(group)"
                :key="prog.id"
                style="width: calc(33.33% - 6px); cursor: pointer"
                @click="onProgramClick(prog)"
              >
                <v-card
                  rounded="lg"
                  :color="selected.has(prog.id) ? 'primary' : undefined"
                  :variant="selected.has(prog.id) ? 'tonal' : 'elevated'"
                >
                  <div style="position: relative">
                    <img
                      v-if="prog.thumbUrl"
                      :src="resolveImageUrl(prog.thumbUrl)"
                      style="width: 100%; aspect-ratio: 3/2; object-fit: cover; display: block"
                      @error="($event.target as HTMLImageElement).style.display = 'none'"
                    />
                    <div v-else class="d-flex align-center justify-center bg-surface-variant" style="aspect-ratio: 3/2">
                      <v-icon size="28">mdi-music-note</v-icon>
                    </div>
                    <v-icon
                      v-if="selected.has(prog.id)"
                      style="position: absolute; top: 4px; right: 4px"
                      color="primary"
                      size="20"
                      >mdi-check-circle</v-icon
                    >
                    <v-icon
                      v-if="prog.downloaded"
                      style="position: absolute; bottom: 4px; left: 4px"
                      color="white"
                      size="16"
                      >mdi-check-circle</v-icon
                    >
                  </div>
                  <div class="pa-1">
                    <div
                      class="text-caption font-weight-medium"
                      style="
                        overflow: hidden;
                        display: -webkit-box;
                        -webkit-line-clamp: 2;
                        -webkit-box-orient: vertical;
                      "
                    >
                      {{ prog.name }}
                    </div>
                  </div>
                </v-card>
              </div>
            </div>

            <!-- List view -->
            <div v-else class="px-3">
              <v-card
                v-for="prog in visiblePrograms(group)"
                :key="prog.id"
                class="mb-2"
                rounded="lg"
                :color="selected.has(prog.id) ? 'primary' : undefined"
                :variant="selected.has(prog.id) ? 'tonal' : 'elevated'"
                @click="onProgramClick(prog)"
              >
                <div class="d-flex align-center pa-2">
                  <v-avatar size="48" rounded class="mr-3 flex-shrink-0">
                    <img
                      v-if="prog.thumbUrl"
                      :src="resolveImageUrl(prog.thumbUrl)"
                      style="width: 100%; height: 100%; object-fit: cover"
                    />
                    <v-icon v-else>mdi-music-note</v-icon>
                  </v-avatar>
                  <div class="flex-grow-1 overflow-hidden">
                    <div class="text-body-2 font-weight-medium text-truncate">{{ prog.name }}</div>
                    <div class="text-caption text-medium-emphasis">
                      {{ prog.downloaded ? 'Downloaded' : 'Recently played' }}
                    </div>
                  </div>
                  <v-icon v-if="selected.has(prog.id)" color="primary" size="20">mdi-check-circle</v-icon>
                  <v-btn v-else icon variant="text" size="small" @click.stop="showMenu(prog)">
                    <v-icon size="18">mdi-dots-vertical</v-icon>
                  </v-btn>
                </div>
              </v-card>
            </div>
          </div>
        </template>
      </v-tabs-window-item>

      <!-- Languages Tab -->
      <v-tabs-window-item value="languages">
        <div v-if="pinnedLanguages.length === 0" class="text-center pa-10">
          <v-icon size="56" class="mb-4 text-medium-emphasis">mdi-translate</v-icon>
          <div class="text-body-1 font-weight-medium mb-2">No pinned languages</div>
          <div class="text-body-2 text-medium-emphasis">Pin a language from its page to find it quickly here.</div>
        </div>
        <div v-else class="pa-3">
          <v-card
            v-for="lang in pinnedLanguages"
            :key="lang.id"
            class="mb-2"
            rounded="lg"
            @click="navigateTo(`/language/${lang.id}`)"
          >
            <div class="d-flex align-center pa-3">
              <v-avatar size="40" rounded class="mr-3 flex-shrink-0">
                <v-icon>mdi-translate</v-icon>
              </v-avatar>
              <div class="flex-grow-1 overflow-hidden">
                <div class="text-body-2 font-weight-medium text-truncate">{{ lang.name }}</div>
                <div class="text-caption text-medium-emphasis">
                  {{ lang.programs.length }} {{ lang.programs.length === 1 ? 'program' : 'programs' }}
                </div>
              </div>
              <v-btn icon variant="text" size="small" @click.stop="onUnpinLanguage(lang.id)">
                <v-icon size="20">mdi-pin-off</v-icon>
              </v-btn>
            </div>
          </v-card>
        </div>
      </v-tabs-window-item>
    </v-tabs-window>

    <!-- Per-item menu -->
    <v-dialog v-model="menuOpen" max-width="300">
      <v-card v-if="menuProgram">
        <v-list density="compact">
          <v-list-item
            prepend-icon="mdi-play"
            title="Play"
            @click="
              navigateTo(`/program/${menuProgram.id}`)
              menuOpen = false
            "
          />
          <v-list-item
            prepend-icon="mdi-select"
            title="Select"
            @click="
              enterSelect(menuProgram!.id)
              menuOpen = false
            "
          />
          <v-list-item
            v-if="menuProgram.downloaded"
            prepend-icon="mdi-delete-outline"
            title="Delete download"
            @click="
              confirmDeleteOne(menuProgram!)
              menuOpen = false
            "
          />
        </v-list>
      </v-card>
    </v-dialog>

    <!-- Delete confirmation -->
    <v-dialog v-model="deleteDialog" max-width="360">
      <v-card>
        <v-card-title>{{ deleteDialogTitle }}</v-card-title>
        <v-card-text>{{ deleteDialogText }}</v-card-text>
        <v-card-actions>
          <v-spacer />
          <v-btn variant="text" @click="deleteDialog = false">Cancel</v-btn>
          <v-btn color="error" variant="text" @click="doDelete">Delete</v-btn>
        </v-card-actions>
      </v-card>
    </v-dialog>
  </div>
</template>

<script setup lang="ts">
const { resolve: resolveThumb } = useThumbUrl()
const {
  init,
  recentlyPlayed,
  pinnedLanguages,
  libraryLanguages,
  unpinLanguage,
  deleteDownloadedProgram,
  removeProgramFromLibrary,
} = useLibrary()

const tab = ref('programs')
const gridView = ref(true)
const sortBy = ref<'recent' | 'name'>('recent')
const selecting = ref(false)
const selected = ref<Set<string>>(new Set())
const expandedGroups = ref<Set<string>>(new Set())
const menuOpen = ref(false)
const menuProgram = ref<any>(null)
const deleteDialog = ref(false)
const deleteDialogTitle = ref('')
const deleteDialogText = ref('')
let pendingDelete: (() => Promise<void>) | null = null

const SORT_OPTIONS = [
  { value: 'recent', label: 'Recently played' },
  { value: 'name', label: 'Name A–Z' },
] as const

function resolveImageUrl(url: string | undefined): string | undefined {
  if (!url) return undefined
  const local = resolveThumb(url)
  if (local && local !== url) return local
  if (!url.startsWith('http') && !url.startsWith('/')) return gapUrl(url).value || undefined
  return url
}

// All programs deduplicated, merging library + recently played
const allPrograms = computed(() => {
  const map = new Map<string, any>()
  for (const lang of libraryLanguages.value) {
    for (const prog of lang.programs) {
      map.set(prog.id, { ...prog, languageId: lang.id, languageName: lang.name })
    }
  }
  for (const prog of recentlyPlayed.value) {
    if (!map.has(prog.id)) {
      map.set(prog.id, { ...prog, languageId: '', languageName: prog.langName || '' })
    }
  }
  return Array.from(map.values())
})

const groupedPrograms = computed(() => {
  const groups = new Map<string, { languageId: string; languageName: string; programs: any[] }>()

  const sorted = [...allPrograms.value].sort((a, b) => {
    if (sortBy.value === 'name') return (a.name || '').localeCompare(b.name || '')
    const aRecent = recentlyPlayed.value.find((r) => r.id === a.id)?.lastPlayed || 0
    const bRecent = recentlyPlayed.value.find((r) => r.id === b.id)?.lastPlayed || 0
    return bRecent - aRecent
  })

  for (const prog of sorted) {
    const key = prog.languageId || 'other'
    if (!groups.has(key)) {
      groups.set(key, { languageId: key, languageName: prog.languageName || prog.langName || 'Other', programs: [] })
    }
    groups.get(key)!.programs.push(prog)
  }

  return Array.from(groups.values())
})

function visiblePrograms(group: { languageId: string; programs: any[] }) {
  if (group.programs.length <= 6 || expandedGroups.value.has(group.languageId)) return group.programs
  return group.programs.slice(0, 6)
}

function toggleGroup(id: string) {
  const next = new Set(expandedGroups.value)
  if (next.has(id)) next.delete(id)
  else next.add(id)
  expandedGroups.value = next
}

function onProgramClick(prog: any) {
  if (selecting.value) {
    const next = new Set(selected.value)
    if (next.has(prog.id)) next.delete(prog.id)
    else next.add(prog.id)
    selected.value = next
    if (next.size === 0) selecting.value = false
  } else {
    navigateTo(`/program/${prog.id}`)
  }
}

function enterSelect(id?: string) {
  selecting.value = true
  if (id) selected.value = new Set([id])
}

function exitSelect() {
  selecting.value = false
  selected.value = new Set()
}

function showMenu(prog: any) {
  menuProgram.value = prog
  menuOpen.value = true
}

function confirmDeleteOne(prog: any) {
  deleteDialogTitle.value = 'Delete download?'
  deleteDialogText.value = `Remove downloaded audio for "${prog.name}"? You can still stream it online.`
  pendingDelete = async () => {
    const lang = libraryLanguages.value.find((l) => l.programs.some((p) => p.id === prog.id))
    if (lang) await deleteDownloadedProgram(lang.id, prog.id)
  }
  deleteDialog.value = true
}

function confirmBulkDelete() {
  const count = selected.value.size
  deleteDialogTitle.value = `Delete ${count} program${count > 1 ? 's' : ''}?`
  deleteDialogText.value = `Remove ${count} program${count > 1 ? 's' : ''} from your library? Downloaded audio will also be deleted.`
  pendingDelete = async () => {
    for (const id of selected.value) {
      const lang = libraryLanguages.value.find((l) => l.programs.some((p) => p.id === id))
      if (lang) await deleteDownloadedProgram(lang.id, id)
    }
    exitSelect()
  }
  deleteDialog.value = true
}

async function doDelete() {
  deleteDialog.value = false
  if (pendingDelete) {
    await pendingDelete()
    pendingDelete = null
  }
}

async function onUnpinLanguage(id: string) {
  await unpinLanguage(id)
}

onMounted(async () => {
  await init()
})
</script>

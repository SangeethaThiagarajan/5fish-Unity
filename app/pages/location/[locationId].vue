<template>
  <div class="mx-auto pa-4" style="max-width: 900px">
    <v-btn
      variant="text"
      prepend-icon="mdi-arrow-left"
      class="mb-2"
      @click="parentUrl ? navigateTo(parentUrl) : $router.back()"
    >
      {{ $t('back') }}
    </v-btn>

    <h1 class="text-h5 mb-4">{{ locationTitle }}</h1>

    <v-progress-linear v-if="loading" indeterminate color="primary" class="mb-4" />

    <gap-list
      v-if="listItems.length > 0"
      v-model:page="page"
      v-model:chips="chips"
      :list-items="listItems"
      :item-props="itemProps"
      :sort-by="sortBy"
      :default-number-of-items-per-page="-1"
      :group-by="[]"
      :tooltips="false"
      :show-controls="false"
    />

    <v-alert v-else-if="!loading && searched" type="info" variant="tonal">
      {{ $t('no_results') }}
    </v-alert>
  </div>
</template>

<script setup lang="ts">
import type { ListItem, SortItem, ItemType } from '#imports'
import { toRaw } from 'vue'

const route = useRoute()
const { t } = useI18n()
const locationId = route.params.locationId as string

const { loadState, loadIndexes, dataSourceLoadStates, workerFunctions, options } = useGapSearch()
const { resolve: resolveThumb } = useThumbUrl()

const page = ref(1)
const chips = ref<ItemType[]>([])
const sortBy = ref<SortItem[]>([{ key: 'name', order: 'asc' }])
const searched = ref(false)
const loading = ref(true)
const listItems = ref<ListItem[]>([])
const itemProps = ref({
  lines: 'two' as const,
  height: undefined,
  maxHeight: undefined,
  minHeight: undefined,
  width: undefined,
  maxWidth: undefined,
  minWidth: undefined,
  titleClass: 'text-wrap',
  subtitleClass: 'text-wrap',
  expand: false,
})

const regionIds = ['2', '3', '5', '6', '7']
const isRegion = regionIds.includes(locationId)

const locationTitle = ref(isRegion ? t('location_' + locationId) : locationId)
const parentUrl = isRegion ? '/' : undefined

// Query worker directly without touching global search state
async function queryWorker(datasourceName: string, where: Record<string, any> = {}, term?: string) {
  const rawFunctions = toRaw(workerFunctions).value
  const fn = rawFunctions[datasourceName]
  if (!fn) return []

  const rawOptions = toRaw(options).value
  const searchParams = {
    term: term || undefined,
    limit: 1000,
    threshold: 0,
    where,
    boost: rawOptions.dataSources[datasourceName]?.boostProperties
      ? JSON.parse(JSON.stringify(rawOptions.dataSources[datasourceName].boostProperties))
      : undefined,
  }

  const result = await fn.searchIndex(datasourceName, searchParams)
  if (!result?.hits) return []

  return result.hits.map((hit: any) => ({
    ...hit.document,
    score: hit.score * (1 + (hit.document.rank || 0) / 10),
    id: hit.id,
    dataType: options.value.dataSources[datasourceName].dataType,
  }))
}

async function doSearch() {
  if (isRegion) {
    // Show countries in this region
    const results = await queryWorker('locations', { parent: { in: [Number(locationId)] } })
    listItems.value = results.map((r: any) => ({
      id: r.id,
      type: 'location',
      title: r.title || r.id,
      description: r.description,
      icon: r.icon || 'mdi-map-marker',
      thumbUrl: resolveThumb(r.thumbUrl),
      openUrl: `/location/${r.id}`,
      dataType: 'location',
      rank: r.rank,
    }))
  } else {
    // Look up country name from locations index
    const locationResults = await queryWorker('locations', {}, locationId)
    const match = locationResults.find((r: any) => r.id === locationId)
    if (match) {
      locationTitle.value = match.title
    }

    // Show languages for this country
    const results = await queryWorker('languages', { countries: { containsAny: [locationTitle.value] } })
    listItems.value = results.map((r: any) => ({
      id: r.id,
      type: 'language',
      title: r.name || r.id,
      subtitle: r.vernacular || r.isoName || '',
      description: r.description,
      icon: r.icon || 'mdi-translate',
      thumbUrl: resolveThumb(r.thumbUrl),
      openUrl: `/language/${r.id}`,
      dataType: 'language',
      rank: r.rank,
    }))
  }

  searched.value = true
  loading.value = false
}

watch(
  () => dataSourceLoadStates.value,
  async (states) => {
    const ready = isRegion
      ? states.locations === 'loaded'
      : states.locations === 'loaded' && states.languages === 'loaded'
    if (ready && !searched.value) {
      await doSearch()
    }
  },
  { deep: true },
)

onMounted(async () => {
  if (loadState.value === 'unloaded') {
    await loadIndexes()
  } else {
    const ready = isRegion
      ? dataSourceLoadStates.value.locations === 'loaded'
      : dataSourceLoadStates.value.locations === 'loaded' && dataSourceLoadStates.value.languages === 'loaded'
    if (ready) {
      await doSearch()
    }
  }
})
</script>

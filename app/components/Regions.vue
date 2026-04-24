<template>
  <div class="mx-auto" :class="{ 'w-75': smAndUp, 'w-50': mdAndUp }">
    <div class="text-h6 mx-auto my-4" style="text-align: center">{{ t('select_a_region') }}</div>
    <gap-list
      v-model:page="page"
      v-model:chips="chips"
      :list-items="regions"
      :item-props="itemProps"
      :sort-by="sortBy"
      :debug-table-shown="false"
      :items-per-page="5"
      :group-by="[]"
      :tooltips="false"
      :show-controls="false"
    />
  </div>
</template>

<script setup lang="ts">
import type { ListItem, SortItem, ItemType } from '#imports'

const { smAndUp, mdAndUp } = useDisplay()
const { t, locale } = useI18n()

const itemProps = ref({
  lines: 'one' as const,
  height: undefined,
  maxHeight: undefined,
  minHeight: undefined,
  width: undefined,
  maxWidth: undefined,
  minWidth: undefined,
  titleClass: 'text-wrap',
  subtitleClass: 'text-no-wrap',
  expand: false,
})
const chips = ref<ItemType[]>([])
const page = ref(1)

const regions = ref<ListItem[]>([
  {
    id: 2,
    type: 'location',
    title: 'Africa',
    icon: 'mdi-earth',
    thumbUrl: '/images/regions/africa.png',
    openUrl: '/location/2',
    dataType: 'location',
  },
  {
    id: 3,
    type: 'location',
    title: 'The Americas',
    icon: 'mdi-earth',
    thumbUrl: '/images/regions/americas.png',
    openUrl: '/location/3',
    dataType: 'location',
  },
  {
    id: 5,
    type: 'location',
    title: 'Asia',
    icon: 'mdi-earth',
    thumbUrl: '/images/regions/asia.png',
    openUrl: '/location/5',
    dataType: 'location',
  },
  {
    id: 6,
    type: 'location',
    title: 'Europe',
    icon: 'mdi-earth',
    thumbUrl: '/images/regions/europe.png',
    openUrl: '/location/6',
    dataType: 'location',
  },
  {
    id: 7,
    type: 'location',
    title: 'Oceania',
    icon: 'mdi-earth',
    thumbUrl: '/images/regions/oceania.png',
    openUrl: '/location/7',
    dataType: 'location',
  },
])

const sortBy = ref<SortItem[]>([{ key: 'name', order: 'asc' }])

onBeforeMount(() => {
  regions.value.forEach((region) => {
    region.title = t('location_' + region.id.toString())
  })
})

watch(locale, () => {
  regions.value.forEach((region) => {
    region.title = t('location_' + region.id.toString())
  })
})
</script>

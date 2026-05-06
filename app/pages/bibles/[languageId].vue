<template>
  <div class="mx-auto pa-4" style="max-width: 900px">
    <v-btn variant="text" prepend-icon="mdi-arrow-left" @click="router.back()" class="mb-2">
      {{ $t('back') }}
    </v-btn>

    <h1 class="text-h5 mb-1">Scripture / Bible</h1>
    <div class="text-subtitle-2 text-medium-emphasis mb-4">{{ languageName }}</div>

    <v-progress-linear v-if="loading" indeterminate color="primary" class="mb-4" />

    <v-alert v-if="error" type="error" variant="tonal" class="mb-4">{{ error }}</v-alert>

    <template v-if="bibles.length > 0">
      <v-card
        v-for="bible in bibles"
        :key="bible.abbr"
        class="mb-2"
        rounded="lg"
        variant="tonal"
        @click="navigateTo(`/bible/${bible.abbr}?name=${encodeURIComponent(bible.name)}`)"
      >
        <div class="d-flex align-center pa-3">
          <v-avatar size="48" rounded class="mr-3 flex-shrink-0" color="primaryContainer">
            <v-icon>mdi-book-open-variant</v-icon>
          </v-avatar>
          <div class="flex-grow-1 overflow-hidden">
            <div class="text-body-2 font-weight-medium">{{ bible.name }}</div>
            <div v-if="bible.language" class="text-caption text-medium-emphasis">{{ bible.language }}</div>
          </div>
          <v-icon size="20" class="ml-2 text-medium-emphasis">mdi-chevron-right</v-icon>
        </div>
      </v-card>
    </template>

    <v-alert v-else-if="!loading && !error" type="info" variant="tonal">
      No audio Bibles available for this language.
    </v-alert>
  </div>
</template>

<script setup lang="ts">
const route = useRoute()
const router = useRouter()
const languageId = route.params.languageId as string
const { getBibles } = useBible()

const loading = ref(true)
const error = ref('')
const bibles = ref<Array<{ abbr: string; name: string; language: string }>>([])
const languageName = ref('')

onMounted(async () => {
  try {
    languageName.value = (route.query.name as string) || languageId

    // Get ISO code from query if provided, otherwise fetch from GraphQL
    let iso = route.query.iso as string
    if (!iso) {
      const { data } = await useAsyncQuery(
        gql`
          query GetLangIsoForBibles($ids: [ID]) {
            languages(ids: $ids) {
              id
              isoCode
            }
          }
        `,
        { ids: [languageId] },
      ).catch(() => ({ data: ref(null) }))
      iso = data?.value?.languages?.[0]?.isoCode || ''
    }
    if (!iso) throw new Error('No ISO code found for this language')
    bibles.value = await getBibles(iso)
  } catch (e: any) {
    error.value = e.message || 'Failed to load Bibles'
  } finally {
    loading.value = false
  }
})
</script>

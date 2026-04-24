<template>
  <div class="mx-auto" style="max-width: 600px">
    <!-- GRN Branding Banner -->
    <div class="grn-banner pa-6 d-flex align-center">
      <img src="/5fish.svg" alt="5fish" width="48" height="48" class="mr-4" style="filter: brightness(0) invert(1)" />
      <div>
        <div class="text-h6 text-white">Global Recordings Network</div>
        <div class="text-body-2 text-white" style="opacity: 0.8">Listen to the Gospel in your language</div>
      </div>
    </div>

    <v-list class="pa-0">
      <!-- Primary actions -->
      <v-list-item
        prepend-icon="mdi-download"
        title="Downloads"
        subtitle="Manage downloaded audio"
        :to="localePath('/downloads')"
      />
      <v-list-item
        prepend-icon="mdi-share-variant"
        title="Share app"
        @click="shareApp"
      />

      <v-divider class="my-1" />

      <!-- Settings & preferences -->
      <v-list-item
        prepend-icon="mdi-cog-outline"
        title="Settings"
        :to="localePath('/settings')"
      />
      <v-list-item
        prepend-icon="mdi-translate"
        :title="$t('language')"
        @click="showLocaleMenu = true"
      />
      <v-list-item
        prepend-icon="mdi-theme-light-dark"
        :title="$t('toggle_theme')"
        @click="toggleTheme"
      />

      <v-divider class="my-1" />

      <!-- Help & info -->
      <v-list-item
        prepend-icon="mdi-help-circle-outline"
        title="Help"
        :to="localePath('/help')"
      />
      <v-list-item
        prepend-icon="mdi-phone-outline"
        title="Contact us"
        :to="localePath('/contact')"
      />
      <v-list-item
        prepend-icon="mdi-message-text-outline"
        title="Send feedback"
        :to="localePath('/feedback')"
      />
      <v-list-item
        prepend-icon="mdi-information-outline"
        title="About 5fish"
        :to="localePath('/about')"
      />
    </v-list>

    <!-- Language selector bottom sheet -->
    <v-bottom-sheet v-model="showLocaleMenu">
      <v-card max-height="400">
        <v-card-title class="text-h6">{{ $t('language') }}</v-card-title>
        <v-list>
          <v-list-item
            v-for="loc in availableLocales"
            :key="loc.code"
            :active="locale === loc.code"
            @click="setLocale(loc.code); showLocaleMenu = false"
          >
            <v-list-item-title>{{ loc.name || loc.code }}</v-list-item-title>
          </v-list-item>
        </v-list>
      </v-card>
    </v-bottom-sheet>
  </div>
</template>

<script setup lang="ts">
const { $vuetify } = useNuxtApp()
const { locale, setLocale, locales } = useI18n()
const localePath = useLocalePath()

const showLocaleMenu = ref(false)

const availableLocales = computed(() =>
  (locales.value as Array<{ code: string; name?: string }>)
    .filter(l => l.code !== locale.value)
    .sort((a, b) => (a.name || a.code).localeCompare(b.name || b.code)),
)

function toggleTheme(): void {
  const name = $vuetify.theme.global.name.value
  const isDark = name.startsWith('dark')
  const suffix = name.substring(isDark ? 4 : 5)
  $vuetify.theme.global.name.value = (isDark ? 'light' : 'dark') + suffix
}

async function shareApp() {
  const url = 'https://fivefish.org'
  try {
    const { Share } = await import('@capacitor/share')
    await Share.share({
      title: '5fish',
      text: 'Listen to the Gospel in your language with 5fish',
      url,
      dialogTitle: 'Share 5fish',
    })
  } catch {
    try { await navigator.clipboard.writeText(url) } catch {}
  }
}
</script>

<style scoped>
.grn-banner {
  background-color: #00695C;
}
</style>

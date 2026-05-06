<template>
  <div class="mx-auto pa-4" style="max-width: 600px">
    <v-btn variant="text" prepend-icon="mdi-arrow-left" class="mb-4" @click="$router.back()">
      {{ $t('back') }}
    </v-btn>

    <h1 class="text-h5 mb-4">Help</h1>

    <v-expansion-panels variant="accordion">
      <v-expansion-panel title="How do I find content in my language?">
        <v-expansion-panel-text>
          Use the search bar on the Discover screen to search for your language or country. You can also browse by
          region using the country chips on the home screen.
        </v-expansion-panel-text>
      </v-expansion-panel>
      <v-expansion-panel title="How do I download audio for offline listening?">
        <v-expansion-panel-text>
          Open any program and tap the download icon next to a track, or use the download button in the program header
          to download all tracks at once. Downloaded tracks are available in My Library.
        </v-expansion-panel-text>
      </v-expansion-panel>
      <v-expansion-panel title="How do I save a language to My Library?">
        <v-expansion-panel-text>
          Open any language page and tap the pin icon in the top right corner. The language and its programs will appear
          in the Languages tab of My Library.
        </v-expansion-panel-text>
      </v-expansion-panel>
      <v-expansion-panel title="Can I listen while using other apps?">
        <v-expansion-panel-text>
          Yes. Audio continues playing in the background. You can control playback from the notification shade or lock
          screen.
        </v-expansion-panel-text>
      </v-expansion-panel>
      <v-expansion-panel title="How do I share a program with someone?">
        <v-expansion-panel-text>
          Open a program and tap the share icon. You can share a link via any messaging app on your device.
        </v-expansion-panel-text>
      </v-expansion-panel>
      <v-expansion-panel title="What content is available?">
        <v-expansion-panel-text>
          5fish provides audio and video content from Global Recordings Network in over 6,000 languages. Content
          includes evangelistic messages, Bible stories, songs, and Scripture readings.
        </v-expansion-panel-text>
      </v-expansion-panel>
    </v-expansion-panels>

    <v-card class="mt-6 pa-4" variant="tonal">
      <div class="text-body-2">
        Need more help? Visit
        <a href="https://globalrecordings.net/help" target="_blank" class="text-primary">globalrecordings.net/help</a>
        or use the <strong>Contact us</strong> option in the More menu.
      </div>
    </v-card>
  </div>
</template>

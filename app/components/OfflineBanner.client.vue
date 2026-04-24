<template>
  <v-banner
    v-if="isOffline"
    color="warning"
    icon="mdi-wifi-off"
    lines="one"
    density="compact"
  >
    <template #text>
      {{ $t('offline_mode') }}
    </template>
  </v-banner>
</template>

<script setup lang="ts">
const { isOffline } = useOffline()
</script>

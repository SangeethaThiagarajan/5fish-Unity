<template>
  <div class="mx-auto pa-4" style="max-width: 600px">
    <v-btn variant="text" prepend-icon="mdi-arrow-left" @click="$router.back()" class="mb-4">
      {{ $t('back') }}
    </v-btn>

    <h1 class="text-h5 mb-4">Contact Us</h1>

    <v-card class="mb-4" rounded="lg">
      <v-card-text>
        <div class="text-body-1 font-weight-medium mb-2">Global Recordings Network</div>
        <div class="text-body-2 text-medium-emphasis mb-4">
          GRN has offices and representatives in many countries. Find your nearest office below.
        </div>

        <v-list density="compact" class="pa-0">
          <v-list-item
            prepend-icon="mdi-web"
            title="Website"
            subtitle="globalrecordings.net"
            href="https://globalrecordings.net"
            target="_blank"
          />
          <v-list-item
            prepend-icon="mdi-email-outline"
            title="Email"
            subtitle="info@globalrecordings.net"
            href="mailto:info@globalrecordings.net"
          />
          <v-list-item
            prepend-icon="mdi-map-marker-outline"
            title="Find a local office"
            subtitle="globalrecordings.net/contact"
            href="https://globalrecordings.net/contact"
            target="_blank"
          />
        </v-list>
      </v-card-text>
    </v-card>
  </div>
</template>

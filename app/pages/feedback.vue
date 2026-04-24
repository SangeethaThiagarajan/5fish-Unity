<template>
  <div class="mx-auto pa-4" style="max-width: 600px">
    <v-btn variant="text" prepend-icon="mdi-arrow-left" @click="$router.back()" class="mb-4">
      {{ $t('back') }}
    </v-btn>

    <h1 class="text-h5 mb-4">Send Feedback</h1>

    <v-card rounded="lg">
      <v-card-text>
        <div class="text-body-2 text-medium-emphasis mb-4">
          We appreciate your feedback. Let us know about any issues, suggestions, or comments.
        </div>

        <v-textarea
          v-model="feedbackText"
          label="Your feedback"
          variant="outlined"
          rows="5"
          counter
          maxlength="2000"
          class="mb-4"
        />

        <v-btn
          color="primary"
          block
          :disabled="!feedbackText.trim()"
          @click="sendFeedback"
        >
          Send feedback
        </v-btn>
      </v-card-text>
    </v-card>

    <v-snackbar v-model="sent" color="success" :timeout="3000">
      Feedback sent. Thank you!
    </v-snackbar>
  </div>
</template>

<script setup lang="ts">
const feedbackText = ref('')
const sent = ref(false)

async function sendFeedback() {
  const subject = encodeURIComponent('5fish App Feedback')
  const body = encodeURIComponent(feedbackText.value)
  const mailto = `mailto:info@globalrecordings.net?subject=${subject}&body=${body}`

  try {
    // Try Capacitor browser/email
    window.open(mailto, '_blank')
    sent.value = true
    feedbackText.value = ''
  } catch {
    // Fallback
    window.location.href = mailto
  }
}
</script>

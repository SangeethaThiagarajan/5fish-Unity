<template>
  <GapListItemBase v-bind="$props" :href="`/location/${item.id}`" />
</template>

<script setup lang="ts">
defineProps({
  item: { type: Object, required: true },
  titleClass: { type: String, default: 'text-no-wrap' },
  subtitleClass: { type: String, default: 'text-no-wrap' },
  blowupImagesOnHover: { type: Boolean, default: false },
})
</script>

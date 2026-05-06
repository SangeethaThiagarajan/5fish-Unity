import type { H3Event } from 'h3'

const ARCLIGHT_BASE = 'https://api.arclight.org/v2'
const ARCLIGHT_KEY = '55f6e09eadeaf1.19492573'

export default defineEventHandler(async (event: H3Event) => {
  const param = event.context.params?.path
  const path = Array.isArray(param) ? param.join('/') : (param ?? '')
  const query = getQuery(event)

  const upstream = new URL(`${ARCLIGHT_BASE}/${path}`)
  for (const [k, v] of Object.entries(query)) {
    if (v != null) upstream.searchParams.set(k, String(v))
  }
  if (!upstream.searchParams.has('apiKey')) upstream.searchParams.set('apiKey', ARCLIGHT_KEY)
  if (!upstream.searchParams.has('metadataLanguageTags')) upstream.searchParams.set('metadataLanguageTags', 'en')

  return await $fetch(upstream.toString())
})

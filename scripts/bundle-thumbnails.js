#!/usr/bin/env node
/**
 * Downloads all unique thumbnail images from the search indexes
 * and saves them locally in public/thumbs/ for offline use.
 * Also generates a thumbUrl mapping file for rewriting URLs at runtime.
 *
 * Usage: node scripts/bundle-thumbnails.js
 * Requires: gcloud auth application-default login (for GQL API key)
 */
import { writeFileSync, mkdirSync, existsSync } from 'node:fs'
import { join, dirname, extname } from 'node:path'
import { fileURLToPath } from 'node:url'
import { createHash } from 'node:crypto'

const __dirname = dirname(fileURLToPath(import.meta.url))
const outputDir = join(__dirname, '..', 'public', 'thumbs')
const mappingPath = join(__dirname, '..', 'public', 'thumbs', 'mapping.json')

const GQL_ENDPOINT = 'https://gql.globalrecordings.net/graphql?apiKey=428f309194064f82692a11e954cdb257'
const STATIC_BASE = 'https://static.globalrecordings.net'

const feeds = [
  { name: 'languages', filter: 'indexable: { eq: true }, content: { ne: null }' },
  { name: 'locations', filter: 'indexable: { eq: true }' },
  { name: 'programs', filter: 'indexable: { eq: true }' },
]

function resolveUrl(thumbUrl) {
  if (!thumbUrl) return null
  if (thumbUrl.startsWith('http')) return thumbUrl
  // s/ prefix is served by fivefish.org, not static CDN
  if (thumbUrl.startsWith('s/')) return `https://fivefish.org/${thumbUrl}`
  return `${STATIC_BASE}/${thumbUrl}`
}

function localFilename(url) {
  const hash = createHash('md5').update(url).digest('hex').substring(0, 12)
  const ext = extname(new URL(url).pathname) || '.jpg'
  return `${hash}${ext}`
}

async function main() {
  if (!existsSync(outputDir)) {
    mkdirSync(outputDir, { recursive: true })
  }

  // Collect all unique thumbUrls
  const allThumbUrls = new Set()

  for (const feed of feeds) {
    console.log(`Fetching thumbUrls from ${feed.name}...`)
    const resp = await fetch(GQL_ENDPOINT, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        query: `{ ${feed.name}(filter: { ${feed.filter} }) { thumbUrl } }`,
      }),
    })
    const data = await resp.json()
    const records = data.data?.[feed.name] || []
    records.forEach((r) => {
      if (r.thumbUrl) allThumbUrls.add(r.thumbUrl)
    })
    console.log(`  ${feed.name}: found ${records.length} records`)
  }

  console.log(`\nTotal unique thumbUrls: ${allThumbUrls.size}`)

  // Download each unique thumbnail
  const mapping = {} // original thumbUrl -> local path
  let downloaded = 0
  let skipped = 0
  let failed = 0

  for (const thumbUrl of allThumbUrls) {
    const fullUrl = resolveUrl(thumbUrl)
    if (!fullUrl) continue

    const filename = localFilename(fullUrl)
    const localPath = join(outputDir, filename)

    if (existsSync(localPath)) {
      mapping[thumbUrl] = `/thumbs/${filename}`
      skipped++
      continue
    }

    try {
      const resp = await fetch(fullUrl)
      if (!resp.ok) {
        console.warn(`  SKIP ${fullUrl} (${resp.status})`)
        failed++
        continue
      }
      const buffer = Buffer.from(await resp.arrayBuffer())
      writeFileSync(localPath, buffer)
      mapping[thumbUrl] = `/thumbs/${filename}`
      downloaded++
    } catch (err) {
      console.warn(`  FAIL ${fullUrl}: ${err.message}`)
      failed++
    }
  }

  // Write the mapping file
  writeFileSync(mappingPath, JSON.stringify(mapping, null, 2))

  console.log(`\nDone: ${downloaded} downloaded, ${skipped} cached, ${failed} failed`)
  console.log(`Mapping: ${Object.keys(mapping).length} entries written to ${mappingPath}`)
}

main().catch(console.error)

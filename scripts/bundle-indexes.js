#!/usr/bin/env node
/**
 * Downloads pt15 search indexes from GCS to public/indexes/
 * for bundling with the Capacitor/PWA app.
 *
 * Usage: node scripts/bundle-indexes.js
 * Requires: gcloud auth application-default login
 */
import { Storage } from '@google-cloud/storage'
import { writeFileSync, mkdirSync, existsSync } from 'node:fs'
import { gunzipSync } from 'node:zlib'
import { join, dirname } from 'node:path'
import { fileURLToPath } from 'node:url'

const __dirname = dirname(fileURLToPath(import.meta.url))
const outputDir = join(__dirname, '..', 'public', 'indexes')
const bucketName = process.env.GCS_BUCKET || 'grn-5fish-datasources'

const indexes = ['languages', 'locations', 'programs']

async function main() {
  const storage = new Storage()
  const bucket = storage.bucket(bucketName)

  if (!existsSync(outputDir)) {
    mkdirSync(outputDir, { recursive: true })
  }

  for (const name of indexes) {
    // Save as .bin to avoid Android stripping/decompressing .gz files
    const outputFileName = `${name}.bin`
    const outputPath = join(outputDir, outputFileName)

    console.log(`Downloading ${name} from gs://${bucketName}/...`)
    try {
      const [files] = await bucket.getFiles({ prefix: name })
      const file = files.find((f) => f.name.endsWith('.msp.gz'))

      if (!file) {
        console.warn(`  No .msp.gz file found for ${name}, skipping`)
        continue
      }

      const [gzipped] = await file.download()
      const contents = gunzipSync(gzipped)
      writeFileSync(outputPath, contents)
      console.log(
        `  Saved ${outputPath} (${(contents.length / 1024).toFixed(0)} KB, decompressed from ${(gzipped.length / 1024).toFixed(0)} KB)`,
      )
    } catch (err) {
      console.error(`  Error downloading ${name}:`, err.message)
    }
  }

  console.log('Done.')
}

main().catch(console.error)

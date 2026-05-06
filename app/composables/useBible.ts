// ── DBP (Bible Brain) API ──────────────────────────────────────────────
const DBP_API = 'https://4.dbt.io/api'
const DBP_KEY = '6be3cdbff4ef2d5beb0c0d328cc1d584'

// ── DBL (Digital Bible Library / api.bible) API ───────────────────────
const DBL_API = 'https://api.scripture.api.bible/v1'
const DBL_KEY = '1dd87bac1341f2f357d5e4a73994cb95'

// ── Shared types ──────────────────────────────────────────────────────

type BibleApiType = 'dbp' | 'dbl'

interface BibleEdition {
  abbr: string // DBP abbreviation or DBL dblId (16-char hex)
  name: string
  language: string
  source: BibleApiType
  copyright?: string
}

interface BibleBook {
  bookId: string
  bookName: string
  testament: string
  chapters: number[]
}

interface BibleVerse {
  bookId: string
  bookName: string
  chapter: number
  verseStart: number
  verseText: string
}

interface BibleAudioChapter {
  bookId: string
  chapter: number
  path: string // MP3 URL
  timeCodes?: Array<{ verseId: string; start: number; end: number }>
}

interface BibleFilesets {
  audioFileset: string | null
  textFileset: string | null
  books: BibleBook[]
  source: BibleApiType
  copyright?: string
  name?: string
  languageName?: string
}

// ── LUMO / DBP video types ──────────────────────────────────────────────

export interface LumoBible {
  abbr: string // DBP bible abbr (e.g. 'ENGLCF' for LUMO Christmas Film)
  name: string // e.g. 'Holy Bible, New International Version® - LUMO Christmas Film'
  language: string
  filesetId: string // dbp-vid fileset id (e.g. 'ENGLCFP2DV')
}

export interface LumoPassage {
  bookId: string // e.g. 'MAT'
  bookName: string // e.g. 'Matthew'
  chapterStart: number
  verseStart: number
  verseEnd: number
  path: string // HLS .m3u8 URL
  thumbnail: string
  duration: number // seconds
  youtubeUrl?: string
}

// ── API detection ─────────────────────────────────────────────────────

/** 16-char hex = DBL bible ID, anything else = DBP */
function detectApiType(bibleId: string): BibleApiType {
  return /^[0-9a-f]{16}$/i.test(bibleId) ? 'dbl' : 'dbp'
}

// ── DBP fetch helper ──────────────────────────────────────────────────

async function fetchDbp(path: string, params: Record<string, string> = {}) {
  const query = new URLSearchParams({ key: DBP_KEY, v: '4', ...params })
  const url = `${DBP_API}/${path}?${query}`
  const res = await fetch(url)
  if (!res.ok) throw new Error(`DBP API error: ${res.status}`)
  return res.json()
}

// ── DBL fetch helper ──────────────────────────────────────────────────

async function fetchDbl(path: string, params: Record<string, string> = {}) {
  const query = new URLSearchParams(params)
  const qs = query.toString()
  const url = qs ? `${DBL_API}/${path}?${qs}` : `${DBL_API}/${path}`
  const res = await fetch(url, { headers: { 'api-key': DBL_KEY } })
  if (!res.ok) throw new Error(`DBL API error: ${res.status}`)
  return res.json()
}

// ── DBL response parsing ──────────────────────────────────────────────

/**
 * Parse DBL HTML chapter content into verse objects.
 * The API returns HTML like:
 *   <span data-number="1" data-sid="GEN 1:1" class="v">1</span>verse text here...
 * We split on `<span data-number` and extract the verse number from the attribute.
 * Ported from DblAPI.java:654-688 with updates for the current API format.
 */
function parseDblHtmlVerses(html: string, bookId: string, chapter: number): BibleVerse[] {
  const parts = html.split('<span data-number')
  const verses: BibleVerse[] = []

  for (const part of parts) {
    // Skip the preamble (content before the first <span data-number)
    if (!part.includes('>')) continue

    // Extract verse number from the data-number attribute: ="1" ...>
    const numMatch = part.match(/="(\d+)"/)
    if (!numMatch) continue
    const verseNum = Number.parseInt(numMatch[1], 10)

    // Find the end of the opening <span> tag (after the ">" that closes it)
    const closeAngle = part.indexOf('>')
    if (closeAngle < 0) continue
    let remainder = part.substring(closeAngle + 1)

    // Skip past the verse number text and closing </span>
    const closeSpan = remainder.indexOf('</span>')
    if (closeSpan >= 0) {
      remainder = remainder.substring(closeSpan + 7)
    }

    // Strip all remaining HTML tags and clean up whitespace
    const text = remainder
      .replace(/<[^>]+>/g, ' ')
      .replace(/\s+/g, ' ')
      .trim()

    if (text && verseNum > 0) {
      verses.push({
        bookId,
        bookName: bookId,
        chapter,
        verseStart: verseNum,
        verseText: text,
      })
    }
  }
  return verses
}

/**
 * Extract the volume suffix number from a DBL volume ID (e.g. "abc123-01" → 1).
 * Lower suffix is preferred. From BibleCommon.java:2754-2765.
 */
function getVolumeSuffix(volumeId: string): number {
  const pos = volumeId.indexOf('-')
  if (pos > 0 && pos < volumeId.length - 1) {
    const suffix = volumeId.substring(pos + 1)
    const n = Number.parseInt(suffix, 10)
    if (!Number.isNaN(n)) return n
  }
  return 0
}

// ── DBL caches (module-level, persist for session) ────────────────────

interface DblBibleInfo {
  id: string // volume ID (e.g. "abc123-01")
  dblId: string // 16-char hex bible ID
  name: string
  languageId: string
  languageName: string
  copyright?: string
  info?: string
}

let dblBiblesCache: DblBibleInfo[] | null = null
let dblAudioBiblesCache: DblBibleInfo[] | null = null
let dblCacheTime = 0
const DBL_CACHE_TTL = 30 * 60 * 1000 // 30 minutes

function decodeDblBible(b: any): DblBibleInfo {
  let dblId = b.dblId || ''
  // relatedDbl can override the dblId (from DblAPI.java:536-543)
  if (b.relatedDbl && b.relatedDbl !== 'null') {
    const parts = b.relatedDbl.split(',')
    dblId = parts.length === 2 ? parts[1] : b.relatedDbl
  }
  return {
    id: b.id || '',
    dblId,
    name: b.name || '',
    languageId: b.language?.id || '',
    languageName: b.language?.name || '',
    copyright: b.copyright ?? undefined,
    info: b.info ?? undefined,
  }
}

async function ensureDblCache(): Promise<void> {
  if (dblBiblesCache && dblAudioBiblesCache && Date.now() - dblCacheTime < DBL_CACHE_TTL) return
  const [biblesRes, audioBiblesRes] = await Promise.all([fetchDbl('bibles'), fetchDbl('audio-bibles')])
  dblBiblesCache = (biblesRes?.data || []).map(decodeDblBible)
  dblAudioBiblesCache = (audioBiblesRes?.data || []).map(decodeDblBible)
  dblCacheTime = Date.now()
}

// ── DBP-specific functions ────────────────────────────────────────────

async function getDbpBibles(languageCode: string): Promise<BibleEdition[]> {
  const data = await fetchDbp('bibles', { language_code: languageCode, media: 'audio' })
  return (data?.data || []).map((b: any) => ({
    abbr: b.abbr,
    name: b.name || b.abbr,
    language: typeof b.language === 'string' ? b.language : b.language?.name || '',
    source: 'dbp' as const,
  }))
}

async function getDbpFilesets(bibleAbbr: string): Promise<BibleFilesets> {
  const data = await fetchDbp(`bibles/${bibleAbbr}`)
  const bible = data?.data
  if (!bible) return { audioFileset: null, textFileset: null, books: [], source: 'dbp' }

  const filesets = bible.filesets?.['dbp-prod'] || []
  let audioFileset: string | null = null
  let textFileset: string | null = null

  for (const fs of filesets) {
    const type = fs.type || ''
    if (!audioFileset && (type === 'audio_drama' || type === 'audio')) audioFileset = fs.id
    if (!textFileset && (type === 'text_plain' || type === 'text_format')) textFileset = fs.id
  }

  const books: BibleBook[] = (bible.books || []).map((b: any) => ({
    bookId: b.book_id,
    bookName: b.name || b.book_id,
    testament: b.testament || '',
    chapters: Array.isArray(b.chapters)
      ? b.chapters.map((c: any) => (typeof c === 'number' ? c : c.number || 0)).filter(Boolean)
      : [],
  }))

  return {
    audioFileset,
    textFileset,
    books,
    source: 'dbp',
    name: bible.name,
    languageName: bible.language?.name || (typeof bible.language === 'string' ? bible.language : ''),
  }
}

async function getDbpAudioChapter(
  filesetId: string,
  bookId: string,
  chapter: number,
): Promise<BibleAudioChapter | null> {
  const data = await fetchDbp(`bibles/filesets/${filesetId}/${bookId}/${chapter}`)
  const items = data?.data || []
  if (items.length > 0) {
    return {
      bookId: items[0].book_id || bookId,
      chapter: items[0].chapter_start || chapter,
      path: items[0].path || '',
    }
  }
  return null
}

async function getDbpTextChapter(filesetId: string, bookId: string, chapter: number): Promise<BibleVerse[]> {
  const data = await fetchDbp(`bibles/filesets/${filesetId}/${bookId}/${chapter}`)
  return (data?.data || []).map((v: any) => ({
    bookId: v.book_id || bookId,
    bookName: v.book_name || bookId,
    chapter: v.chapter || chapter,
    verseStart: v.verse_start || 0,
    verseText: v.verse_text || '',
  }))
}

// ── DBL-specific functions ────────────────────────────────────────────

async function getDblBibles(languageCode: string): Promise<BibleEdition[]> {
  // Use the language filter parameter to avoid fetching all bibles
  const data = await fetchDbl('audio-bibles', { language: languageCode })
  const audioBibles: DblBibleInfo[] = (data?.data || []).map(decodeDblBible)

  // Deduplicate by dblId, preferring lowest volume suffix
  const seen = new Map<string, DblBibleInfo>()
  for (const b of audioBibles) {
    const existing = seen.get(b.dblId)
    if (!existing || getVolumeSuffix(existing.id) > getVolumeSuffix(b.id)) {
      seen.set(b.dblId, b)
    }
  }

  return [...seen.values()].map((b) => ({
    abbr: b.dblId,
    name: b.name,
    language: b.languageName,
    source: 'dbl' as const,
    copyright: b.copyright,
  }))
}

async function getDblFilesets(dblBibleId: string): Promise<BibleFilesets> {
  await ensureDblCache()

  // Find audio and text volume IDs matching this dblId (lowest suffix wins)
  let audioVolumeId: string | null = null
  let textVolumeId: string | null = null
  let bibleName = ''
  let languageName = ''
  let copyright: string | undefined

  for (const ab of dblAudioBiblesCache!) {
    if (ab.dblId.toLowerCase() === dblBibleId.toLowerCase()) {
      if (!audioVolumeId || getVolumeSuffix(audioVolumeId) > getVolumeSuffix(ab.id)) {
        audioVolumeId = ab.id
        bibleName = ab.name
        languageName = ab.languageName
        copyright = ab.copyright
      }
    }
  }

  for (const tb of dblBiblesCache!) {
    if (tb.dblId.toLowerCase() === dblBibleId.toLowerCase()) {
      if (!textVolumeId || getVolumeSuffix(textVolumeId) > getVolumeSuffix(tb.id)) {
        textVolumeId = tb.id
        if (!bibleName) {
          bibleName = tb.name
          languageName = tb.languageName
        }
        if (!copyright) copyright = tb.copyright
      }
    }
  }

  // Fetch books with chapters from whichever volume we have
  // Prefer audio books since that's what we primarily play
  const volumeForBooks = audioVolumeId || textVolumeId
  if (!volumeForBooks) return { audioFileset: null, textFileset: null, books: [], source: 'dbl' }

  const isAudio = volumeForBooks === audioVolumeId
  const booksEndpoint = isAudio ? `audio-bibles/${volumeForBooks}/books` : `bibles/${volumeForBooks}/books`

  const booksData = await fetchDbl(booksEndpoint, { 'include-chapters': 'true' })
  const rawBooks = booksData?.data || []

  const books: BibleBook[] = rawBooks.map((b: any) => {
    const chapters = (b.chapters || [])
      .map((c: any) => {
        const num = typeof c === 'object' ? Number.parseInt(c.number, 10) : Number.parseInt(c, 10)
        return Number.isNaN(num) ? 0 : num
      })
      .filter((n: number) => n > 0)
    return {
      bookId: b.id || b.bookId || '',
      bookName: b.name || b.nameLong || b.id || '',
      testament: '', // DBL doesn't return testament info in books endpoint
      chapters,
    }
  })

  // Assign testament based on canonical book order
  for (const book of books) {
    book.testament = getTestament(book.bookId)
  }

  return {
    audioFileset: audioVolumeId,
    textFileset: textVolumeId,
    books,
    source: 'dbl',
    copyright,
    name: bibleName,
    languageName,
  }
}

async function getDblAudioChapter(
  audioVolumeId: string,
  bookId: string,
  chapter: number,
): Promise<BibleAudioChapter | null> {
  const chapterId = `${bookId}.${chapter}`
  const data = await fetchDbl(`audio-bibles/${audioVolumeId}/chapters/${chapterId}`)
  const ch = data?.data
  if (!ch) return null

  // Parse time codes if present
  let timeCodes: BibleAudioChapter['timeCodes']
  if (ch.timecodes && Array.isArray(ch.timecodes)) {
    timeCodes = ch.timecodes.map((tc: any) => ({
      verseId: tc.verseId || '',
      start: Number.parseFloat(tc.start) || 0,
      end: Number.parseFloat(tc.end) || 0,
    }))
  }

  return {
    bookId,
    chapter,
    path: ch.resourceUrl || '',
    timeCodes,
  }
}

async function getDblTextChapter(textVolumeId: string, bookId: string, chapter: number): Promise<BibleVerse[]> {
  const chapterId = `${bookId}.${chapter}`
  const data = await fetchDbl(`bibles/${textVolumeId}/chapters/${chapterId}`)
  const ch = data?.data
  if (!ch?.content) return []
  return parseDblHtmlVerses(ch.content, bookId, chapter)
}

// ── Canonical Bible book order (for testament assignment) ─────────────

const OT_BOOKS = new Set([
  'GEN',
  'EXO',
  'LEV',
  'NUM',
  'DEU',
  'JOS',
  'JDG',
  'RUT',
  '1SA',
  '2SA',
  '1KI',
  '2KI',
  '1CH',
  '2CH',
  'EZR',
  'NEH',
  'EST',
  'JOB',
  'PSA',
  'PRO',
  'ECC',
  'SNG',
  'ISA',
  'JER',
  'LAM',
  'EZK',
  'DAN',
  'HOS',
  'JOL',
  'AMO',
  'OBA',
  'JON',
  'MIC',
  'NAM',
  'HAB',
  'ZEP',
  'HAG',
  'ZEC',
  'MAL',
])

function getTestament(bookId: string): string {
  return OT_BOOKS.has(bookId) ? 'OT' : 'NT'
}

// ── Public composable ─────────────────────────────────────────────────

// ── LUMO / DBP video functions ──────────────────────────────────────────

/** Get video bibles (LUMO, etc.) available for an ISO language code. */
async function getLumoBibles(languageCode: string): Promise<LumoBible[]> {
  const data = await fetchDbp('bibles', { language_code: languageCode, media: 'video_stream' })
  const bibles: LumoBible[] = []
  for (const b of data?.data || []) {
    const vidFilesets = b.filesets?.['dbp-vid'] || []
    const videoFileset = vidFilesets.find((fs: any) => fs.type === 'video_stream')
    if (!videoFileset) continue
    bibles.push({
      abbr: b.abbr,
      name: b.name || b.abbr,
      language: typeof b.language === 'string' ? b.language : b.language?.name || '',
      filesetId: videoFileset.id,
    })
  }
  return bibles
}

/** Append DBP auth params (key, v) to an .m3u8 stream URL. */
function appendDbpAuth(url: string): string {
  if (!url) return url
  const sep = url.includes('?') ? '&' : '?'
  return `${url}${sep}key=${DBP_KEY}&v=4`
}

/** Get all passages (scene segments) for a LUMO video bible fileset. */
async function getLumoPassages(filesetId: string): Promise<LumoPassage[]> {
  const data = await fetchDbp(`bibles/filesets/${filesetId}`)
  const passages: LumoPassage[] = []
  for (const p of data?.data || []) {
    passages.push({
      bookId: p.book_id || '',
      bookName: p.book_name || p.book_id || '',
      chapterStart: p.chapter_start || 0,
      verseStart: p.verse_start || 0,
      verseEnd: p.verse_end || 0,
      path: appendDbpAuth(p.path || ''),
      thumbnail: p.thumbnail || '',
      duration: p.duration || 0,
      youtubeUrl: p.youtube_url || undefined,
    })
  }
  return passages
}

export function useBible() {
  /**
   * Get audio Bibles for a language from BOTH DBP and DBL, merged.
   */
  async function getBibles(languageCode: string): Promise<BibleEdition[]> {
    const [dbpResult, dblResult] = await Promise.allSettled([getDbpBibles(languageCode), getDblBibles(languageCode)])
    return [
      ...(dbpResult.status === 'fulfilled' ? dbpResult.value : []),
      ...(dblResult.status === 'fulfilled' ? dblResult.value : []),
    ]
  }

  /**
   * Get filesets for a Bible, auto-detecting the API source.
   */
  async function getFilesets(bibleAbbr: string): Promise<BibleFilesets> {
    if (detectApiType(bibleAbbr) === 'dbl') {
      return getDblFilesets(bibleAbbr)
    }
    return getDbpFilesets(bibleAbbr)
  }

  /**
   * Get audio URL for a chapter, auto-detecting the API source.
   */
  async function getAudioChapter(
    filesetId: string,
    bookId: string,
    chapter: number,
  ): Promise<BibleAudioChapter | null> {
    try {
      if (detectApiType(filesetId) === 'dbl') {
        return await getDblAudioChapter(filesetId, bookId, chapter)
      }
      return await getDbpAudioChapter(filesetId, bookId, chapter)
    } catch (e) {
      console.warn('getAudioChapter failed:', e)
      return null
    }
  }

  /**
   * Get verse text for a chapter, auto-detecting the API source.
   */
  async function getTextChapter(filesetId: string, bookId: string, chapter: number): Promise<BibleVerse[]> {
    try {
      if (detectApiType(filesetId) === 'dbl') {
        return await getDblTextChapter(filesetId, bookId, chapter)
      }
      return await getDbpTextChapter(filesetId, bookId, chapter)
    } catch (e) {
      console.warn('getTextChapter failed:', e)
      return []
    }
  }

  return {
    getBibles,
    getFilesets,
    getAudioChapter,
    getTextChapter,
    detectApiType,
    getLumoBibles,
    getLumoPassages,
  }
}

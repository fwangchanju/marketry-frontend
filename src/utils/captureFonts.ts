// 캡처 이미지에 넣을 글꼴 CSS — 찍을 영역에 실제로 쓰인 글자와 굵기의 조각만 고른다.
// 글꼴은 글자 범위(unicode-range)별로 약 276개 조각으로 쪼개져 있다. 캡처 라이브러리는 기본값으로 조각을 전부 내려받아 이미지에
// 넣기 때문에(캡처 한 번에 요청 250건 안팎) 조각을 쪼갠 뒤 캡처가 느려졌다. 화면에서 브라우저가 필요한 조각만 받는 것과 같은 기준으로 고른다.

type FontFace = { rule: CSSFontFaceRule; family: string; weight: number; ranges: Array<[number, number]> }

let cachedFaces: FontFace[] | null = null

function parseRanges(value: string): Array<[number, number]> {
  const ranges: Array<[number, number]> = []
  for (const match of value.matchAll(/U\+([0-9a-f?]+)(?:-([0-9a-f]+))?/gi)) {
    const start = Number.parseInt(match[1].replaceAll('?', '0'), 16)
    const end = match[2] ? Number.parseInt(match[2], 16) : Number.parseInt(match[1].replaceAll('?', 'f'), 16)
    ranges.push([start, end])
  }
  return ranges
}

// @layer·@media 같은 묶음 안에 든 글꼴 정의까지 읽는다.
function collectFontFaces(rules: CSSRuleList, faces: FontFace[]) {
  for (const rule of Array.from(rules)) {
    if (rule instanceof CSSFontFaceRule) {
      const family = rule.style.getPropertyValue('font-family').replaceAll(/['"]/g, '').trim()
      const weight = Number.parseInt(rule.style.getPropertyValue('font-weight'), 10) || 400
      faces.push({ rule, family, weight, ranges: parseRanges(rule.style.getPropertyValue('unicode-range')) })
    } else if ('cssRules' in rule) {
      collectFontFaces((rule as CSSGroupingRule).cssRules, faces)
    }
  }
}

function readFontFaces(): FontFace[] {
  if (cachedFaces) return cachedFaces
  const faces: FontFace[] = []
  for (const sheet of Array.from(document.styleSheets)) {
    try {
      collectFontFaces(sheet.cssRules, faces)
    } catch {
      // 다른 출처의 스타일시트는 읽을 수 없다.
    }
  }
  // 스타일시트가 아직 다 안 올라온 상태(조각이 하나도 없음)일 때는 저장하지 않는다.
  if (faces.length > 0) cachedFaces = faces
  return faces
}

// CSS 글꼴 굵기 대응 — 정확히 있는 굵기, 없으면 400~500은 서로, 그 위는 더 굵은 쪽 먼저, 그 아래는 더 얇은 쪽 먼저.
function matchedWeight(wanted: number, available: number[]): number {
  if (available.includes(wanted)) return wanted
  const sorted = [...available].sort((a, b) => a - b)
  const lighter = sorted.filter(weight => weight < wanted).reverse()
  const heavier = sorted.filter(weight => weight > wanted)
  if (wanted >= 400 && wanted <= 500) {
    const between = sorted.filter(weight => weight > wanted && weight <= 500)
    return [...between, ...lighter, ...heavier][0] ?? sorted[0]
  }
  return (wanted < 400 ? [...lighter, ...heavier] : [...heavier, ...lighter])[0] ?? sorted[0]
}

function usedWeights(root: HTMLElement): Set<number> {
  const weights = new Set<number>()
  const visit = (element: Element) => {
    const hasText = Array.from(element.childNodes).some(node => node.nodeType === Node.TEXT_NODE && (node.textContent ?? '').trim() !== '')
    if (hasText) weights.add(Number.parseInt(getComputedStyle(element).fontWeight, 10) || 400)
  }
  visit(root)
  for (const element of Array.from(root.querySelectorAll('*'))) visit(element)
  return weights
}

function usedCodePoints(root: HTMLElement): Set<number> {
  const points = new Set<number>()
  for (let code = 0x20; code <= 0x7e; code += 1) points.add(code) // 기본 라틴 문자·숫자·기호는 항상 포함한다.
  for (const char of root.textContent ?? '') points.add(char.codePointAt(0) ?? 0)
  return points
}

// 한 번 내려받은 글꼴 조각은 data URL로 메모리에 두고 다음 캡처에서 다시 받지 않는다.
const embeddedFonts = new Map<string, Promise<string>>()

const FONT_FETCH_ATTEMPTS = 3
// nginx의 일반 요청 제한(초당 20건)에 화면의 다른 요청도 들어가므로 여유를 둔다.
const FONT_REQUEST_INTERVAL_MS = 100
let fontRequestQueue: Promise<void> = Promise.resolve()

function wait(ms: number): Promise<void> {
  return new Promise(resolve => window.setTimeout(resolve, ms))
}

// 렌더러는 캡처마다 새 페이지를 열어 메모리의 글꼴이 사라진다. 렌더러 판(capture=mobile)에서만 받은 조각을 브라우저 저장소에 두고 다음 페이지에서 다시 쓴다.
// 일반 사용자 캡처는 이 저장소를 쓰지 않는다. 저장소를 못 쓰면 지금처럼 서버에서 받는다.
const FONT_DB_NAME = 'marketry-capture-fonts'
const FONT_STORE_NAME = 'fonts'
let fontDbPromise: Promise<IDBDatabase | null> | null = null

function openFontDb(): Promise<IDBDatabase | null> {
  if (fontDbPromise) return fontDbPromise
  fontDbPromise = new Promise(resolve => {
    if (typeof indexedDB === 'undefined' || typeof location === 'undefined' || new URLSearchParams(location.search).get('capture') !== 'mobile') {
      resolve(null)
      return
    }
    const request = indexedDB.open(FONT_DB_NAME, 1)
    request.onupgradeneeded = () => { request.result.createObjectStore(FONT_STORE_NAME) }
    request.onsuccess = () => resolve(request.result)
    request.onerror = () => resolve(null)
    request.onblocked = () => resolve(null)
  })
  return fontDbPromise
}

async function readStoredFont(url: string): Promise<string | null> {
  const db = await openFontDb()
  if (!db) return null
  return new Promise(resolve => {
    const request = db.transaction(FONT_STORE_NAME).objectStore(FONT_STORE_NAME).get(url)
    request.onsuccess = () => resolve(typeof request.result === 'string' && request.result.startsWith('data:') ? request.result : null)
    request.onerror = () => resolve(null)
  })
}

async function writeStoredFont(url: string, dataUrl: string): Promise<void> {
  const db = await openFontDb()
  if (!db) return
  await new Promise<void>(resolve => {
    const transaction = db.transaction(FONT_STORE_NAME, 'readwrite')
    transaction.objectStore(FONT_STORE_NAME).put(dataUrl, url)
    transaction.oncomplete = () => resolve()
    transaction.onerror = () => resolve()
    transaction.onabort = () => resolve()
  })
}

async function responseToDataUrl(response: Response): Promise<string> {
  const blob = await response.blob()
  return new Promise<string>((resolve, reject) => {
    const reader = new FileReader()
    reader.onload = () => resolve(String(reader.result))
    reader.onerror = () => reject(reader.error)
    reader.readAsDataURL(blob)
  })
}

// 화면을 그리며 이미 받은 조각은 브라우저 캐시에 있다. 서버에 요청하지 않으므로 요청 간격을 두지 않고 바로 쓴다. 없거나 확인할 수 없으면 null이다.
async function readHttpCachedFont(url: string): Promise<string | null> {
  try {
    const response = await fetch(url, { cache: 'only-if-cached', mode: 'same-origin' })
    return response.ok ? await responseToDataUrl(response) : null
  } catch {
    return null
  }
}

async function fetchFontDataUrl(url: string): Promise<string> {
  let lastError: unknown
  for (let attempt = 1; attempt <= FONT_FETCH_ATTEMPTS; attempt += 1) {
    try {
      const response = await fetch(url)
      if (!response.ok) {
        if (response.status === 429 && attempt < FONT_FETCH_ATTEMPTS) {
          await wait(1000 * attempt)
          continue
        }
        throw new Error(`글꼴을 받지 못했습니다(${response.status}): ${url}`)
      }
      return await responseToDataUrl(response)
    } catch (error) {
      lastError = error
      if (attempt < FONT_FETCH_ATTEMPTS) await wait(300 * attempt)
    }
  }
  throw lastError
}

function embedFontUrl(url: string): Promise<string> {
  const cached = embeddedFonts.get(url)
  if (cached) return cached
  const loading = readStoredFont(url).then(async stored => {
    if (stored) return stored
    const httpCached = await readHttpCachedFont(url)
    if (httpCached) {
      await writeStoredFont(url, httpCached)
      return httpCached
    }
    // 여러 캡처가 동시에 시작돼도 같은 페이지의 글꼴 요청은 한 번에 하나씩 보낸다.
    const queued = fontRequestQueue.then(async () => {
      await wait(FONT_REQUEST_INTERVAL_MS)
      const dataUrl = await fetchFontDataUrl(url)
      await writeStoredFont(url, dataUrl)
      return dataUrl
    })
    fontRequestQueue = queued.then(() => undefined, () => undefined)
    return queued
  })
  // 실패한 요청은 다음 캡처에서 다시 시도한다.
  loading.catch(() => embeddedFonts.delete(url))
  embeddedFonts.set(url, loading)
  return loading
}

// 글꼴 정의의 파일 주소를 내려받은 data URL로 바꾼다. 캡처 라이브러리는 cssText를 받으면 파일을 대신 받아 주지 않아서 직접 넣어야 한다.
async function embedFontUrls(cssText: string): Promise<string> {
  const urls = [...new Set(Array.from(cssText.matchAll(/url\((['"]?)([^)'"]+)\1\)/g), match => match[2]))]
  // 일부 조각만 빠지면 해당 글자만 대체 글꼴로 그려져 한 이미지 안에서 폭과 굵기가 달라진다.
  // 필요한 글꼴은 전부 넣거나 캡처를 실패시킨다.
  let embedded = cssText
  for (const url of urls) {
    const dataUrl = await embedFontUrl(new URL(url, document.baseURI).href)
    embedded = embedded.split(url).join(dataUrl)
  }
  return embedded
}

// 찍을 영역에 필요한 글꼴 CSS(파일은 data URL로 넣은 것). 글꼴 정의를 못 읽거나 고른 조각이 하나도 없거나 받지 못하면 undefined(라이브러리 기본 동작)다.
export async function fontCssFor(root: HTMLElement | HTMLElement[]): Promise<string | undefined> {
  // 동적 글꼴 조각이 아직 로드 중이면 캡처 시점에 따라 굵기·폭이 달라진다.
  await document.fonts?.ready
  const faces = readFontFaces()
  if (faces.length === 0) return undefined
  const roots = Array.isArray(root) ? root : [root]
  const points = new Set(roots.flatMap(element => [...usedCodePoints(element)]))
  const wanted = new Set(roots.flatMap(element => [...usedWeights(element)]))
  const picked: string[] = []
  for (const family of new Set(faces.map(face => face.family))) {
    const familyFaces = faces.filter(face => face.family === family)
    const available = [...new Set(familyFaces.map(face => face.weight))]
    const neededWeights = new Set([...wanted].map(weight => matchedWeight(weight, available)))
    for (const face of familyFaces) {
      if (!neededWeights.has(face.weight)) continue
      const covers = face.ranges.length === 0 || face.ranges.some(([start, end]) => [...points].some(point => point >= start && point <= end))
      if (covers) picked.push(face.rule.cssText)
    }
  }
  if (picked.length === 0) return undefined
  return embedFontUrls(picked.join('\n'))
}

// 지도를 다 그린 뒤 캡처에 쓸 글꼴 조각을 미리 받아 둔다(2026-12-19). 화면에 안 쓰인 조각을 첫 캡처 때 하나씩 받느라
// 몇 초 걸리던 것을 캡처 전에 끝내 둔다. 받는 방식(한 번에 하나·0.1초 간격, 브라우저 캐시 먼저)은 캡처와 같다. 실패하면 캡처 때 다시 받는다.
export function preloadCaptureFonts(root: HTMLElement): void {
  fontCssFor(root).catch(() => undefined)
}

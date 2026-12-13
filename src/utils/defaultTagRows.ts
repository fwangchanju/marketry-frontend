// DEFAULT 페이지의 태그 칸이 쓰는 값 — 저장된 기본값과 지금 계정의 태그를 나라별로 같은 색끼리 모아 보여 준다.
// 태그 번호·이름표는 지도와 같은 규칙(sectorTags.ts)을 쓴다.
import { SECTOR_TAG_COLORS, type SectorTags } from './sectorTags.ts'

export type TagMarket = 'korea' | 'japan' | 'taiwan' | 'usa'
// 사이트의 국가 순서(한국 → 일본 → 대만 → 미국).
export const TAG_MARKET_ROWS: readonly { market: TagMarket; label: string }[] = [
  { market: 'korea', label: '한국' },
  { market: 'japan', label: '일본' },
  { market: 'taiwan', label: '대만' },
  { market: 'usa', label: '미국' },
]
export const TAG_MARKETS: readonly TagMarket[] = TAG_MARKET_ROWS.map(row => row.market)

export type DefaultTagEntry = { key: string; name: string; tag: number }
export type DefaultTagNamesState = 'ready' | 'loading' | 'error'
export type DefaultTagRow = {
  market: TagMarket
  label: string
  saved: DefaultTagEntry[]
  // 불러오기 전에는 null이다(다른 항목의 현재값과 같다).
  current: DefaultTagEntry[] | null
  changed: boolean
  namesState: DefaultTagNamesState
}
export type DefaultTagValues = Record<TagMarket, SectorTags>

// 저장값은 태그 번호(0~4)다. 모르는 번호·모양은 지도와 같이 쓰지 않는다.
export function tagMapOf(value: unknown): SectorTags {
  if (!value || typeof value !== 'object' || Array.isArray(value)) return {}
  const tags: Record<string, number> = {}
  for (const [key, tag] of Object.entries(value)) {
    if (typeof tag === 'number' && Number.isInteger(tag) && tag >= 0 && tag < SECTOR_TAG_COLORS.length) tags[key] = tag
  }
  return tags
}

// 태그가 붙은 대분류를 같은 색끼리 모아 이름으로 보여 준다. 이름을 모르는 태그는 지도도 쓰지 않으므로 뺀다.
export function tagEntriesOf(names: ReadonlyMap<string, string> | undefined, tags: SectorTags): DefaultTagEntry[] {
  if (!names) return []
  const entries: DefaultTagEntry[] = []
  for (const [key, tag] of Object.entries(tags)) {
    const name = names.get(key)
    if (name && Number.isInteger(tag) && tag >= 0 && tag < SECTOR_TAG_COLORS.length) entries.push({ key, name, tag })
  }
  return entries.sort((a, b) => a.tag - b.tag || a.name.localeCompare(b.name, 'ko'))
}

// 저장 순서와 상관없이 같은 태그 묶음인지 본다.
export function sameSectorTags(a: SectorTags, b: SectorTags): boolean {
  const keys = new Set([...Object.keys(a), ...Object.keys(b)])
  for (const key of keys) if (a[key] !== b[key]) return false
  return true
}

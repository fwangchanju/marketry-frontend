import { useMemo } from 'react'
import { useQuery } from '@tanstack/react-query'
import client from '@/api/client'
import { useCustomPreferences } from '@/hooks/useCustomPreferences'
import { useDefaultPreferences } from '@/hooks/useDefaultPreferences'
import { useHeatmap } from '@/hooks/useHeatmap'
import { INFREQUENT_DATA_CACHE } from '@/hooks/cacheConfig'
import type { SnapshotCategory } from '@/markets/useSnapshotClassification'
import { profileDefaultForSettingKey, readSavedSetting } from '@/utils/settingsSchema'
import { NO_SECTOR_TAGS, sectorTagKey, type SectorTags } from '@/utils/sectorTags'
import { sectorTaxonomyOf } from '@/utils/yahooSector'
import { sameSectorTags, TAG_MARKET_ROWS, tagEntriesOf, tagMapOf, type DefaultTagRow, type DefaultTagValues, type DefaultTagNamesState } from '@/utils/defaultTagRows'

export type DefaultTagProfile = 'marketry' | 'exchange'

// 지도가 대분류에 붙인 태그를 이름으로 바꾸려면 지도와 같은 분류 목록이 필요하다.
// MARKETRY는 나라별 공개 분류(한국은 지도), 거래소는 한국 지도·대만 분류·일본/미국 고정 11개 업종을 쓴다.
function categoryNamesOf(categories: readonly SnapshotCategory[] | undefined) {
  if (!categories) return undefined
  return new Map(categories.map(category => [sectorTagKey({ sectorId: category.id, stableKey: category.stableKey }), category.name]))
}

// 일본·미국 거래소 칸(야후파이낸스)은 종목 파일과 상관없이 11개 업종과 미분류로 정해져 있다.
const YAHOO_EXCHANGE_NAMES = new Map(sectorTaxonomyOf([]).categories.map(category => [sectorTagKey({ sectorId: category.id }), category.name]))

// DEFAULT 페이지 태그 칸의 나라별 설정값(이 MODE의 default)과 현재값(계정 태그 → 공개 기본값)을 읽고,
// 저장된 태그가 있는 나라만 분류 목록을 받아 이름을 붙인다.
export function useDefaultTagRows(profile: DefaultTagProfile, defaults: Record<string, unknown> | undefined, showCurrent: boolean): {
  rows: DefaultTagRow[]
  currentByMarket: DefaultTagValues | null
} {
  const { data: account, isLoaded } = useCustomPreferences()
  const publicDefaults = useDefaultPreferences()
  const savedByMarket = useMemo<Record<string, SectorTags>>(
    () => Object.fromEntries(TAG_MARKET_ROWS.map(({ market }) => [market, tagMapOf(defaults?.[`${market}.sectorTags`])])),
    [defaults],
  )
  // 지금 계정이 쓰는 태그 — 저장한 태그가 있으면 그것, 없으면 공개 기본값(비회원·텔레그램 지도와 같다).
  const currentByMarket = useMemo<DefaultTagValues | null>(() => {
    if (!isLoaded || !publicDefaults.isFetched) return null
    const values = {} as DefaultTagValues
    for (const { market } of TAG_MARKET_ROWS) {
      const key = `${market}.${profile}.sectorTags`
      const saved = readSavedSetting(key, account)
      values[market] = tagMapOf(saved.found ? saved.value : profileDefaultForSettingKey(publicDefaults.data, key, NO_SECTOR_TAGS).value)
    }
    return values
  }, [account, isLoaded, profile, publicDefaults.data, publicDefaults.isFetched])

  const needed = useMemo<Record<string, boolean>>(() => Object.fromEntries(TAG_MARKET_ROWS.map(({ market }) => [
    market,
    Object.keys(savedByMarket[market]).length > 0 || Object.keys(currentByMarket?.[market] ?? {}).length > 0,
  ])), [savedByMarket, currentByMarket])

  // 한국은 업종 이름을 지도 응답(/map)의 대분류에서 얻는다. 태그가 있을 때만 받는다.
  const korea = useHeatmap('ALL_STOCK', profile === 'exchange' ? 'KRX' : 'MARKETRY', false, { enabled: needed.korea })
  // 일본·미국 MARKETRY는 공개 분류 목록을 쓴다. 거래소 칸은 위의 고정 목록이라 받지 않는다.
  const japan = useQuery({
    queryKey: ['japan', 'categories', undefined],
    queryFn: async (): Promise<SnapshotCategory[]> => (await client.get<SnapshotCategory[]>('/japan/categories')).data,
    enabled: needed.japan && profile === 'marketry',
    ...INFREQUENT_DATA_CACHE,
  })
  const usa = useQuery({
    queryKey: ['usa', 'categories', undefined],
    queryFn: async (): Promise<SnapshotCategory[]> => (await client.get<SnapshotCategory[]>('/usa/categories')).data,
    enabled: needed.usa && profile === 'marketry',
    ...INFREQUENT_DATA_CACHE,
  })
  const taiwanSource = profile === 'exchange' ? 'EXCHANGE' : undefined
  const taiwan = useQuery({
    queryKey: ['taiwan', 'categories', taiwanSource],
    queryFn: async (): Promise<SnapshotCategory[]> => (await client.get<SnapshotCategory[]>('/taiwan/categories', { params: { source: taiwanSource } })).data,
    enabled: needed.taiwan,
    ...INFREQUENT_DATA_CACHE,
  })

  const koreaNames = useMemo(() => (korea.data ? new Map(korea.data.items.map(node => [sectorTagKey(node), node.sectorName])) : undefined), [korea.data])
  const names: Record<string, ReadonlyMap<string, string> | undefined> = {
    korea: koreaNames,
    japan: profile === 'exchange' ? YAHOO_EXCHANGE_NAMES : categoryNamesOf(japan.data),
    taiwan: categoryNamesOf(taiwan.data),
    usa: profile === 'exchange' ? YAHOO_EXCHANGE_NAMES : categoryNamesOf(usa.data),
  }
  const errors: Record<string, boolean> = {
    korea: korea.isError,
    japan: profile === 'marketry' && japan.isError,
    taiwan: taiwan.isError,
    usa: profile === 'marketry' && usa.isError,
  }
  const namesStateOf = (market: string): DefaultTagNamesState => {
    if (!needed[market] || names[market] !== undefined) return 'ready'
    return errors[market] ? 'error' : 'loading'
  }

  const rows = TAG_MARKET_ROWS.map(({ market, label }): DefaultTagRow => {
    const currentTags = showCurrent && currentByMarket ? currentByMarket[market] : null
    return {
      market,
      label,
      saved: tagEntriesOf(names[market], savedByMarket[market]),
      current: currentTags === null ? null : tagEntriesOf(names[market], currentTags),
      changed: currentTags !== null && !sameSectorTags(savedByMarket[market], currentTags),
      namesState: namesStateOf(market),
    }
  })
  return { rows, currentByMarket }
}

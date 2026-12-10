import type { ComponentProps } from 'react'
import type SettingsPanel from '@/components/SettingsPanel'
import type { SnapshotTaxonomy } from './useSnapshotTaxonomy'
import { snapshotMarketInfo, type SnapshotMarket } from '@/utils/markets'
import type { TaxonomyKey } from '@/utils/taxonomyNames'
import type { MarketPanel } from './marketContract'

// 시장이 넘긴 MarketPanel을 설정창 속성으로 바꾼다. MAP·GRAPH·SUMMARY 화면이 같이 쓴다.
export function settingsPanelPropsOf(panel: MarketPanel): Pick<ComponentProps<typeof SettingsPanel>, 'onlyTaxonomy' | 'alsoTaxonomies' | 'withoutMiddle' | 'onSelectTaxonomy' | 'snapshotTime' | 'draftKeyMap' | 'tabStorageName'> {
  return {
    onlyTaxonomy: panel.modeLimit?.only,
    alsoTaxonomies: panel.modeLimit?.also,
    withoutMiddle: panel.modeLimit?.withoutMiddle ?? false,
    onSelectTaxonomy: panel.selectTaxonomy,
    snapshotTime: panel.snapshotTime,
    draftKeyMap: panel.draftKeyMap ?? undefined,
    tabStorageName: panel.tabStorageName ?? undefined,
  }
}

// 한국: MODE 세 칸을 모두 연다. 설정 이름이 한국 이름 그대로라 바꿔 찾을 이름표가 없다.
export function koreaPanel({ selectTaxonomy, snapshotTime, tabStorageName = null }: { selectTaxonomy: MarketPanel['selectTaxonomy']; snapshotTime: string | null | undefined; tabStorageName?: string | null }): MarketPanel {
  return { modeLimit: null, selectTaxonomy, snapshotTime: snapshotTime ?? null, draftKeyMap: null, tabStorageName }
}

// 스냅샷 시장이 고를 수 있는 모드. MARKETRY에 더해 시장마다 정해진 것(일본·미국은 내 기준, 대만은 거래소·내 기준)을 연다.
export function snapshotModeLimit(market: SnapshotMarket): NonNullable<MarketPanel['modeLimit']> {
  const modes: readonly TaxonomyKey[] = snapshotMarketInfo(market).modes
  return { only: 'MARKETRY', also: modes, withoutMiddle: !modes.includes('KRX') }
}

// 일본·미국(정해진 시각마다 받은 시세로 그리는 시장): MARKETRY와 관리자에게 여는 내 기준만 고르고 가운데 칸은 비운다.
// 내 기준의 설정 이름은 시장 이름(japan.mine.… 등)이라 변경 점을 그 이름으로 찾는다.
export function snapshotPanel({ market, taxonomy, selectTaxonomy, snapshotTime, draftKeyMap, tabStorageName }: {
  market: SnapshotMarket
  taxonomy: SnapshotTaxonomy
  selectTaxonomy: (taxonomy: SnapshotTaxonomy) => void
  snapshotTime: string | null
  draftKeyMap: Readonly<Record<string, string>> | null
  tabStorageName: string
}): MarketPanel {
  return {
    modeLimit: snapshotModeLimit(market),
    selectTaxonomy: next => selectTaxonomy(next === 'NXT' ? 'KRX' : next),
    snapshotTime,
    draftKeyMap: taxonomy === 'MINE' ? draftKeyMap : null,
    tabStorageName,
  }
}

import type { ListOnlySession } from '@/utils/listOnlySession'
import type { TierRangeSlot } from '@/utils/tierRangeSlot'
import type { ComponentProps, ReactNode } from 'react'
import type ChangeRateBar from '@/components/ChangeRateBar'
import type Heatmap from '@/components/Heatmap'
import type { StockChangeSectionState } from '@/markets/stockChangeFilter'
import type { SettingsColorSection, SettingsStrongIndustryColorSection } from '@/components/settings/CommonSections'
import type { SettingsSectorLevelSection, SettingsTopPickSection } from '@/components/settings/SectorSections'
import type { CurrencyUnit } from '@/utils/currencyUnit'
import type { FilteredHeatmapSectorNode } from '@/hooks/useFilteredHeatmap'
import type { HeatmapSectorNode, MarketValueTierItem } from '@/types/api'
import type { ColorScaleConfig } from '@/utils/heatmapColorScale'
import type { MarketValueExclusions } from '@/utils/marketValueTier'
import type { SectorTags } from '@/utils/sectorTags'
import type { ExcludedSector } from '@/utils/sectorExclusion'
import type { TaxonomyKey } from '@/utils/taxonomyNames'
import type { MapReplay } from '@/hooks/useMapReplay'

// 모든 시장이 화면에 넘겨야 하는 것. 화면은 이 모양만 알고 어느 시장인지, 시세가 어디서 오는지 묻지 않는다.
// 필수 항목에 ?(생략 가능)를 붙이지 않는다 — 한 시장이라도 빠뜨리면 빌드가 실패해야 한다.
export const MARKET_IDS = ['KOREA', 'JAPAN', 'TAIWAN', 'USA'] as const
export type MarketId = (typeof MARKET_IDS)[number]

// 지수 막대. 그 날짜의 값이 없으면 항목을 빼지 말고 이유를 넘긴다(빠뜨린 것과 정말 없는 것을 구분한다).
export type MarketIndexBar =
  | { key: string; name: string; value: number }
  | { key: string; name: string; value: null; reason: string }

// 자료 상태. 로딩·실패·다시 시도를 따로 빠뜨릴 수 없게 한 덩어리로 넘긴다.
export type MarketDataState =
  | { status: 'loading' }
  | { status: 'error'; retry: () => void }
  | { status: 'ready' }

export interface MarketPeriod {
  snapshotTime: string | null
  // 시계에 보일 시각. 저장된 시각과 다르게 보이는 시장(한국)만 넘기고, 없으면 snapshotTime을 보인다.
  clockTime?: string | null
  liveSnapshotTime: string | null
  // 지난 날짜나 기간을 보는 중인지.
  isPast: boolean
  rangeStart: string | null
  excludedStocks: { stockCode: string; stockName: string }[]
  clear: () => void
  // 날짜 고르기. 달력 모양은 같고 날짜 목록만 시장마다 다르다.
  picker: ReactNode
  // MAP 하루 재생. 그날 장중 시세가 없거나 지금 쓸 수 없는 시장·화면은 null이다.
  replay: MapReplay | null
  // 재생할 수 있는지 아직 모르는 동안(첫 로딩·날짜 이동) true. 툴바가 하루 재생 자리를 흐리게 미리 잡아 다른 아이콘이 밀리지 않게 한다.
  isReplayPending: boolean
  // PC MAP의 우클릭 창이 하루 선 없이 목록만 보이는 세션. 그 밖에는 null이다.
  listOnlySession: ListOnlySession | null
}

// 나라마다 있고 없는 기능. 없으면 null을 넘긴다. 화면은 시장 이름이 아니라 이 값이 있는지만 본다.
export interface MarketFeatures {
  subMarkets: { id: string; label: string }[] | null
  afterHours: boolean
  // 정해진 시간대에 종목을 거르는 동안의 안내.
  timeWindowNotice: ReactNode | null
  exchangeTaxonomy: boolean
}

export interface MarketScreenData {
  id: MarketId
  label: string
  currencyUnit: CurrencyUnit
  // 장 상태(와 있으면 등락률 기준). 지난 날짜·기간에는 화면이 숨긴다.
  session: ReactNode
  tree: HeatmapSectorNode[]
  // 빈 목록으로 빠져나가지 못하게 하나 이상을 요구한다.
  indexBars: [MarketIndexBar, ...MarketIndexBar[]]
  state: MarketDataState
  // 상태와 관계없이 새로고침 칸이 쓰는 값.
  refresh: { run: () => void; isRunning: boolean; help: string }
  period: MarketPeriod
  isMineEmpty: boolean
  // 내 기준을 만들러 가는 주소(그 시장의 SECTOR).
  mineSetupPath: string
  features: MarketFeatures
}

// 화면이 쓰는 설정값. 저장하는 곳과 이름은 시장마다 달라도 화면에 넘기는 모양은 같다.
export interface MarketFilters {
  // slot·setSlot은 범위 두 벌을 쓰는 한국만 준다.
  valueRange: { tiers: MarketValueTierItem[]; slot?: TierRangeSlot; setSlot?: (slot: TierRangeSlot) => void; minIndex: number; maxIndex: number; setRange: (min: number, max: number) => void; excluded: MarketValueExclusions; countLabel?: string }
  sectorExclusion: { enabled: boolean; toggle: () => void; excludedIds: ReadonlySet<number>; rows: ExcludedSector[]; exclude: (sectorId: number, sectorName: string) => void; remove: (sectorId: number) => void; suspendedStockCount: number | null }
}

export interface MarketColors {
  colorScale: ColorScaleConfig
  strongIndustryColor: string
  legendSwatches: ComponentProps<typeof ChangeRateBar>['swatches']
  scaleSection: ComponentProps<typeof SettingsColorSection>
  strongSection: ComponentProps<typeof SettingsStrongIndustryColorSection>
}

// 그래프가 쓰는 값. 막대는 화면이 계산하고, 시장은 지금·N분 전 자료와 설정만 넘긴다.
export interface MarketGraph {
  depth: number
  setDepth: (depth: number) => void
  selectableDepth: number
  useSimpleAverage: boolean
  setUseSimpleAverage: (useSimple: boolean) => void
  beforeMinutes: number
  setBeforeMinutes: (minutes: number) => void
  // "N분 전 대비"를 보는 중인지와, 그때의 N분 전 자료·지수 차이.
  showDelta: boolean
  toggleDelta: () => void
  beforeNodes: HeatmapSectorNode[]
  deltaIndexBars: MarketIndexBar[]
  // 화면의 등락률이 전일 종가 대비인지. 시간외처럼 기준이 다르면 하루 흐름 선과 숫자가 맞지 않아 선을 쓰지 않는다.
  isDailyBasis: boolean
}

type HeatmapProps = ComponentProps<typeof Heatmap>

// 지도가 쓰는 값. 업종을 들어가고 나오는 것, 캡처, MOBILE, 설정창 배치는 화면이 맡는다.
export interface MarketMap {
  // 바뀌면 들어간 업종을 처음으로 돌린다(코스피·코스닥 등).
  scope: string
  filteredNodes: FilteredHeatmapSectorNode[]
  // 보여 줄 업종 단계. 0은 업종 박스 없이 종목만, null은 제한 없음.
  maxDepth: number | null
  // 시장 전체를 볼 때의 전체 종목 수.
  totalStockCount: number
  heatmap: Pick<HeatmapProps, 'marketValueDepthRange' | 'weightedAvgDepthRange' | 'simpleAvgDepthRange' | 'upDownCountDepthRange' | 'tile' | 'canExclude' | 'labelMinAreaPercent' | 'stockLabelMode' | 'decimalPlaces' | 'topPickSectorKeys'> & { stretch: HeatmapProps['stretch'] | null }
  boxSizeRatio: number
  setBoxSizeRatio: (ratio: number) => void
  // 캡처를 찍기 전에 화면이 멈췄는지 보는 값. 툴바 시각처럼 움직이는 표시가 바뀌면 다시 기다린다.
  captureSettleKey: string
  stockPopupOnHover: boolean
  setStockPopupOnHover: (onHover: boolean) => void
  changeFilters: StockChangeSectionState
  // 대분류에 붙인 태그와 바꾸기.
  sectorTags: SectorTags
  setSectorTags: (tags: SectorTags) => void
  // 그룹명 앞 링크 아이콘을 보일지(링크 팝업의 스위치).
  sectorLinkIconEnabled: boolean
  setSectorLinkIconEnabled: (enabled: boolean) => void
  sectorLevel: ComponentProps<typeof SettingsSectorLevelSection>
  topPick: ComponentProps<typeof SettingsTopPickSection>
  // 거래 정지로 지도 자료에서 빠진 종목. 종목 검색 창이 열려 있을 때만 받는다(setNeeded). 따로 빠지는 종목이 없는 시장은 null.
  suspended: { nodes: HeatmapSectorNode[]; setNeeded: (needed: boolean) => void } | null
  // 화면의 등락률이 전일 종가 대비인지. 아니면 그룹 우클릭 창에 하루 흐름 선을 쓰지 않는다(MarketGraph와 같은 뜻).
  isDailyBasis: boolean
  // 지수를 받거나 다시 받는 중(그룹 등락률 미리보기가 기다린다).
  isIndexPending: boolean
}

// 설정창의 MODE 칸과 저장 동작. 모든 시장이 모든 칸을 채운다 — 하나라도 빠뜨리면 빌드가 실패한다(2026-12-09).
// 예전에는 시장마다 설정창 속성을 마음대로 골라 넘겨서, 한 시장에서 값이 빠져도 알 수 없었다(일본·미국 강조 색상).
export interface MarketPanel {
  // 고를 수 있는 모드. null이면 MARKETRY·거래소·내 기준 세 칸을 모두 연다(한국).
  // 있으면 기본 모드(only)와 추가로 여는 모드(also)만 고를 수 있고, withoutMiddle이면 가운데 칸을 비운다(일본·미국).
  modeLimit: { only: TaxonomyKey; also: readonly TaxonomyKey[]; withoutMiddle: boolean } | null
  selectTaxonomy: (taxonomy: TaxonomyKey) => void
  // MODE 아래에 보이는 분류 최종 변경 시각.
  snapshotTime: string | null
  // 설정창 항목이 한국 설정 이름으로 적어 둔 변경 점을 이 시장의 저장 이름으로 찾는다. 한국은 null.
  draftKeyMap: Readonly<Record<string, string>> | null
  // 고른 탭을 기억하는 이름. null이면 화면 이름(Map·Graph·Summary)을 쓴다.
  tabStorageName: string | null
}

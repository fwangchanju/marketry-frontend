import { useLocation } from 'react-router-dom'
import { snapshotRouteFrom } from '@/utils/markets'
import { useSnapshotPublishedAt } from '@/markets/useSnapshotPublishedAt'
import { useSnapshotTaxonomy } from '@/markets/useSnapshotTaxonomy'
import { useSnapshotColorSettings } from '@/markets/useSnapshotColorSettings'
import { useSnapshotSectorExclusion } from '@/markets/useSnapshotSectorExclusion'
import { marketMenu } from '@/utils/marketMenu'
import { useCallback, useMemo } from 'react'
import { useStockPopupOnHover } from '@/hooks/useStockChart'
import { useSnapshotTierRange } from '@/markets/useSnapshotTierRange'
import { useFilteredHeatmap } from '@/hooks/useFilteredHeatmap'
import { resolveHeatmapColor } from '@/utils/heatmapColorScale'
import { mapTileMethod } from '@/utils/mapStretch'

import { useTopPickSectorKeys } from '@/hooks/useTopPickSectorKeys'
import MapScreen from '@/components/MapScreen'
import type { MarketMap } from '@/markets/marketContract'
import { snapshotMarketData } from '@/markets/snapshotMarketData'
import { SNAPSHOT_MARKETS } from '@/markets/snapshotMarkets'
import { useSnapshotMapPreferences } from '@/markets/useSnapshotMapPreferences'
import { useSnapshotMarketSummary } from '@/markets/useSnapshotMarketSummary'
import { INDEX_AFTER_HOURS_UNSUPPORTED_REASON, INDEX_OUTSIDE_REGULAR_REASON, useStockChangeFilter } from '@/markets/stockChangeFilter'
import { isUsaRegularSnapshot } from '@/utils/usaMarketSession'
import type { SnapshotMarket } from '@/utils/markets'
import { NO_SECTOR_TAGS, type SectorTags } from '@/utils/sectorTags'
import { usePageSetting } from '@/hooks/usePageSetting'
import { useLocalPersistedState } from '@/hooks/useLocalPersistedState'
import { useIsNarrowScreen } from '@/hooks/useIsNarrowScreen'
import { snapshotSettingKey } from '@/utils/snapshotSettingKey'
import { snapshotPanel } from '@/markets/marketPanel'

const STOCK_LABEL_MODES = ['off', 'nameOnly', 'rateOnly', 'both'] as const

// 스냅샷 시장의 MAP 데이터를 공통 화면에 넘긴다.
export default function SnapshotMap({ market }: { market: SnapshotMarket }) {
  const { mapDepth, mapDraftKeyMap, tabStorage, routeMarket, fixed } = SNAPSHOT_MARKETS[market]
  const { pathname } = useLocation()
  const { taxonomy, selectTaxonomy } = useSnapshotTaxonomy(market)
  // 하루 재생은 PC에서만 켠다(MOBILE·텔레그램 캡처 제외, 한국과 같다).
  const isNarrow = useIsNarrowScreen()
  const source = useSnapshotMarketSummary(market, taxonomy, true, !isNarrow && new URLSearchParams(window.location.search).get('capture') !== 'mobile')
  const { tree, snapshotTime, isLoading, isIndexLoading, isIndexFetching, settingPrefix, currencyUnit, totalCount } = source
  const { preferences, update, isLoadingDefaults } = useSnapshotMapPreferences(market, taxonomy)
  const [sectorTags, setSectorTags] = usePageSetting<SectorTags>(snapshotSettingKey(`${SNAPSHOT_MARKETS[market].settingPrefix}sectorTags`, taxonomy), NO_SECTOR_TAGS)
  // 그룹명 앞 링크 아이콘 — 링크를 고를 때 느낌만 보는 스위치라 계정에 저장하지 않고 이 브라우저에만 둔다(하루·기간처럼, 처음은 끔). 네 나라·모드가 같이 쓴다(2026-12-23 사용자 결정).
  const [sectorLinkIconEnabled, setSectorLinkIconEnabled] = useLocalPersistedState('map.sectorLinkIconEnabled', false)
  const publishedAt = useSnapshotPublishedAt(market, taxonomy)
  const tierRange = useSnapshotTierRange(settingPrefix, currencyUnit)
  const sectorExclusion = useSnapshotSectorExclusion(settingPrefix, tree, tierRange.excludedMarketValueTiers, taxonomy === 'MINE' ? market : null)
  const colorSettings = useSnapshotColorSettings({ taxonomy, participantScope: routeMarket })
  const { colorScale } = colorSettings
  // 종목 등락 방향의 지수 기준 — 모든 종목을 그 시장 지수(닛케이·S&P500) 하나와 비교한다. 지수 막대와 같은 값이다(종가 칸은 종가 기준 값).
  // 애프터 별도 기준 등락률은 지수가 장 마감 종가에 멈춰 있어 비교하지 않는다.
  // 미국 프리·애프터 시각(종가 보기 제외)도 막는다. 일본은 프리·애프터가 없다.
  const isOutsideRegular = market === 'USA' && !source.basis.isCloseView && snapshotTime !== null && !isUsaRegularSnapshot(snapshotTime)
  const indexRate = source.basis.choice === 'afterHours' || isOutsideRegular ? null : source.indexBars[0]?.value ?? null
  const indexRateOf = useCallback(() => indexRate, [indexRate])
  const stockChangeIndex = useMemo(() => (
    indexRate !== null ? { rateOf: indexRateOf, reason: '' }
      : { rateOf: null, reason: source.basis.choice === 'afterHours' ? INDEX_AFTER_HOURS_UNSUPPORTED_REASON : isOutsideRegular ? INDEX_OUTSIDE_REGULAR_REASON : source.isIndexLoading ? '지수 값을 불러오는 중입니다.' : '이 시각의 지수 값이 없습니다.' }
  ), [indexRate, indexRateOf, source.basis.choice, isOutsideRegular, source.isIndexLoading])
  const stockChange = useStockChangeFilter(taxonomy, stockChangeIndex)
  const [stockPopupOnHover, setStockPopupOnHover] = useStockPopupOnHover(fixed.stockPopupOnHover)
  const directionFilters = useMemo(() => ({ stockChange: stockChange.rule }), [stockChange.rule])
  const { filteredRootNodes, availableMaxDepth } = useFilteredHeatmap(tree, sectorExclusion.excludedIds, tierRange.excludedMarketValueTiers, directionFilters)
  const topPickMaxSelectableDepth = preferences.maxDepth === null ? Math.max(mapDepth, availableMaxDepth) : preferences.maxDepth
  const topPickSectorKeys = useTopPickSectorKeys({ nodes: filteredRootNodes, enabled: preferences.topPickEnabled, depth: preferences.topPickDepth, maxDepth: topPickMaxSelectableDepth, count: preferences.topPickCount, metric: preferences.activeDepthMetric })
  const depthRange: [number, number] | null = preferences.depthMetricEnabled ? [preferences.depthMetricMinIndex, preferences.depthMetricMaxIndex] : null
  const metricRange = (metric: typeof preferences.activeDepthMetric) => (preferences.activeDepthMetric === metric ? depthRange : null)
  const topPick: MarketMap['topPick'] = {
    taxonomy,
    availableMaxDepth,
    sectorLevelEnabled: preferences.sectorLevelEnabled,
    topPickDepth: preferences.topPickDepth,
    topPickCount: preferences.topPickCount,
    topPickEnabled: preferences.topPickEnabled,
    onToggleTopPick: () => update({ topPickEnabled: !preferences.topPickEnabled }),
    topPickMaxSelectableDepth,
    onChangeTopPickDepth: (depth: number) => update({ topPickDepth: depth }),
    onChangeTopPickCount: (count: number) => update({ topPickCount: count }),
  }
  const sectorLevel: MarketMap['sectorLevel'] = {
    taxonomy,
    availableMaxDepth,
    maxDepth: preferences.maxDepth,
    sectorLevelEnabled: preferences.sectorLevelEnabled,
    onToggleSectorLevel: () => update({ sectorLevelEnabled: !preferences.sectorLevelEnabled }),
    onChangeMaxDepth: (value: number) => update({ maxDepth: value }),
    activeDepthMetric: preferences.activeDepthMetric,
    onChangeActiveDepthMetric: (metric: typeof preferences.activeDepthMetric) => update({ activeDepthMetric: metric }),
    depthMetricEnabled: preferences.depthMetricEnabled,
    onToggleDepthMetric: () => update({ depthMetricEnabled: !preferences.depthMetricEnabled }),
    depthMetricMinIndex: preferences.depthMetricMinIndex,
    depthMetricMaxIndex: preferences.depthMetricMaxIndex,
    onChangeDepthMetricRange: (minIndex: number, maxIndex: number) => update({ depthMetricMinIndex: minIndex, depthMetricMaxIndex: maxIndex }),
    stockLabelModeIndex: preferences.stockLabelModeIndex,
    stockLabelEnabled: preferences.stockLabelEnabled,
    onToggleStockLabel: () => update({ stockLabelEnabled: !preferences.stockLabelEnabled }),
    onChangeStockLabelModeIndex: (index: number) => update({ stockLabelModeIndex: index }),
    decimalPlacesIndex: preferences.decimalPlaces,
    onChangeDecimalPlacesIndex: (index: number) => update({ decimalPlaces: index }),
  }
  const setBoxSizeRatio = (ratio: number) => update({ boxSizeMarketCapRatio: ratio })
  return (
    <MapScreen
      market={snapshotMarketData(source, taxonomy, resolveHeatmapColor(8, colorScale), isLoading || isLoadingDefaults)}
      map={{
        scope: market,
        filteredNodes: filteredRootNodes,
        // 업종 단계를 끄면 박스를 묶지 않고 종목만 그린다.
        maxDepth: preferences.sectorLevelEnabled ? preferences.maxDepth : 0,
        totalStockCount: totalCount,
        heatmap: { marketValueDepthRange: metricRange('marketValue'), weightedAvgDepthRange: metricRange('weightedAvgChangeRate'), simpleAvgDepthRange: metricRange('simpleAvgChangeRate'), upDownCountDepthRange: metricRange('upDownCount'), stretch: null, tile: mapTileMethod(), canExclude: true, labelMinAreaPercent: fixed.boxLabelMinAreaPercent, stockLabelMode: preferences.stockLabelEnabled ? STOCK_LABEL_MODES[preferences.stockLabelModeIndex] ?? 'both' : 'off', decimalPlaces: preferences.decimalPlaces, topPickSectorKeys },
        boxSizeRatio: preferences.boxSizeMarketCapRatio,
        setBoxSizeRatio,
        captureSettleKey: snapshotTime ?? '',
        stockPopupOnHover, setStockPopupOnHover,
        changeFilters: stockChange.section,
        sectorTags, setSectorTags,
        sectorLinkIconEnabled, setSectorLinkIconEnabled,
        sectorLevel, topPick,
        suspended: null,
        isIndexPending: isIndexLoading || isIndexFetching,
      }}
      menu={marketMenu('/map', market, true)}
      taxonomy={taxonomy}
      filters={{
        valueRange: { ...tierRange, excluded: tierRange.excludedMarketValueTiers },
        sectorExclusion,
      }}
      colors={colorSettings}
      routes={{ summary: snapshotRouteFrom(pathname, '/summary', market), graph: snapshotRouteFrom(pathname, '/graph', market) }}
      routeMarket={routeMarket}
      panel={snapshotPanel({ market, taxonomy, selectTaxonomy, snapshotTime: publishedAt, draftKeyMap: mapDraftKeyMap, tabStorageName: tabStorage.map })}
    />
  )
}

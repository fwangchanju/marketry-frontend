import { snapshotRoute } from '@/utils/markets'
import { useSnapshotPublishedAt } from '@/markets/useSnapshotPublishedAt'
import { useSnapshotTaxonomy } from '@/markets/useSnapshotTaxonomy'
import { useSnapshotColorSettings } from '@/markets/useSnapshotColorSettings'
import { marketMenu } from '@/utils/marketMenu'
import { useMemo } from 'react'
import { useSnapshotTierRange } from '@/markets/useSnapshotTierRange'
import { useFilteredHeatmap } from '@/hooks/useFilteredHeatmap'
import { resolveHeatmapColor } from '@/utils/heatmapColorScale'

import MapScreen from '@/components/MapScreen'
import type { MarketMap } from '@/markets/marketContract'
import { snapshotMarketData } from '@/markets/snapshotMarketData'
import { SNAPSHOT_MARKETS } from '@/markets/snapshotMarkets'
import { useSnapshotMapDisplay } from '@/markets/useSnapshotMapDisplay'
import { useSnapshotMapPreferences } from '@/markets/useSnapshotMapPreferences'
import { useSnapshotMarketSummary } from '@/markets/useSnapshotMarketSummary'
import { useStockChangeFilter } from '@/markets/stockChangeFilter'
import type { SnapshotMarket } from '@/utils/markets'
import { NO_SECTOR_TAGS, type SectorTags } from '@/utils/sectorTags'
import { usePageSetting } from '@/hooks/usePageSetting'
import { useLocalPersistedState } from '@/hooks/useLocalPersistedState'
import { useIsNarrowScreen } from '@/hooks/useIsNarrowScreen'
import { snapshotSettingKey } from '@/utils/snapshotSettingKey'
import { snapshotPanel } from '@/markets/marketPanel'

// 스냅샷 시장의 MAP 데이터를 공통 화면에 넘긴다.
export default function SnapshotMap({ market }: { market: SnapshotMarket }) {
  const { mapDraftKeyMap, tabStorage, routeMarket } = SNAPSHOT_MARKETS[market]
  const { taxonomy, selectTaxonomy } = useSnapshotTaxonomy(market)
  // 하루 재생은 PC에서만 켠다(MOBILE·텔레그램 캡처 제외, 한국과 같다).
  const isNarrow = useIsNarrowScreen()
  const source = useSnapshotMarketSummary(market, taxonomy, true, !isNarrow && new URLSearchParams(window.location.search).get('capture') !== 'mobile')
  const { tree, snapshotTime, isLoading, isIndexLoading, isIndexFetching, settingPrefix, totalCount } = source
  const { preferences, update, isLoadingDefaults } = useSnapshotMapPreferences(market, taxonomy)
  const [sectorTags, setSectorTags] = usePageSetting<SectorTags>(snapshotSettingKey(`${SNAPSHOT_MARKETS[market].settingPrefix}sectorTags`, taxonomy), NO_SECTOR_TAGS)
  // 그룹명 앞 링크 아이콘 — 링크를 고를 때 느낌만 보는 스위치라 계정에 저장하지 않고 이 브라우저에만 둔다(하루·기간처럼, 처음은 끔). 네 나라·모드가 같이 쓴다(2026-12-23 사용자 결정).
  const [sectorLinkIconEnabled, setSectorLinkIconEnabled] = useLocalPersistedState('map.sectorLinkIconEnabled', false)
  const publishedAt = useSnapshotPublishedAt(market, taxonomy)
  const tierRange = useSnapshotTierRange(settingPrefix, tree)
  const colorSettings = useSnapshotColorSettings({ taxonomy, participantScope: routeMarket })
  const { colorScale } = colorSettings
  const stockChange = useStockChangeFilter(taxonomy)
  const directionFilters = useMemo(() => ({ stockChange: stockChange.rule }), [stockChange.rule])
  const { filteredRootNodes, availableMaxDepth } = useFilteredHeatmap(tree, tierRange.excludedMarketValueTiers, directionFilters)
  const { maxDepth, topPickMaxSelectableDepth, depthMetric, setDepthMetric, heatmap } = useSnapshotMapDisplay({ market, preferences, filteredRootNodes, availableMaxDepth })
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
    activeDepthMetric: depthMetric,
    onChangeActiveDepthMetric: setDepthMetric,
    depthMetricMinIndex: preferences.depthMetricMinIndex,
    depthMetricMaxIndex: preferences.depthMetricMaxIndex,
    onChangeDepthMetricRange: (minIndex: number, maxIndex: number) => update({ depthMetricMinIndex: minIndex, depthMetricMaxIndex: maxIndex }),
    decimalPlacesIndex: preferences.decimalPlaces,
    onChangeDecimalPlacesIndex: (index: number) => update({ decimalPlaces: index }),
  }
  const setBoxSizeRatio = (ratio: number) => update({ boxSizeMarketCapRatio: ratio })
  return (
    <MapScreen
      market={snapshotMarketData(source, taxonomy, resolveHeatmapColor(5, colorScale), isLoading || isLoadingDefaults)}
      map={{
        scope: market,
        filteredNodes: filteredRootNodes,
        maxDepth,
        totalStockCount: totalCount,
        heatmap: { ...heatmap, stretch: null },
        boxSizeRatio: preferences.boxSizeMarketCapRatio,
        setBoxSizeRatio,
        captureSettleKey: snapshotTime ?? '',
        stockChange,
        sectorTags, setSectorTags,
        sectorLinkIconEnabled, setSectorLinkIconEnabled,
        sectorLevel, topPick,
        suspended: null,
        isDailyBasis: true,
        isIndexPending: isIndexLoading || isIndexFetching,
      }}
      menu={marketMenu('/map', market, true)}
      taxonomy={taxonomy}
      filters={{
        valueRange: { ...tierRange, excluded: tierRange.excludedMarketValueTiers },
        suspendedStockCount: null,
      }}
      colors={colorSettings}
      routes={{ graph: snapshotRoute('/graph', market) }}
      routeMarket={routeMarket}
      panel={snapshotPanel({ market, taxonomy, selectTaxonomy, snapshotTime: publishedAt, draftKeyMap: mapDraftKeyMap, tabStorageName: tabStorage.map })}
    />
  )
}

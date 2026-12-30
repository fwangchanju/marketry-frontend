import { useMemo } from 'react'
import MobileScreen from '@/components/MobileScreen'
import { limitDepth, useFilteredHeatmap } from '@/hooks/useFilteredHeatmap'
import { useSnapshotColorSettings } from '@/markets/useSnapshotColorSettings'
import { useSnapshotSectorExclusion } from '@/markets/useSnapshotSectorExclusion'
import { useSnapshotTaxonomy } from '@/markets/useSnapshotTaxonomy'
import { useSnapshotTierRange } from '@/markets/useSnapshotTierRange'
import { snapshotMarketData } from '@/markets/snapshotMarketData'
import { SNAPSHOT_MARKETS } from '@/markets/snapshotMarkets'
import { useSnapshotMapDisplay } from '@/markets/useSnapshotMapDisplay'
import { useSnapshotMapPreferences } from '@/markets/useSnapshotMapPreferences'
import { useSnapshotMarketSummary } from '@/markets/useSnapshotMarketSummary'
import { resolveHeatmapColor } from '@/utils/heatmapColorScale'
import { marketMenu } from '@/utils/marketMenu'
import { toDisplayGroup } from '@/utils/mobileMapHeatmap'
import { NO_SECTOR_TAGS, sectorTagsById, type SectorTags } from '@/utils/sectorTags'
import { usePageSetting } from '@/hooks/usePageSetting'
import { snapshotSettingKey } from '@/utils/snapshotSettingKey'
import { isInDepthRange } from '@/utils/sectorDepth'
import { snapshotRoute, type SnapshotMarket } from '@/utils/markets'

const FILTERS = { stockChange: null }

// 스냅샷 시장의 MOBILE 그룹 등락률 데이터를 공통 화면에 넘긴다.
export default function SnapshotMobile({ market }: { market: SnapshotMarket }) {
  // MOBILE은 PC와 모드 선택이 섞이지 않게 자기 저장 이름을 쓴다(한국과 같다).
  const { taxonomy } = useSnapshotTaxonomy(market, 'mobile.modeSelection')
  const source = useSnapshotMarketSummary(market, taxonomy, false, true)
  const { tree, isLoading, isIndexLoading, isIndexFetching, settingPrefix, currencyUnit } = source
  const tierRange = useSnapshotTierRange(settingPrefix, tree)
  const { excludedIds: excludedSectorIds } = useSnapshotSectorExclusion(settingPrefix, tree, tierRange.excludedMarketValueTiers, taxonomy === 'MINE' ? market : null)
  const { colorScale, strongIndustryColor } = useSnapshotColorSettings({ taxonomy, participantScope: 'mine' })
  const { filteredRootNodes, availableMaxDepth } = useFilteredHeatmap(tree, excludedSectorIds, tierRange.excludedMarketValueTiers, FILTERS)
  const { preferences } = useSnapshotMapPreferences(market, taxonomy)
  const { maxDepth, heatmap } = useSnapshotMapDisplay({ market, preferences, filteredRootNodes, availableMaxDepth })
  // 종목 지도(/map)가 최상위에서 쓰는 것과 같은 단계 제한을 쓴다(한국과 같다).
  const groups = useMemo(() => (maxDepth !== null && maxDepth > 0 ? limitDepth(filteredRootNodes, maxDepth) : filteredRootNodes).map(toDisplayGroup), [filteredRootNodes, maxDepth])
  const [sectorTags] = usePageSetting<SectorTags>(snapshotSettingKey(`${SNAPSHOT_MARKETS[market].settingPrefix}sectorTags`, taxonomy), NO_SECTOR_TAGS)
  const tagById = useMemo(() => sectorTagsById(tree, sectorTags), [tree, sectorTags])
  return (
    <MobileScreen
      data={{
        market: snapshotMarketData(source, taxonomy, resolveHeatmapColor(5, colorScale), isLoading),
        scope: market,
        filteredNodes: filteredRootNodes,
        excludedTiers: tierRange.excludedMarketValueTiers,
        selectableDepth: 3,
        isIndexPending: isIndexLoading || isIndexFetching,
        isDailyBasis: true,
        colors: { colorScale, strongIndustryColor },
        mapPreview: {
          ...heatmap, groups, colorScale, strongIndustryColor, currencyUnit, sectorTags: tagById, showSectorLinkIcon: false,
          // 도착 화면(MapScreen)의 MOBILE과 같은 행 지표를 써야 전환 뒤 첫 행이 바뀌지 않는다.
          captureRowMetric: isInDepthRange(heatmap.simpleAvgDepthRange, 0) && !isInDepthRange(heatmap.weightedAvgDepthRange, 0) ? 'simpleAvgChangeRate' : 'weightedAvgChangeRate',
        },
        routes: { map: snapshotRoute('/map', market) },
        menu: marketMenu('/graph', market, true),
        routeMarket: SNAPSHOT_MARKETS[market].routeMarket,
        chartMarket: SNAPSHOT_MARKETS[market].routeMarket,
        onSelectIndex: null,
      }}
    />
  )
}

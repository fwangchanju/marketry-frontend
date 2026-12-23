import { useLocation } from 'react-router-dom'
import { useMemo } from 'react'
import MobileScreen from '@/components/MobileScreen'
import { useFilteredHeatmap } from '@/hooks/useFilteredHeatmap'
import { useSnapshotColorSettings } from '@/markets/useSnapshotColorSettings'
import { useSnapshotSectorExclusion } from '@/markets/useSnapshotSectorExclusion'
import { useSnapshotTaxonomy } from '@/markets/useSnapshotTaxonomy'
import { useSnapshotTierRange } from '@/markets/useSnapshotTierRange'
import { snapshotMarketData } from '@/markets/snapshotMarketData'
import { SNAPSHOT_MARKETS } from '@/markets/snapshotMarkets'
import { useSnapshotMarketSummary } from '@/markets/useSnapshotMarketSummary'
import { resolveHeatmapColor } from '@/utils/heatmapColorScale'
import { marketMenu } from '@/utils/marketMenu'
import { toDisplayGroup } from '@/utils/mobileMapHeatmap'
import { mapTileMethod } from '@/utils/mapStretch'
import { NO_SECTOR_TAGS, sectorTagsById, type SectorTags } from '@/utils/sectorTags'
import { usePageSetting } from '@/hooks/usePageSetting'
import { snapshotSettingKey } from '@/utils/snapshotSettingKey'
import { snapshotRouteFrom, type SnapshotMarket } from '@/utils/markets'

const FILTERS = { stockChange: null }
const NO_TOP_PICKS = new Set<string>()

// 스냅샷 시장의 MOBILE 업종 지도·그룹 등락률 데이터를 공통 화면에 넘긴다.
export default function SnapshotMobile({ market, mode }: { market: SnapshotMarket; mode: 'sector' | 'graph' }) {
  // MOBILE은 PC와 모드 선택이 섞이지 않게 자기 저장 이름을 쓴다(한국과 같다).
  const { pathname } = useLocation()
  const { taxonomy } = useSnapshotTaxonomy(market, 'mobile.modeSelection')
  const source = useSnapshotMarketSummary(market, taxonomy)
  const { tree, isLoading, isIndexLoading, isIndexFetching, settingPrefix, currencyUnit } = source
  const tierRange = useSnapshotTierRange(settingPrefix, currencyUnit)
  const { excludedIds: excludedSectorIds } = useSnapshotSectorExclusion(settingPrefix, tree, tierRange.excludedMarketValueTiers, taxonomy === 'MINE' ? market : null)
  const { colorScale, strongIndustryColor } = useSnapshotColorSettings({ taxonomy, participantScope: 'mine' })
  const { filteredRootNodes } = useFilteredHeatmap(tree, excludedSectorIds, tierRange.excludedMarketValueTiers, FILTERS)
  const groups = useMemo(() => filteredRootNodes.map(toDisplayGroup), [filteredRootNodes])
  const [sectorTags] = usePageSetting<SectorTags>(snapshotSettingKey(`${SNAPSHOT_MARKETS[market].settingPrefix}sectorTags`, taxonomy), NO_SECTOR_TAGS)
  const [sectorLinkIconEnabled] = usePageSetting(snapshotSettingKey(`${SNAPSHOT_MARKETS[market].settingPrefix}sectorLinkIconEnabled`, taxonomy), true)
  const tagById = useMemo(() => sectorTagsById(tree, sectorTags), [tree, sectorTags])
  return (
    <MobileScreen
      mode={mode}
      data={{
        market: snapshotMarketData(source, taxonomy, resolveHeatmapColor(8, colorScale), isLoading),
        scope: market,
        filteredNodes: filteredRootNodes,
        excludedTiers: tierRange.excludedMarketValueTiers,
        selectableDepth: 3,
        isIndexPending: isIndexLoading || isIndexFetching,
        colors: { colorScale, strongIndustryColor },
        mapPreview: { groups, marketValueDepthRange: null, weightedAvgDepthRange: null, simpleAvgDepthRange: null, upDownCountDepthRange: null, tile: mapTileMethod(), colorScale, labelMinAreaPercent: 2, stockLabelMode: 'both', decimalPlaces: 1, topPickSectorKeys: NO_TOP_PICKS, strongIndustryColor, currencyUnit, sectorTags: tagById, showSectorLinkIcon: sectorLinkIconEnabled },
        routes: { summary: snapshotRouteFrom(pathname, '/summary', market), graph: snapshotRouteFrom(pathname, '/graph', market), map: snapshotRouteFrom(pathname, '/map', market) },
        menus: { summary: marketMenu('/summary', market, true), graph: marketMenu('/graph', market, true) },
        routeMarket: SNAPSHOT_MARKETS[market].routeMarket,
        chartMarket: SNAPSHOT_MARKETS[market].routeMarket,
        onSelectIndex: null,
      }}
    />
  )
}

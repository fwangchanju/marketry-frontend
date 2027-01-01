import { useMemo } from 'react'
import { useNavigate } from 'react-router-dom'
import type { MobileMarketData } from '@/components/MobileScreen'
import { limitDepth } from '@/hooks/useFilteredHeatmap'
import { useKoreaSettings } from '@/markets/useKoreaSettings'
import { koreaMarketData } from '@/markets/koreaMarketData'
import { useKoreaIndexBars } from '@/markets/useKoreaIndexBars'
import { marketMenu } from '@/utils/marketMenu'
import { marketRoute } from '@/utils/marketRoute'
import { toDisplayGroup } from '@/utils/mobileMapHeatmap'
import { mapStretchFor, mapTileMethod } from '@/utils/mapStretch'
import { NO_GROUP_TAGS, groupTagsById, type GroupTags } from '@/utils/groupTags'
import { usePageSetting } from '@/hooks/usePageSetting'
import { profileSettingKey } from '@/utils/settingsSchema'
import { isInDepthRange } from '@/utils/groupDepth'

// 한국 MOBILE 그룹 등락률의 데이터. CALENDAR에서 밀 때 따라오는 MAP·GRAPH 미리보기도 쓴다.
// wholeMarket: 주소에 시장이 없는 CALENDAR에서는 앞서 고른 코스피·코스닥 대신 한국 전체를 본다.
export function useKoreaMobileData(wholeMarket = false): MobileMarketData {
  const navigate = useNavigate()
  const settings = useKoreaSettings({ allowChangeRateMode: true, allowReplay: true, defaultTaxonomy: 'MARKETRY', taxonomyStorageKey: 'mobile.modeSelection', wholeMarket })
  const { market, taxonomy, isLoading, filteredRootNodes, maxDepth, excludedMarketValueTiers, colorScale, strongIndustryColor, marketValueDepthRange, weightedAvgDepthRange, simpleAvgDepthRange, upDownCountDepthRange, topPickGroupKeys, boxLabelMinAreaPercent, decimalPlaces } = settings
  const index = useKoreaIndexBars(settings)
  // 종목 지도(/map)가 최상위에서 쓰는 것과 같은 트리·단계 제한을 쓴다.
  const groups = useMemo(() => (maxDepth != null && maxDepth > 0 ? limitDepth(filteredRootNodes, maxDepth) : filteredRootNodes).map(toDisplayGroup), [filteredRootNodes, maxDepth])
  const [groupTags] = usePageSetting<GroupTags>(profileSettingKey(settings.settingsProfile, 'heatmap.sectorTags'), NO_GROUP_TAGS)
  const tagById = useMemo(() => groupTagsById(settings.rootNodes, groupTags), [settings.rootNodes, groupTags])
  return {
    market: koreaMarketData(settings, index.indexBars, isLoading),
    scope: market,
    filteredNodes: filteredRootNodes,
    excludedTiers: excludedMarketValueTiers,
    // MARKETRY·내 기준은 대·중·소분류, 거래소는 1단계.
    selectableDepth: taxonomy === 'KRX' || taxonomy === 'NXT' ? 1 : 3,
    isIndexPending: index.isLoading || index.isFetching,
    isDailyBasis: settings.changeRateMode === 'daily',
    colors: { colorScale, strongIndustryColor },
    mapPreview: {
      groups, marketValueDepthRange, weightedAvgDepthRange, simpleAvgDepthRange, upDownCountDepthRange, stretch: mapStretchFor(taxonomy), tile: mapTileMethod(), colorScale, labelMinAreaPercent: boxLabelMinAreaPercent, decimalPlaces, topPickGroupKeys, strongIndustryColor, groupTags: tagById, showGroupLinkIcon: false,
      // 도착 화면(MapScreen)의 MOBILE과 같은 행 지표를 써야 전환 뒤 첫 행이 바뀌지 않는다.
      captureRowMetric: isInDepthRange(simpleAvgDepthRange, 0) && !isInDepthRange(weightedAvgDepthRange, 0) ? 'simpleAvgChangeRate' : 'weightedAvgChangeRate',
    },
    routes: { map: marketRoute('/map', market) },
    menu: marketMenu('/graph', market, true),
    routeMarket: 'korea',
    chartMarket: 'korea',
    onSelectIndex: key => navigate(marketRoute('/graph', key === 'market-index:KOSPI' ? 'KOSPI' : 'KOSDAQ'), { replace: true }),
  }
}

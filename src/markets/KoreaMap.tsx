import { useMemo, useState } from 'react'
import { useSearchParams } from 'react-router-dom'
import MapScreen from '@/components/MapScreen'
import { useKoreaSettings } from '@/markets/useKoreaSettings'
import { useIsNarrowScreen } from '@/hooks/useIsNarrowScreen'
import { koreaMarketData } from '@/markets/koreaMarketData'
import { useKoreaIndexBars } from '@/markets/useKoreaIndexBars'
import { mapStretchFor, mapTileMethod } from '@/utils/mapStretch'
import { marketMenu } from '@/utils/marketMenu'
import { marketRoute } from '@/utils/marketRoute'
import { collectItems } from '@/utils/sectorAverage'
import { NO_SECTOR_TAGS, type SectorTags } from '@/utils/sectorTags'
import { useHeatmap } from '@/hooks/useHeatmap'
import { collectSuspendedNodes } from '@/utils/hiddenStockReason'
import { usePageSetting } from '@/hooks/usePageSetting'
import { useLocalPersistedState } from '@/hooks/useLocalPersistedState'
import { profileSettingKey } from '@/utils/settingsSchema'
import { koreaPanel } from '@/markets/marketPanel'

// 한국 MAP의 데이터와 한국에만 있는 기능을 공통 화면에 넘긴다.
export default function KoreaMap() {
  const [searchParams] = useSearchParams()
  // 지수는 MOBILE의 그룹 등락률 미리보기에만 쓰므로 그때만 받는다. 하루 재생은 PC 화면에서만 연다.
  const isMobile = useIsNarrowScreen() && searchParams.get('capture') !== 'mobile'
  const settings = useKoreaSettings({ allowChangeRateMode: true, allowReplay: !isMobile && searchParams.get('capture') !== 'mobile' })
  const [sectorTags, setSectorTags] = usePageSetting<SectorTags>(profileSettingKey(settings.settingsProfile, 'heatmap.sectorTags'), NO_SECTOR_TAGS)
  // 그룹명 앞 링크 아이콘 — 링크를 고를 때 느낌만 보는 스위치라 계정에 저장하지 않고 이 브라우저에만 둔다(하루·기간처럼, 처음은 끔). 네 나라·모드가 같이 쓴다(2026-12-23 사용자 결정).
  const [sectorLinkIconEnabled, setSectorLinkIconEnabled] = useLocalPersistedState('map.sectorLinkIconEnabled', false)
  const { settingsModalProps, market, taxonomy, changeRateChoice, data, isLoading, rootNodes, filteredRootNodes, maxDepth, marketValueDepthRange, weightedAvgDepthRange, simpleAvgDepthRange, upDownCountDepthRange, boxSizeMarketCapRatio, onChangeBoxSizeMarketCapRatio, topPickSectorKeys, boxLabelMinAreaPercent, stockLabelMode, stockPopupOnHover, setStockPopupOnHover, decimalPlaces, excludedMarketValueTiers, stockChangeSection } = settings
  const index = useKoreaIndexBars(settings, isMobile)
  const suspendedStockCount = data?.suspendedStockCount ?? 0
  const [isSuspendedNeeded, setIsSuspendedNeeded] = useState(false)
  const { data: fullData } = useHeatmap(market, settings.source, false, { enabled: isSuspendedNeeded && suspendedStockCount > 0, snapshotTime: settings.pinnedSnapshotTime, includeSuspended: true })
  const suspendedNodes = useMemo(() => (fullData ? collectSuspendedNodes(fullData.items, rootNodes, settings.nxtOnly) : []), [fullData, rootNodes, settings.nxtOnly])
  return (
    <MapScreen
      market={koreaMarketData(settings, index.indexBars, isLoading)}
      map={{
        scope: market,
        filteredNodes: filteredRootNodes,
        maxDepth: maxDepth ?? null,
        // 정지로 지도에서 뺀 종목도 더해 전체 종목 수와 맞춘다.
        totalStockCount: rootNodes.reduce((sum, node) => sum + collectItems(node).length, 0) + suspendedStockCount,
        heatmap: { marketValueDepthRange, weightedAvgDepthRange, simpleAvgDepthRange, upDownCountDepthRange, stretch: mapStretchFor(taxonomy), tile: mapTileMethod(), canExclude: true, labelMinAreaPercent: boxLabelMinAreaPercent, stockLabelMode, decimalPlaces, topPickSectorKeys },
        boxSizeRatio: boxSizeMarketCapRatio,
        setBoxSizeRatio: onChangeBoxSizeMarketCapRatio,
        captureSettleKey: `${data?.snapshotTime}|${changeRateChoice}`,
        stockPopupOnHover, setStockPopupOnHover,
        changeFilters: stockChangeSection,
        sectorTags, setSectorTags,
        sectorLinkIconEnabled, setSectorLinkIconEnabled,
        sectorLevel: settingsModalProps,
        topPick: settingsModalProps,
        suspended: { nodes: suspendedNodes, setNeeded: setIsSuspendedNeeded },
        isDailyBasis: settings.changeRateMode === 'daily',
        isIndexPending: index.isLoading || index.isFetching,
      }}
      menu={marketMenu('/map', market, true)}
      taxonomy={settingsModalProps.taxonomy}
      filters={{
        valueRange: { tiers: settingsModalProps.tiers, slot: settingsModalProps.tierRangeSlot, setSlot: settingsModalProps.onChangeTierRangeSlot, minIndex: settingsModalProps.tierRangeMinIndex, maxIndex: settingsModalProps.tierRangeMaxIndex, setRange: settingsModalProps.onChangeTierRange, excluded: excludedMarketValueTiers },
        sectorExclusion: settings.sectorExclusion,
      }}
      colors={settings.colors}
      routes={{ graph: marketRoute('/graph', market) }}
      routeMarket="korea"
      panel={koreaPanel({ selectTaxonomy: settingsModalProps.onSelectTaxonomy, snapshotTime: data?.taxonomyUpdatedAt })}
    />
  )
}

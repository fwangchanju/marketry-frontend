import { useEffect, useMemo, useState } from 'react'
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
  const [searchParams, setSearchParams] = useSearchParams()
  // 지수는 MOBILE의 그룹 등락률 미리보기에만 쓰므로 그때만 받는다. 하루 재생은 PC 화면에서만 연다.
  const isMobile = useIsNarrowScreen() && searchParams.get('capture') !== 'mobile'
  const settings = useKoreaSettings({ allowChangeRateMode: true, allowReplay: !isMobile && searchParams.get('capture') !== 'mobile' })
  const [sectorTags, setSectorTags] = usePageSetting<SectorTags>(profileSettingKey(settings.settingsProfile, 'heatmap.sectorTags'), NO_SECTOR_TAGS)
  // 그룹명 앞 링크 아이콘 — 링크를 고를 때 느낌만 보는 스위치라 계정에 저장하지 않고 이 브라우저에만 둔다(하루·기간처럼, 처음은 끔). 네 나라·모드가 같이 쓴다(2026-12-23 사용자 결정).
  const [sectorLinkIconEnabled, setSectorLinkIconEnabled] = useLocalPersistedState('map.sectorLinkIconEnabled', false)
  const { settingsModalProps, market, taxonomy, changeRateChoice, data, isLoading, rootNodes, filteredRootNodes, maxDepth, marketValueDepthRange, weightedAvgDepthRange, simpleAvgDepthRange, upDownCountDepthRange, boxSizeMarketCapRatio, onChangeBoxSizeMarketCapRatio, topPickSectorKeys, onChangeAvgChangeRateUseSimple, onChangeSectorFilterEnabled, boxLabelMinAreaPercent, stockLabelMode, stockPopupOnHover, setStockPopupOnHover, decimalPlaces, excludedMarketValueTiers, stockChangeSection } = settings
  const index = useKoreaIndexBars(settings, isMobile)
  // 캡처는 MOBILE 화면과 같은 박스 크기(저장값이 없으면 시총 비례)로 찍는다.
  // 스크린샷 URL의 avgMode/sectorFilter를 반영하고, 소비한 쿼리 파라미터를 주소에서 지운다.
  // 옛 스크린샷 URL의 ?market=은 /map·/group 리다이렉트(App.tsx LegacyMarketRedirect)가 이미 경로로 옮겼다.
  // 여기서 지우는 market은 경로가 있는 주소에 붙어 온 값뿐이다 — 마켓은 경로가 정하므로 지우기만 한다.
  useEffect(() => {
    const marketParam = searchParams.get('market')
    const isValidMarket = marketParam === 'KOSPI' || marketParam === 'KOSDAQ' || marketParam === 'ALL_STOCK'
    // 백엔드가 스크린샷 URL에 싣는 avgMode=simple|weighted, sectorFilter=true|false 계약에 맞춘다
    // (marketry-backend의 instructions-telegram-average-mode.md 결정 6).
    const avgModeParam = searchParams.get('avgMode')
    const isValidAvgMode = avgModeParam === 'simple' || avgModeParam === 'weighted'
    if (isValidAvgMode) onChangeAvgChangeRateUseSimple(avgModeParam === 'simple')
    const sectorFilterParam = searchParams.get('sectorFilter')
    const isValidSectorFilter = sectorFilterParam === 'true' || sectorFilterParam === 'false'
    if (isValidSectorFilter) onChangeSectorFilterEnabled(sectorFilterParam === 'true')
    if (!isValidMarket && !isValidAvgMode && !isValidSectorFilter) return
    setSearchParams(
      prev => {
        const next = new URLSearchParams(prev)
        if (isValidMarket) next.delete('market')
        if (isValidAvgMode) next.delete('avgMode')
        if (isValidSectorFilter) next.delete('sectorFilter')
        return next
      },
      { replace: true },
    )
    // eslint-disable-next-line react-hooks/exhaustive-deps -- 파라미터가 있을 때만 반응하면 됨
  }, [searchParams])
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

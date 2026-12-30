import GraphScreen from '@/components/GraphScreen'
import { koreaMarketData } from '@/markets/koreaMarketData'
import type { MarketIndexBar, MarketScreenData } from '@/markets/marketContract'
import { useKoreaIndexBars } from '@/markets/useKoreaIndexBars'
import { marketMenu } from '@/utils/marketMenu'
import { useMemo } from 'react'
import { useNavigate, useSearchParams } from 'react-router-dom'
import { useSectorHeatmapPair } from '@/hooks/useSectorHeatmapPair'
import { useKoreaSettings } from '@/markets/useKoreaSettings'
import { useTransientSetting } from '@/hooks/useTransientSetting'
import { usePageSetting } from '@/hooks/usePageSetting'
import { profileSettingKey } from '@/utils/settingsSchema'
import { collectItems } from '@/utils/sectorAverage'
import { filterTreeByExclusions } from '@/hooks/useFilteredHeatmap'
import { formatStockCountLabel } from '@/utils/stockCountLabel'
import { marketRoute } from '@/utils/marketRoute'
import type { Market } from '@/types/api'
import { koreaPanel } from '@/markets/marketPanel'

type GraphViewMode = 'current' | 'delta'
const INDEX_NAMES: Record<Market, string> = { KOSPI: '코스피', KOSDAQ: '코스닥' }

// 한국 PC GRAPH의 데이터와 한국에만 있는 기능을 공통 화면에 넘긴다.
export default function KoreaGraph() {
  const navigate = useNavigate()
  const [beforeMinutes, setBeforeMinutes] = useTransientSetting('sectorChangeRate.beforeMinutes', 15)
  const [searchParams] = useSearchParams()
  // 하루 재생은 텔레그램 캡처 주소에서만 끈다(MOBILE은 KoreaMobile이 따로 그린다). K-STOCK은 재생 시각마다 코스피·코스닥 지수도 함께 받는다.
  const settings = useKoreaSettings({ allowChangeRateMode: true, allowReplay: searchParams.get('capture') !== 'mobile', replayIndexes: true })
  const { excludedIds: excludedSectorIds } = settings.sectorExclusion
  const { settingsModalProps, avgChangeRateUseSimple, onChangeAvgChangeRateUseSimple, market, source, nxtOnly, changeRateMode, data, rangeStartTime, isLoading: isBaseLoading, isError, isHeatmapSuccess, isMarketValueTierRangeReady, isRefetchingHeatmap, excludedMarketValueTiers, settingsProfile } = settings
  const [graphMode, setGraphMode] = usePageSetting<GraphViewMode>(profileSettingKey(settingsProfile, 'heatmap.graphMode'), 'current')
  // 막대 하나가 가리키는 업종 분류 깊이(1=대분류, 2=중분류, 3=소분류). 하위 단계가 없는 분류(거래소)는 대분류만 고를 수 있다.
  const [groupDepth, setGroupDepth] = usePageSetting<number>(profileSettingKey(settingsProfile, 'heatmap.graphDepth'), 1)
  const selectableDepth = settingsModalProps.taxonomy === 'KRX' || settingsModalProps.taxonomy === 'NXT' ? 1 : 3
  // 기간 등락률을 보는 중이면 "N분 전 대비"는 쓰지 않는다 — before를 받지 않고, 지금 값(data)이 곧 기간 등락률이다.
  const isRangeView = rangeStartTime !== undefined
  // 재생 중에는 "현재"만 보여 준다 — "N분 전 대비"는 시각마다 두 시점을 받아야 해서 재생과 맞지 않는다.
  const isReplaying = settings.replay?.isOpen ?? false
  const showDelta = !isRangeView && !isReplaying && graphMode === 'delta'
  // before는 now.snapshotTime에서 계산한 시각을 쌍으로 묶어 조회한다(marketry-backend 지시서 결정 4) — 재조회로 now가 새 tick으로
  // 바뀌는 순간에도 새 now와 옛 before를 섞어 그리지 않는다.
  const pairQuery = useSectorHeatmapPair(market, source, nxtOnly, beforeMinutes, data, changeRateMode, !isRangeView && !isReplaying)
  // 쌍 쿼리가 에러(재시도 1회 뒤)면 지금 등락률은 now 쿼리의 data로 그리고, "N분 전 대비"는 실패 안내를 보인다.
  const displayNow = isRangeView || isReplaying ? data : (pairQuery.data?.now ?? (pairQuery.isError ? data : undefined))
  const displayBefore = isRangeView || isReplaying ? null : (pairQuery.data?.before ?? null)
  const isDeltaError = showDelta && pairQuery.isError
  const isPairSettled = isRangeView || isReplaying || pairQuery.isSuccess || pairQuery.isError
  const periodIndex = useKoreaIndexBars(settings)
  // data-capture-ready(결정 4) — now가 성공했고 비어 있으면(그 시각 데이터가 아예 없음) 그대로
  // "데이터가 없습니다" 화면을 스크린샷으로 찍는다. 그 외에는 쌍 쿼리까지 끝나 있고(성공 또는 에러), placeholder가
  // 아니고, 시가총액 구간 설정이 준비된 뒤에야 스크린샷을 허용한다 — now 에러는 항상 false다.
  const isDataCaptureReady =
    isHeatmapSuccess &&
    (data?.snapshotTime == null ||
      (isPairSettled && !pairQuery.isPlaceholderData && isMarketValueTierRangeReady))
  // 설정창 위쪽 "nn/nn종목" — 분모는 지금 시장의 모든 종목, 분자는 지도 설정창과 같은 기준(제외한 업종은 하위 업종까지,
  // 제외한 시가총액 구간)으로 걸러 남은 종목이다.
  const stockCountLabel = useMemo(() => {
    const nodes = displayNow?.items ?? []
    // 분모에는 정지로 지도에서 뺀 종목도 더해 전체 종목 수와 맞춘다.
    const total = nodes.reduce((sum, node) => sum + collectItems(node).length, 0) + (displayNow?.suspendedStockCount ?? 0)
    const included = filterTreeByExclusions(nodes, excludedSectorIds, excludedMarketValueTiers).reduce(
      (sum, node) => sum + collectItems(node).length,
      0,
    )
    return formatStockCountLabel(included, total)
  }, [displayNow, excludedSectorIds, excludedMarketValueTiers])

  // 기간은 날짜별 지수로, 하루는 업종과 같은 시각의 지수로 만든다.
  const { indexBars, deltaIndexBars } = useMemo(() => {
    const markets: Market[] = market === 'ALL_STOCK' ? ['KOSPI', 'KOSDAQ'] : [market]
    const pairs = changeRateMode !== 'daily' ? [] : displayNow?.marketOverview
      ? [{ now: displayNow.marketOverview, before: displayBefore?.marketOverview ?? null }]
      : isReplaying
        ? settings.replayIndexOverviews.map(now => ({ now, before: null }))
        : (pairQuery.data?.marketIndexes ?? [])
    const barOf = (id: Market, value: number | undefined): MarketIndexBar => value === undefined
      ? { key: `market-index:${id}`, name: INDEX_NAMES[id], value: null, reason: '이 보기의 지수 값이 없습니다.' }
      : { key: `market-index:${id}`, name: INDEX_NAMES[id], value }
    const pairOf = (id: Market) => pairs.find(pair => pair.now.market === id)
    const current = isRangeView ? periodIndex.indexBars : markets.map(id => barOf(id, pairOf(id)?.now.changeRate)) as MarketScreenData['indexBars']
    const delta = markets.map(id => {
      const pair = pairOf(id)
      return barOf(id, pair?.before ? pair.now.changeRate - pair.before.changeRate : undefined)
    })
    return { indexBars: current, deltaIndexBars: delta }
  }, [market, changeRateMode, displayNow, displayBefore, pairQuery.data?.marketIndexes, isRangeView, periodIndex.indexBars, isReplaying, settings.replayIndexOverviews])
  // 자료가 있는데 쌍이 아직 안 왔으면 짝이 안 맞는 반쪽 화면을 그리지 않고 기다린다.
  const isLoading = isBaseLoading || (isRangeView && periodIndex.isLoading) || (!isError && data?.snapshotTime != null && !displayNow)
  const marketData = koreaMarketData({ ...settings, data: displayNow, rootNodes: displayNow?.items ?? [], isRefetchingHeatmap: isRefetchingHeatmap || pairQuery.isFetching, ...(isDeltaError && { isError: true, refetchHeatmap: async () => { await Promise.all([settings.refetchHeatmap(), pairQuery.refetch()]) } }) }, indexBars, isLoading)
  return (
    <GraphScreen
      market={marketData}
      graph={{
        depth: Math.min(groupDepth, selectableDepth), setDepth: setGroupDepth, selectableDepth,
        useSimpleAverage: avgChangeRateUseSimple, setUseSimpleAverage: onChangeAvgChangeRateUseSimple,
        beforeMinutes, setBeforeMinutes,
        showDelta, toggleDelta: () => setGraphMode(showDelta ? 'current' : 'delta'),
        beforeNodes: displayBefore?.items ?? [], deltaIndexBars, isDailyBasis: changeRateMode === 'daily',
      }}
      menu={marketMenu('/graph', market, true)}
      taxonomy={settingsModalProps.taxonomy}
      filters={{
        valueRange: { tiers: settingsModalProps.tiers, slot: settingsModalProps.tierRangeSlot, setSlot: settingsModalProps.onChangeTierRangeSlot, minIndex: settingsModalProps.tierRangeMinIndex, maxIndex: settingsModalProps.tierRangeMaxIndex, setRange: settingsModalProps.onChangeTierRange, excluded: excludedMarketValueTiers },
        sectorExclusion: settings.sectorExclusion,
      }}
      colors={settings.colors}
      mapPath={marketRoute('/map', market)}
      onSelectIndex={index => { if (index === 'KOSPI' || index === 'KOSDAQ') navigate(marketRoute('/map', index)) }}
      isCaptureReady={isDataCaptureReady}
      panel={koreaPanel({ selectTaxonomy: settingsModalProps.onSelectTaxonomy, snapshotTime: data?.taxonomyUpdatedAt })}
      stockCountLabel={stockCountLabel}
    />
  )
}

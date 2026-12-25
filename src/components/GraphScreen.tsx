import { useCallback, useMemo, useRef, useState, type MouseEvent } from 'react'
import { useNavigate } from 'react-router-dom'
import ChangeRateBar from '@/components/ChangeRateBar'
import DisclaimerFooter from '@/components/DisclaimerFooter'
import EmptyMessage, { MineSetupBadgeLink, EmptyLogoMessage, EMPTY_DATA_MESSAGE, EMPTY_FILTER_MESSAGE, EMPTY_MINE_MESSAGE } from '@/components/EmptyMessage'
import { MainLoadError, MainLoading } from '@/components/LoadState'
import MarketToolbar from '@/components/MarketToolbar'
import PcPageShell from '@/components/PcPageShell'
import GraphFlowButton from '@/components/GraphFlowButton'
import GraphDetail from '@/components/GraphDetail'
import GraphRows, { type GraphRow } from '@/components/GraphRows'
import GroupFlowPopup from '@/components/GroupFlowPopup'
import { INDEX_MARKET_BY_KEY, type RankColumnItem, type RankIndexMarket } from '@/utils/rankItems'
import ScrollArea from '@/components/ScrollArea'
import SettingsPanel, { SettingsPanelGroup } from '@/components/SettingsPanel'
import { SettingsAverageModeSection, SettingsBeforeMinutesSection, SettingsGraphDepthSection } from '@/components/settings/GraphSections'
import { SettingsColorSection, SettingsStrongIndustryColorSection } from '@/components/settings/CommonSections'
import { SettingsExcludeSection, SettingsMarketValueSection } from '@/components/settings/StockCompositionSections'
import type { SettingsPanelSectionId } from '@/components/settings/settingsSections'
import TaxonomyBadge from '@/components/TaxonomyBadge'
import Toolbar from '@/components/Toolbar'
import { useElementSize } from '@/hooks/useElementSize'
import { useLocalPersistedState } from '@/hooks/useLocalPersistedState'
import { useDayFlow } from '@/markets/useDayFlow'
import type { HeatmapItem, HeatmapSectorNode } from '@/types/api'
import { CHART_MARKET_OF, useOpenStockChart } from '@/utils/chartRoute'
import { groupFlow } from '@/utils/dayFlow'
import { createFlowSlotStore, type FlowSlotStore } from '@/utils/flowCompare'
import { graphFlowRange } from '@/utils/flowRange'
import { flowSlotAt, hideFlowCursor, placeFlowCursor } from '@/utils/flowCursor'
import { toPctSigned } from '@/utils/format'
import { resolveHeatmapExtremeColor, type ColorScaleConfig } from '@/utils/heatmapColorScale'
import { frameBadgeStyle } from '@/utils/frameBadge'
import { isMarketValueExcluded } from '@/utils/marketValueTier'
import type { MarketColors, MarketFilters, MarketGraph, MarketIndexBar, MarketPanel, MarketScreenData } from '@/markets/marketContract'
import { settingsPanelPropsOf } from '@/markets/marketPanel'
import { CAPTURE_ID } from '@/utils/captureIds'
import type { marketMenu } from '@/utils/marketMenu'
import { buildRankChart } from '@/utils/rankChart'
import { collectItems, computeSectorAverage } from '@/utils/sectorAverage'
import { collectAtDepth } from '@/utils/sectorDepth'
import type { TaxonomyKey } from '@/utils/taxonomyNames'

const SECTION_ORDER: SettingsPanelSectionId[] = ['graph', 'composition', 'special']
const noop = () => {}
const NO_PATH: number[] = []

// 제외한 하위 그룹과 시가총액 구간을 뺀, 화면에 보이는 종목.
function visibleItems(node: HeatmapSectorNode, excludedSectorIds: ReadonlySet<number>, excludedTiers: Set<string>): HeatmapItem[] {
  return [
    ...node.items.filter(item => !isMarketValueExcluded(item, excludedTiers)),
    ...node.children.filter(child => !excludedSectorIds.has(child.sectorId)).flatMap(child => visibleItems(child, excludedSectorIds, excludedTiers)),
  ]
}

type LeadPick = 'up' | 'down' | 'cap'
const LEAD_TITLES: Record<LeadPick, string> = { up: '그룹 내 상위종목', down: '그룹 내 하위종목', cap: '그룹 내 대표종목' }

// 본문이 이보다 좁으면 자세히 칸 대신 막대와 같은 그룹 내 상위종목 칸을 둔다.
const DETAIL_MIN_WIDTH = 1000

// 차트·지도에 다녀와도 보던 그룹이 그대로 열리게 이 창이 떠 있는 동안만 기억한다.
let lastPicks: Partial<Record<string, DetailPick>> = {}
interface DetailPick { key: string; path: number[] }

// 모든 시장의 PC GRAPH. 시장 이름을 보고 갈라지지 않고 넘겨받은 값만 그린다.
export default function GraphScreen({ market, graph, menu, taxonomy, filters, colors, mapPath, onSelectIndex, isCaptureReady, panel, stockCountLabel }: {
  market: MarketScreenData
  graph: MarketGraph
  menu: ReturnType<typeof marketMenu>
  taxonomy: TaxonomyKey
  filters: MarketFilters
  colors: MarketColors
  mapPath: string
  onSelectIndex: (index: RankIndexMarket) => void
  // 스크린샷을 찍어도 되는지(자료가 모두 준비됐는지).
  isCaptureReady: boolean
  // 설정창의 MODE 칸·저장 동작. 강조색·탭 배치는 이 화면이 직접 넣는다.
  panel: MarketPanel
  // 설정창 제목 옆 "보이는 종목/전체 종목".
  stockCountLabel: string
}) {
  const navigate = useNavigate()
  const openStockChart = useOpenStockChart()
  const { tree, indexBars, state, period, isMineEmpty, features } = market
  const { valueRange, sectorExclusion } = filters
  const { depth, selectableDepth, useSimpleAverage, showDelta, beforeNodes, deltaIndexBars, deltaLock, beforeMinutes, toggleDelta } = graph
  const { colorScale, strongIndustryColor, legendSwatches } = colors
  const isRange = period.rangeStart !== null
  const excludedSectorIds = sectorExclusion.excludedIds as Set<number>
  const excludedTiers = valueRange.excluded

  // 선은 전일 종가 대비 등락률이라, 화면 숫자의 기준이 같은 하루 보기에서만 쓴다. 종가만 저장하는 시장은 재생 시각이 없어 빠진다.
  const replay = period.replay
  const canShowFlow = !showDelta && !isRange && graph.isDailyBasis && replay !== null && !replay.isOpen
  const [prefersFlow, setPrefersFlow] = useLocalPersistedState('graph.flowView', false)
  const isFlowView = canShowFlow && prefersFlow
  const [leadPick, setLeadPick] = useLocalPersistedState<LeadPick>('graph.leadPick', 'up')
  const leadTitle = LEAD_TITLES[leadPick]
  const [openMenu, setMenu] = useState<{ rowKey: string; stockCode: string | null; point: { x: number; y: number } } | null>(null)
  const [detailPicks, setDetailPicks] = useState(() => lastPicks)
  const detailPick = detailPicks[market.id]
  const setDetailPick = useCallback((pick: DetailPick) => {
    lastPicks = { ...lastPicks, [market.id]: pick }
    setDetailPicks(lastPicks)
  }, [market.id])
  const [flowSlots] = useState(createFlowSlotStore)
  const areaRef = useRef<HTMLDivElement>(null)
  const { width: areaWidth } = useElementSize(areaRef)
  const [hoveredKey, setHoveredKey] = useState<string | null>(null)
  const closeMenu = useCallback(() => setMenu(null), [])
  const replayTimes = replay?.times
  const replaySlotCount = replay?.slotCount ?? 0
  const lastShownTime = replay?.lastShownTime
  const flowRange = useMemo(
    () => graphFlowRange(replayTimes && lastShownTime !== undefined ? { times: replayTimes, slotCount: replaySlotCount, lastShownTime } : null, period.snapshotTime, market.id),
    [replayTimes, replaySlotCount, lastShownTime, period.snapshotTime, market.id],
  )
  const dayFlow = useDayFlow(market.id, flowRange?.times ?? null, canShowFlow && (isFlowView || openMenu !== null))

  const valueOf = useCallback((node: HeatmapSectorNode) => {
    const average = computeSectorAverage(node, excludedTiers)
    return useSimpleAverage ? average.simpleAvg : average.weightedAvg
  }, [excludedTiers, useSimpleAverage])
  const { chart, nodeByKey } = useMemo(() => {
    const nodeByKey = new Map<string, HeatmapSectorNode>()
    // 가장 깊은 단계가 아니면, 하위 분류가 없는 업종도 그 자리에 남긴다.
    const keepShallower = depth < selectableDepth
    const beforeByPath = new Map(showDelta ? collectAtDepth(beforeNodes, depth, new Set<number>(), new Set<string>(), keepShallower).map(({ node, pathKey }) => [pathKey, node]) : [])
    const entries: RankColumnItem[] = []
    for (const { node, pathKey } of collectAtDepth(tree, depth, excludedSectorIds, excludedTiers, keepShallower)) {
      const now = valueOf(node)
      // 종목이 하나도 없는 업종은 평균이 null이라 뺀다.
      if (now === null) continue
      nodeByKey.set(`sector:${pathKey}`, node)
      if (!showDelta) {
        entries.push({ key: `sector:${pathKey}`, sectorName: node.sectorName, value: now })
        continue
      }
      const beforeNode = beforeByPath.get(pathKey)
      const before = beforeNode ? valueOf(beforeNode) : null
      if (before !== null) entries.push({ key: `sector:${pathKey}`, sectorName: node.sectorName, value: now - before })
    }
    const bars: readonly MarketIndexBar[] = showDelta ? deltaIndexBars : indexBars
    for (const bar of bars) if (bar.value !== null) entries.push({ key: bar.key, sectorName: bar.name, value: bar.value, isReference: true })
    return { chart: buildRankChart(entries), nodeByKey }
  }, [tree, beforeNodes, showDelta, depth, selectableDepth, valueOf, excludedSectorIds, excludedTiers, indexBars, deltaIndexBars])

  // 종목 하나의 값 — N분 전 대비를 보는 중이면 그 사이의 변화다. 비교할 값이 없으면 null이다.
  const beforeRates = useMemo(
    () => (showDelta ? new Map(beforeNodes.flatMap(collectItems).map(item => [item.stockCode, item.changeRate])) : null),
    [showDelta, beforeNodes],
  )
  const stockValueOf = useCallback((item: HeatmapItem): number | null => {
    if (beforeRates === null) return item.changeRate
    const before = beforeRates.get(item.stockCode)
    return before === undefined ? null : item.changeRate - before
  }, [beforeRates])
  const itemsByKey = useMemo(
    () => new Map(Array.from(nodeByKey, ([key, node]) => [key, visibleItems(node, excludedSectorIds, excludedTiers)])),
    [nodeByKey, excludedSectorIds, excludedTiers],
  )
  // 그룹마다 고른 기준의 첫 종목. 시총은 값이 없는 종목이라도 다음 종목으로 넘기지 않고 비워 둔다(대표종목이 바뀌면 안 된다).
  const leadByKey = useMemo(() => {
    const leads = new Map<string, { item: HeatmapItem; value: number }>()
    for (const [key, items] of itemsByKey) {
      let best: { item: HeatmapItem; value: number | null; score: number } | null = null
      for (const item of items) {
        const value = stockValueOf(item)
        const score = leadPick === 'cap' ? item.totalMarketValue : value === null ? null : leadPick === 'up' ? value : -value
        if (score !== null && (!best || score > best.score)) best = { item, value, score }
      }
      if (best && best.value !== null) leads.set(key, { item: best.item, value: best.value })
    }
    return leads
  }, [itemsByKey, stockValueOf, leadPick])
  const flow = dayFlow.data?.flow ?? null
  // 그룹 평균은 막대와 같은 규칙이라 제외한 하위 그룹의 종목도 넣고 시가총액 구간만 뺀다(computeSectorAverage).
  const seriesOf = useCallback(
    (node: HeatmapSectorNode) => (flow ? groupFlow(collectItems(node).filter(item => !isMarketValueExcluded(item, excludedTiers)), flow, useSimpleAverage) : []),
    [flow, excludedTiers, useSimpleAverage],
  )
  const flowByKey = useMemo(() => {
    // 지수는 애프터마켓이 없어 정규장에서 멈춘다(서버는 그 뒤에도 같은 값을 저장한다).
    const flows = new Map(Array.from(dayFlow.data?.indexFlows ?? [], ([key, series]) => [key, series.slice(0, replayTimes?.length)]))
    if (!flow) return flows
    for (const [key, node] of nodeByKey) flows.set(key, seriesOf(node))
    return flows
  }, [flow, dayFlow.data, nodeByKey, seriesOf, replayTimes])

  // 자세히 칸은 선 그래프에서만, 그룹 내 상위종목 칸 자리에 둔다(2026-12-25 사용자 결정). 고른 그룹이 줄에 없으면(단계·필터를 바꿈) 맨 위 그룹을 보인다.
  const shownGroupKeys = chart.rankedItems.filter(item => nodeByKey.has(item.key)).map(item => item.key)
  const hasDetail = isFlowView && flow !== null && areaWidth >= DETAIL_MIN_WIDTH && shownGroupKeys.length > 0
  const pickedKey = !hasDetail ? null : detailPick && shownGroupKeys.includes(detailPick.key) ? detailPick.key : shownGroupKeys[0]
  const pickedNode = pickedKey === null ? undefined : nodeByKey.get(pickedKey)
  const detailPath = detailPick && detailPick.key === pickedKey ? detailPick.path : NO_PATH
  const changeDetailPath = useCallback((path: number[]) => { if (pickedKey !== null) setDetailPick({ key: pickedKey, path }) }, [pickedKey, setDetailPick])
  const childrenOf = useCallback((node: HeatmapSectorNode) => node.children.filter(child => !excludedSectorIds.has(child.sectorId) && visibleItems(child, excludedSectorIds, excludedTiers).length > 0), [excludedSectorIds, excludedTiers])
  const hasSubgroups = Array.from(nodeByKey.values()).some(node => childrenOf(node).length > 0)
  const itemsOf = useCallback((node: HeatmapSectorNode) => visibleItems(node, excludedSectorIds, excludedTiers), [excludedSectorIds, excludedTiers])
  const stockSeriesOf = useCallback((item: HeatmapItem) => flow?.changeRates[item.stockCode], [flow])
  const openDetailStock = useCallback((item: HeatmapItem, names: string[]) => {
    // 줄 값은 분류 경로 전체이고 names의 첫 이름은 그 마지막 단계와 같다.
    const parents = (pickedKey ?? '').replace(/^sector:/, '').split('>').slice(0, -1)
    openStockChart(CHART_MARKET_OF[market.id], { code: item.stockCode, name: item.stockName }, { sectorPath: [...parents, ...names], marketLabel: market.label })
  }, [pickedKey, openStockChart, market.id, market.label])
  const indexBar = indexBars.find(bar => bar.value !== null && flowByKey.has(bar.key))
  const indexLine = useMemo(
    () => (indexBar && indexBar.value !== null ? { key: indexBar.key, name: indexBar.name, value: indexBar.value, series: flowByKey.get(indexBar.key) ?? [], color: strongIndustryColor } : null),
    [indexBar, flowByKey, strongIndustryColor],
  )

  const groupRows: GraphRow[] = chart.rankedItems.map(item => {
    const indexMarket = item.isReference ? INDEX_MARKET_BY_KEY[item.key] : undefined
    return {
      key: item.key,
      item,
      series: flowByKey.get(item.key),
      onSelect: item.isReference ? indexMarket && (() => onSelectIndex(indexMarket)) : () => navigate(`${mapPath}?sector=${encodeURIComponent(item.sectorName)}`),
      onPick: hasDetail && nodeByKey.has(item.key) ? () => setDetailPick({ key: item.key, path: [] }) : undefined,
      onOpenMenu: nodeByKey.has(item.key) ? point => setMenu({ rowKey: item.key, stockCode: null, point }) : undefined,
    }
  })
  const leadRows: GraphRow[] = groupRows.map(groupRow => {
    // 지수 줄은 왼쪽과 똑같이 넣어 빈칸 없이 종목과 지수를 견주게 한다(2026-12-24 사용자 결정).
    if (groupRow.item?.isReference) return groupRow
    const { key } = groupRow
    const lead = leadByKey.get(key)
    if (!lead) return { key, item: null }
    return {
      key,
      item: { key, sectorName: lead.item.stockName, value: lead.value },
      series: flow?.changeRates[lead.item.stockCode],
      // 그룹이 지도로 이어지듯 종목은 차트로 이어진다(2026-12-24 사용자 결정). 줄 값의 앞부분이 분류 경로다.
      onSelect: () => openStockChart(CHART_MARKET_OF[market.id], { code: lead.item.stockCode, name: lead.item.stockName }, { sectorPath: key.replace(/^sector:/, '').split('>'), marketLabel: market.label }),
      onOpenMenu: point => setMenu({ rowKey: key, stockCode: lead.item.stockCode, point }),
    }
  })
  const menuNode = openMenu && nodeByKey.get(openMenu.rowKey)
  const menuValue = openMenu && chart.rankedItems.find(item => item.key === openMenu.rowKey)?.value
  const slotCount = flowRange?.slotCount ?? 0
  const slotLabels = flowRange?.labels ?? []
  const unit = showDelta ? '%p' : '%'
  const rowProps = { pickedKey, badge: frameBadgeStyle(taxonomy, strongIndustryColor), pinnedKey: menuNode ? openMenu.rowKey : null, hoveredKey, onHover: setHoveredKey, view: isFlowView ? 'flow' as const : 'bar' as const, slotCount, colorScale, highlightColor: strongIndustryColor, applyAxisBreak: !isRange }

  const leadPickButtons = <LeadPickButtons pick={leadPick} onChange={setLeadPick} colorScale={colorScale} />
  const mineGuide = <EmptyLogoMessage message={EMPTY_MINE_MESSAGE}><MineSetupBadgeLink to={market.mineSetupPath} /></EmptyLogoMessage>

  return (
    <PcPageShell
      capture={{ id: CAPTURE_ID.SECTOR, isReady: isCaptureReady }}
      screenshot={{ captureReady: isCaptureReady, emptyPreview: isMineEmpty && state.status === 'ready' ? mineGuide : undefined }}
      panel={panelState => (
        <SettingsPanel {...settingsPanelPropsOf(panel)} stockCountLabel={stockCountLabel} taxonomy={taxonomy} strongIndustryColor={strongIndustryColor} pageLabel="Graph" sectionOrder={SECTION_ORDER} taxonomyAtBottom {...panelState}>
          <SettingsPanelGroup section="composition">
            <SettingsMarketValueSection isMine={false} tiers={valueRange.tiers} tierRangeMinIndex={valueRange.minIndex} tierRangeMaxIndex={valueRange.maxIndex} onChangeTierRange={valueRange.setRange} showDivider={false} currencyUnit={market.currencyUnit} />
            <SettingsExcludeSection sectorFilterEnabled={sectorExclusion.enabled} onToggleSectorFilter={sectorExclusion.toggle} excludedSectors={sectorExclusion.rows} onRemoveExcludedSector={sectorExclusion.remove} suspendedStockCount={sectorExclusion.suspendedStockCount ?? undefined} />
          </SettingsPanelGroup>
          <SettingsPanelGroup section="special">
            <SettingsColorSection {...colors.scaleSection} />
            <SettingsStrongIndustryColorSection {...colors.strongSection} />
          </SettingsPanelGroup>
          <SettingsPanelGroup section="graph">
            <SettingsGraphDepthSection depth={graph.depth} onChange={graph.setDepth} selectableDepth={selectableDepth} />
            <SettingsAverageModeSection avgChangeRateUseSimple={useSimpleAverage} onChange={graph.setUseSimpleAverage} enabled={!showDelta} onToggle={deltaLock ? noop : toggleDelta} toggleDisabled={deltaLock !== null || isRange} toggleDisabledHint={deltaLock?.average} />
            <SettingsBeforeMinutesSection beforeMinutes={beforeMinutes} onChange={deltaLock ? noop : graph.setBeforeMinutes} enabled={showDelta} onToggle={deltaLock ? noop : toggleDelta} disabled={isRange} lockedReason={deltaLock?.before} />
          </SettingsPanelGroup>
        </SettingsPanel>
      )}
    >
      <Toolbar><MarketToolbar page="GRAPH" market={market} menu={menu} leadingIcon={canShowFlow ? <GraphFlowButton isOn={isFlowView} onToggle={() => setPrefersFlow(!isFlowView)} /> : null} right={<TaxonomyBadge taxonomy={taxonomy} strongIndustryColor={strongIndustryColor} />} /></Toolbar>
      <div ref={areaRef} data-graph-area className="relative flex min-h-0 flex-1">
        {features.timeWindowNotice}
        <div className="flex min-h-0 w-full flex-1 flex-col pb-[19.5px]">
          {state.status === 'loading' ? (
            <MainLoading />
          ) : state.status === 'error' ? (
            <MainLoadError onRetry={state.retry} />
          ) : period.snapshotTime === null ? (
            <div className="relative flex-1"><EmptyMessage message={EMPTY_DATA_MESSAGE} topClass="top-0" /></div>
          ) : isMineEmpty ? mineGuide : chart.rankedItems.every(item => item.isReference) ? (
            // 설정으로 업종이 전부 가려졌다 — 지수 막대만 덩그러니 남지 않게 안내 문구를 보여 준다.
            <div className="relative flex-1"><EmptyMessage message={tree.length === 0 || (showDelta && beforeNodes.length === 0) ? EMPTY_DATA_MESSAGE : EMPTY_FILTER_MESSAGE} topClass="top-0" /></div>
          ) : isFlowView && dayFlow.isError && !flow ? (
            <MainLoadError onRetry={() => void dayFlow.refetch()} />
          ) : isFlowView && !flow ? (
            <MainLoading />
          ) : (
            <ScrollArea overlay scrollLabel="그래프 본문" className="-mb-[19.5px] min-h-0 flex-1" contentClassName="flex min-h-full flex-col pb-[19.5px]">
              <div className="flex min-w-0 flex-1" onMouseMove={isFlowView ? event => moveFlowCursors(event, slotCount, slotLabels, flowSlots) : undefined} onMouseLeave={event => hideFlowCursors(event, flowSlots)}>
                <GraphRows title={isFlowView ? '그룹 흐름' : showDelta ? `그룹 ${beforeMinutes}분 전 대비` : '그룹 등락률'} rows={groupRows} unit={unit} hasNext className={hasDetail ? 'min-w-[440px] shrink-0 basis-[36%]' : undefined} {...rowProps} />
                {!pickedNode && <GraphRows title={leadTitle} rows={leadRows} unit={unit} action={leadPickButtons} {...rowProps} />}
                {pickedNode && (
                  <GraphDetail
                    key={pickedKey}
                    root={pickedNode}
                    path={detailPath}
                    onChangePath={changeDetailPath}
                    rowCount={groupRows.length}
                    showSubgroups={hasSubgroups}
                    badge={rowProps.badge}
                    index={indexLine}
                    slotCount={slotCount}
                    slotLabels={slotLabels}
                    slots={flowSlots}
                    colorScale={colorScale}
                    order={leadPick}
                    action={leadPickButtons}
                    groupValueOf={valueOf}
                    groupSeriesOf={seriesOf}
                    childrenOf={childrenOf}
                    itemsOf={itemsOf}
                    stockValueOf={stockValueOf}
                    stockSeriesOf={stockSeriesOf}
                    onOpenStock={openDetailStock}
                  />
                )}
              </div>
            </ScrollArea>
          )}
        </div>
      </div>
      {openMenu && menuNode && menuValue != null && (
        <GroupFlowPopup
          target={{ rowKey: openMenu.rowKey, sectorId: menuNode.sectorId, name: menuNode.sectorName, level: openMenu.rowKey.split('>').length, value: menuValue, items: itemsByKey.get(openMenu.rowKey) ?? [], stockCode: openMenu.stockCode, point: openMenu.point }}
          series={flowByKey.get(openMenu.rowKey)}
          flow={flow}
          flowState={!canShowFlow ? 'none' : flow ? 'ready' : dayFlow.isError ? 'error' : 'loading'}
          onRetry={() => void dayFlow.refetch()}
          startLabel={slotLabels[0] ?? ''}
          endLabel={slotLabels.length >= slotCount ? slotLabels.at(-1) ?? '' : ''}
          slotCount={slotCount}
          valueText={value => `${toPctSigned(value, 1)}${showDelta ? 'p' : ''}`}
          valueOf={stockValueOf}
          colorScale={colorScale}
          onExclude={() => sectorExclusion.exclude(menuNode.sectorId, menuNode.sectorName)}
          onClose={closeMenu}
        />
      )}
      <DisclaimerFooter rightContent={<ChangeRateBar swatches={legendSwatches} />} />
    </PcPageShell>
  )
}

// 선 위에 마우스를 올리면 두 칸 모두 같은 시각에 세로 점선을 세운다. 두 칸은 같은 시장이라 시각이 같다. 자세히 칸의 큰 그래프도 같은 시각을 가리킨다.
function moveFlowCursors(event: MouseEvent<HTMLElement>, slotCount: number, slotLabels: readonly string[], slots: FlowSlotStore) {
  const lists = [...event.currentTarget.querySelectorAll<HTMLElement>('[data-flow-list]')].flatMap(list => {
    const line = list.querySelector<HTMLElement>('[data-flow-cursor]')
    const chart = list.querySelector('[data-flow-line] svg')?.getBoundingClientRect()
    const rows = list.querySelectorAll('[data-graph-row]')
    return line && chart && rows.length > 0 ? [{ line, chart, area: list.getBoundingClientRect(), top: rows[0].getBoundingClientRect().top, bottom: rows[rows.length - 1].getBoundingClientRect().bottom }] : []
  })
  const plot = event.currentTarget.querySelector('[data-flow-plot]')?.getBoundingClientRect()
  const plotSlot = plot && event.clientY >= plot.top && event.clientY <= plot.bottom ? flowSlotAt(event.clientX, plot, slotCount) : null
  const slot = plotSlot ?? lists.reduce<number | null>((found, { chart, top, bottom }) => found ?? (event.clientY >= top && event.clientY <= bottom ? flowSlotAt(event.clientX, chart, slotCount) : null), null)
  const label = slot === null ? undefined : slotLabels[slot]
  if (slot === null || label === undefined) {
    hideFlowCursors(event, slots)
    return
  }
  slots.set(slot)
  for (const list of lists) placeFlowCursor(list.line, { ...list, slot, slotCount, label, mouseY: event.clientX >= list.chart.left && event.clientX <= list.chart.right ? event.clientY : null })
}

function hideFlowCursors(event: MouseEvent<HTMLElement>, slots: FlowSlotStore) {
  slots.set(null)
  event.currentTarget.querySelectorAll<HTMLElement>('[data-flow-cursor]').forEach(hideFlowCursor)
}

// 오른쪽 칸 종목 고르기. 시가총액은 오르내림이 아니라서 고르면 빨강·파랑 대신 청록이다(2026-12-24 사용자 결정). ■는 보합 종목 표시라 ●를 쓴다.
function LeadPickButtons({ pick, onChange, colorScale }: { pick: LeadPick; onChange: (pick: LeadPick) => void; colorScale: ColorScaleConfig }) {
  const options = [
    ['up', '▲', '상승', resolveHeatmapExtremeColor(1, colorScale)],
    ['down', '▼', '하락', resolveHeatmapExtremeColor(-1, colorScale)],
    ['cap', '●', '시가총액', 'var(--brand)'],
  ] as const
  return (
    <div role="group" aria-label="종목 고르기" className="mr-3 flex gap-3 text-sm">
      {options.map(([id, mark, label, color]) => (
        <button key={id} type="button" aria-pressed={pick === id} onClick={() => onChange(id)} className="flex cursor-pointer items-center gap-1 border-0 bg-transparent p-0 text-ui-muted hover:text-ui-white focus-visible:outline focus-visible:outline-ui-white" style={pick === id ? { color, fontWeight: 700 } : undefined}>
          <span aria-hidden="true" className="text-[11px]">{mark}</span><span className="@max-[310px]:sr-only">{label}</span>
        </button>
      ))}
    </div>
  )
}

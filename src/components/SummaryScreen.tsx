import { useMemo, useRef } from 'react'
import { useNavigate } from 'react-router-dom'
import ChangeRateBar from '@/components/ChangeRateBar'
import DisclaimerFooter from '@/components/DisclaimerFooter'
import EmptyMessage, { MineSetupBadgeLink, EmptyLogoMessage, EMPTY_DATA_MESSAGE, EMPTY_FILTER_MESSAGE, EMPTY_MINE_MESSAGE } from '@/components/EmptyMessage'
import { MainLoadError, MainLoading } from '@/components/LoadState'
import OverviewMap, { type OverviewMapItem } from '@/components/OverviewMap'
import PcPageShell from '@/components/PcPageShell'
import RankBars from '@/components/RankBars'
import SettingsPanel, { SettingsPanelGroup } from '@/components/SettingsPanel'
import { SettingsColorSection, SettingsStrongIndustryColorSection } from '@/components/settings/CommonSections'
import { SettingsExcludeSection, SettingsMarketValueSection } from '@/components/settings/StockCompositionSections'
import type { SettingsPanelSectionId } from '@/components/settings/settingsSections'
import { HiddenSummaryCaptureFrames, SortableSummaryScreenFrames } from '@/components/SummaryFrame'
import MarketToolbar from '@/components/MarketToolbar'
import TaxonomyBadge from '@/components/TaxonomyBadge'
import Toolbar from '@/components/Toolbar'
import { usePcPageShell } from '@/hooks/usePcPageShell'
import { useSummaryFrameOrder } from '@/hooks/useSummaryFrameOrder'
import type { MarketColors, MarketFilters, MarketPanel, MarketScreenData } from '@/markets/marketContract'
import { settingsPanelPropsOf } from '@/markets/marketPanel'
import { frameBadgeStyle } from '@/utils/frameBadge'
import type { marketMenu } from '@/utils/marketMenu'
import { buildRankChart } from '@/utils/rankChart'
import { SUMMARY_CAPTURE_FRAME_WIDTH } from '@/utils/screenshotToPreview'
import { collectAtDepth } from '@/utils/sectorDepth'
import { summarizeSector } from '@/utils/sectorAverage'
import { GROUP_CHANGE_FRAME, MARKET_MAP_FRAME, frameCaptureOptionsFor } from '@/utils/summaryFrames'
import type { TaxonomyKey } from '@/utils/taxonomyNames'

const SECTION_ORDER: SettingsPanelSectionId[] = ['composition', 'special']

// 모든 시장의 PC SUMMARY. 시장 이름을 보고 갈라지지 않고 넘겨받은 값만 그린다.
export default function SummaryScreen({ market, menu, taxonomy, filters, colors, mapPath, onSelectIndex, panel, stockCountLabel }: {
  market: MarketScreenData
  menu: ReturnType<typeof marketMenu>
  taxonomy: TaxonomyKey
  filters: MarketFilters
  colors: MarketColors
  mapPath: string
  // 지수 막대를 누르면 여는 화면이 있는 시장만 준다.
  onSelectIndex: ((market: 'KOSPI' | 'KOSDAQ') => void) | null
  // 설정창의 MODE 칸·저장 동작. 강조색·종목 수·탭 배치는 이 화면이 직접 넣는다.
  panel: MarketPanel
  // 설정창 제목 옆 "보이는 종목/전체 종목".
  stockCountLabel: string
}) {
  const navigate = useNavigate()
  const { tree, indexBars, state, period, isMineEmpty, features } = market
  const { colorScale, strongIndustryColor, legendSwatches } = colors
  const { valueRange, sectorExclusion } = filters
  const excludedSectorIds = sectorExclusion.excludedIds
  const excludedMarketValueTiers = valueRange.excluded
  const fixedCaptureRef = useRef<HTMLDivElement>(null)
  const shell = usePcPageShell()
  const { frameSensors, safeSummaryFrameOrder, handleFrameDragEnd, orderFrames } = useSummaryFrameOrder()
  const badgeStyleProps = frameBadgeStyle(taxonomy, strongIndustryColor)
  const isExchange = features.exchangeTaxonomy && (taxonomy === 'KRX' || taxonomy === 'NXT')

  // SUMMARY는 업종 분류 단계를 대분류로 잠가 둔다 — 단계를 내리면 상위 업종에 직접 붙은 종목이 막대에서 빠져 종목 수·평균이 달라지기 때문이다(docs/history.md).
  const overview = useMemo(() => {
    const items: OverviewMapItem[] = []
    for (const { node, pathKey } of collectAtDepth(tree, 1, excludedSectorIds as Set<number>, excludedMarketValueTiers)) {
      const summary = summarizeSector(node, excludedMarketValueTiers)
      if (!summary) continue
      items.push({ key: pathKey, name: node.sectorName, marketValue: summary.marketValue, currentMarketValue: summary.currentMarketValue, changeRate: summary.weightedAvg, simpleAvg: summary.simpleAvg, advancers: summary.advancers, decliners: summary.decliners, unchanged: summary.unchanged })
    }
    const entries = items.map(item => ({ key: item.key, sectorName: item.name, value: item.changeRate, isReference: false }))
    // 지수 등락률을 강조 색 참조 막대로 값 순서 자리에 끼운다.
    for (const bar of indexBars) if (bar.value !== null) entries.push({ key: bar.key, sectorName: bar.name, value: bar.value, isReference: true })
    return { items, chart: buildRankChart(entries) }
  }, [tree, excludedSectorIds, excludedMarketValueTiers, indexBars])
  const handleSelectSector = (sectorName: string) => navigate(`${mapPath}?sector=${encodeURIComponent(sectorName)}`)

  const frames = orderFrames([
    { ...MARKET_MAP_FRAME, children: <OverviewMap items={overview.items} colorScale={colorScale} onSelect={handleSelectSector} large decimalPlaces={1} /> },
    { ...GROUP_CHANGE_FRAME, children: <RankBars chart={overview.chart} highlightColor={isExchange ? 'var(--exchange-accent)' : strongIndustryColor} referenceValueColor={isExchange ? 'var(--exchange-accent)' : taxonomy === 'MINE' ? strongIndustryColor : undefined} colorScale={colorScale} onSelectSector={handleSelectSector} onSelectIndex={onSelectIndex ?? undefined} applyAxisBreak={period.rangeStart === null} decimalPlaces={1} /> },
  ])
  const mineGuide = <EmptyLogoMessage message={EMPTY_MINE_MESSAGE}><MineSetupBadgeLink to={market.mineSetupPath} /></EmptyLogoMessage>
  const captureFrames = frames.map(frame => ({ ...frame, children: isMineEmpty ? mineGuide : frame.children }))
  const toolbar = <MarketToolbar page="SUMMARY" market={market} menu={menu} right={<TaxonomyBadge taxonomy={taxonomy} strongIndustryColor={strongIndustryColor} />} />

  return (
    <PcPageShell
      shell={shell}
      screenshot={{
        captureReady: state.status !== 'loading',
        emptyPreview: isMineEmpty && state.status === 'ready' ? mineGuide : undefined,
        fixedSummaryCaptureRef: fixedCaptureRef,
        frameCaptureOptions: frameCaptureOptionsFor(safeSummaryFrameOrder),
      }}
      after={shell.share.isOpen && (
        <HiddenSummaryCaptureFrames captureRef={fixedCaptureRef} frameCount={frames.length} frames={captureFrames} toolbar={<Toolbar className="summary-capture-toolbar">{toolbar}</Toolbar>} frameWidth={SUMMARY_CAPTURE_FRAME_WIDTH} {...badgeStyleProps} />
      )}
      panel={panelState => (
        <SettingsPanel {...settingsPanelPropsOf(panel)} stockCountLabel={stockCountLabel} sectionOrder={SECTION_ORDER} taxonomy={taxonomy} strongIndustryColor={strongIndustryColor} pageLabel="Home" taxonomyAtBottom {...panelState}>
          <SettingsPanelGroup section="composition">
            <SettingsMarketValueSection isMine={false} tiers={valueRange.tiers} tierRangeMinIndex={valueRange.minIndex} tierRangeMaxIndex={valueRange.maxIndex} onChangeTierRange={valueRange.setRange} countLabel={valueRange.countLabel} showDivider={false} currencyUnit={market.currencyUnit} />
            <SettingsExcludeSection sectorFilterEnabled={sectorExclusion.enabled} onToggleSectorFilter={sectorExclusion.toggle} excludedSectors={sectorExclusion.rows} onRemoveExcludedSector={sectorExclusion.remove} suspendedStockCount={sectorExclusion.suspendedStockCount ?? undefined} />
          </SettingsPanelGroup>
          <SettingsPanelGroup section="special">
            <SettingsColorSection {...colors.scaleSection} />
            <SettingsStrongIndustryColorSection {...colors.strongSection} />
          </SettingsPanelGroup>
        </SettingsPanel>
      )}
    >
      <Toolbar>{toolbar}</Toolbar>
      {/* 로딩·오류 원은 모든 페이지 공통 자리(MainAreaLoading)에 하나만 두고 틀은 모두 감춘다. */}
      <div className="relative flex min-h-0 flex-1">
        {features.timeWindowNotice}
        {state.status === 'loading' ? (
          <MainLoading />
        ) : state.status === 'error' ? (
          <MainLoadError onRetry={state.retry} />
        ) : isMineEmpty ? mineGuide : overview.items.length === 0 ? (
          <div className="relative flex-1"><EmptyMessage message={tree.length === 0 ? EMPTY_DATA_MESSAGE : EMPTY_FILTER_MESSAGE} topClass="top-0" /></div>
        ) : (
          <div className="flex min-h-0 min-w-0 flex-1">
            {/* 캡처 복제본에서는 가로 스크롤 래퍼가 스크롤바 자리만큼 아래·오른쪽을 잘라 내서, 캡처 중에는 스크롤을 풀어 둔다. */}
            <div className={`flex min-h-0 min-w-0 flex-1 bg-ui-background ${shell.share.isOpen ? 'overflow-visible' : 'overflow-x-auto'}`}>
              <SortableSummaryScreenFrames frames={frames} order={safeSummaryFrameOrder} sensors={frameSensors} onDragEnd={handleFrameDragEnd} {...badgeStyleProps} />
            </div>
          </div>
        )}
      </div>
      <DisclaimerFooter rightContent={<ChangeRateBar swatches={legendSwatches} />} />
    </PcPageShell>
  )
}

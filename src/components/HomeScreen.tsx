import { useId } from 'react'
import DisclaimerFooter from '@/components/DisclaimerFooter'
import EmptyMessage, { EMPTY_DATA_MESSAGE } from '@/components/EmptyMessage'
import { MainLoadError, MainLoading } from '@/components/LoadState'
import MarketFlagIcon from '@/components/MarketFlagIcon'
import PcPageShell from '@/components/PcPageShell'
import ScrollArea from '@/components/ScrollArea'
import SettingsPanel, { SettingsPanelGroup } from '@/components/SettingsPanel'
import type { SettingsPanelSectionId } from '@/components/settings/settingsSections'
import Toolbar from '@/components/Toolbar'
import ToolbarModeText from '@/components/ToolbarModeText'
import type { MarketColors, MarketDataState } from '@/markets/marketContract'
import { resolveHeatmapExtremeColor } from '@/utils/heatmapColorScale'
import {
  CHART_INDICATORS, SIDE_INDICATORS, changeFrom, formatPrice, nightChart, nightPosition,
  type IndicatorChange, type IndicatorLabel, type NightTimes, type OvernightIndicator,
} from '@/utils/overnightIndicators'

// 바꿀 수 있는 설정이 없어 읽기 전용 양식으로 두고, 무엇을 보는 화면인지만 적는다(2026-12-26 사용자 결정).
const SECTION_ORDER: SettingsPanelSectionId[] = ['sheet']
const noop = () => {}

// 큰 칸은 늘 세 줄(9개)이다. STATS처럼 한 줄은 280px 이상이고, 보이는 높이에 줄이 딱 맞게 늘리며, 넘치는 줄은 스크롤로 본다(2026-12-26 사용자 결정).
// 세 줄이 들어가는 높이는 852px(280×3+틈 12), 두 줄은 566px(280×2+틈 6)이다. 100cqh는 숫자 띠를 뺀, 차트가 보이는 높이다.
const CHART_ROWS = 'grid-rows-[repeat(3,280px)] [@container_home_(min-height:566px)]:grid-rows-[repeat(3,calc((100cqh-6px)/2))] [@container_home_(min-height:852px)]:grid-rows-[repeat(3,calc((100cqh-12px)/3))]'

interface DirectionColors {
  up: string
  down: string
}

const colorOf = (change: IndicatorChange, colors: DirectionColors) =>
  change.direction === 0 ? 'var(--ui-white)' : change.direction > 0 ? colors.up : colors.down

// PC HOME — 한국 장이 닫힌 뒤(20시~08시) 해외 지표가 얼마나 움직였는지 한눈에 보는 화면(2026-12-26 사용자 결정).
export default function HomeScreen({ state, night, indicators, colors }: {
  state: MarketDataState
  night: NightTimes | null
  indicators: readonly OvernightIndicator[]
  colors: MarketColors
}) {
  const direction: DirectionColors = { up: resolveHeatmapExtremeColor(1, colors.colorScale), down: resolveHeatmapExtremeColor(-1, colors.colorScale) }
  const indicatorOf = (label: IndicatorLabel) => indicators.find(indicator => indicator.code === label.code)
  return (
    <PcPageShell
      screenshot={{ captureReady: state.status === 'ready' }}
      panel={panelState => (
        <SettingsPanel pageLabel="Home" sheetTabLabel="홈" sheetTabIcon="home" showPreferenceActions={false} sectionOrder={SECTION_ORDER} taxonomy="MARKETRY" onlyTaxonomy="MARKETRY" hidesModeHint onSelectTaxonomy={noop} strongIndustryColor={colors.strongIndustryColor} taxonomyAtBottom {...panelState}>
          <SettingsPanelGroup section="sheet">
            <div className="settings-empty-message"><span className="text-center">읽기 전용<br /><span className="text-ui-muted">한국 시장이 끝난 뒤 해외 시장의 움직임<br />(20시~다음 날 08시)</span></span></div>
          </SettingsPanelGroup>
        </SettingsPanel>
      )}
    >
      <Toolbar><ToolbarModeText page="HOME" label="HOME" /></Toolbar>
      <div className="relative flex min-h-0 flex-1 flex-col">
        {state.status === 'loading' ? (
          <MainLoading />
        ) : state.status === 'error' ? (
          <MainLoadError onRetry={state.retry} />
        ) : night === null || indicators.length === 0 ? (
          <EmptyMessage message={EMPTY_DATA_MESSAGE} topClass="top-0" />
        ) : (
          <>
            <ScrollArea overlay scrollLabel="간밤 지표 차트" className="min-h-0 flex-1 [container:home/size]">
              <div data-home-indicators className={`grid grid-cols-3 gap-1.5 px-1 text-ui-white tabular-nums ${CHART_ROWS}`}>
                {CHART_INDICATORS.map(label => <IndicatorCard key={label.code} label={label} indicator={indicatorOf(label)} night={night} colors={direction} />)}
              </div>
            </ScrollArea>
            {/* 숫자 띠는 차트를 스크롤해도 맨 아래에 남는다. 칸이 145px보다 좁아지면 두 줄로 나눈다. */}
            <section aria-label="그 밖의 지표" className="mx-1 mt-1.5 shrink-0 overflow-hidden bg-ui-surface text-ui-white tabular-nums">
              <div className="-ml-px grid grid-cols-[repeat(auto-fit,minmax(145px,1fr))]">
                {SIDE_INDICATORS.map(label => <SideIndicator key={label.code} label={label} indicator={indicatorOf(label)} colors={direction} />)}
              </div>
            </section>
          </>
        )}
      </div>
      <DisclaimerFooter />
    </PcPageShell>
  )
}

function IndicatorCard({ label, indicator, night, colors }: { label: IndicatorLabel; indicator: OvernightIndicator | undefined; night: NightTimes; colors: DirectionColors }) {
  const change = indicator ? changeFrom(indicator.price, indicator.previousClose, label.decimals) : null
  const nightChange = indicator ? changeFrom(indicator.endPrice, indicator.basePrice, label.decimals) : null
  const open = nightPosition(night.regularOpen, night)
  const close = nightPosition(night.regularClose, night)
  return (
    <section data-home-indicator={label.code} aria-label={label.name} className="@container flex min-h-0 min-w-0 flex-col bg-ui-surface px-3.5 py-3">
      <h2 className="flex min-w-0 shrink-0 items-center gap-2 text-[16px] font-bold whitespace-nowrap @max-[230px]:gap-1.5 @max-[230px]:text-[14px]">
        {label.flag && <MarketFlagIcon flag={label.flag} className="!h-4" />}
        <span className="min-w-0 truncate">{label.name}</span>
      </h2>
      {/* 정규장 마감 값이라 정규장 세로선 두 개의 가운데에 둔다(2026-12-26 사용자 결정). 선은 아래 그래프의 세로선과 이어진다. */}
      <div className="mt-2 flex h-[60px] shrink-0 flex-col items-center border-x border-ui-white/20 font-bold whitespace-nowrap" style={{ marginLeft: `${open}%`, width: `${close - open}%` }}>
        <strong className="text-[26px] leading-8 @max-[330px]:text-[23px] @max-[230px]:text-[17px] @max-[230px]:leading-[22px]">{indicator ? formatPrice(indicator.price, label.decimals) : '-'}</strong>
        {change && (
          <span className="text-[15px] @max-[330px]:text-[14px] @max-[230px]:text-[12px]" style={{ color: colorOf(change, colors) }}>
            <span className="@max-[230px]:hidden">{change.amount} ({change.rate})</span>
            <span className="hidden @max-[230px]:inline">{change.rate}</span>
          </span>
        )}
      </div>
      <NightLine indicator={indicator} night={night} open={open} close={close} colors={colors} />
      <div className="mt-1 flex shrink-0 justify-between text-[12px] text-ui-muted"><span>20시</span><span>08시</span></div>
      <NightArrow change={nightChange} />
    </section>
  )
}

function NightLine({ indicator, night, open, close, colors }: { indicator: OvernightIndicator | undefined; night: NightTimes; open: number; close: number; colors: DirectionColors }) {
  const id = useId()
  const chart = indicator ? nightChart(indicator, night) : null
  // 정규장이 아닌 시간은 흐리게 그린다. 선 끝이 잘리지 않게 양옆을 조금 넘겨 자른다.
  const spans = [
    { key: 'before', x: -5, width: open + 5, opacity: 0.5 },
    { key: 'regular', x: open, width: close - open, opacity: 1 },
    { key: 'after', x: close, width: 105 - close, opacity: 0.5 },
  ]
  const sides = chart
    ? [{ key: 'up', color: colors.up, y: -10, height: chart.baseY + 10 }, { key: 'down', color: colors.down, y: chart.baseY, height: 110 - chart.baseY }]
    : []
  return (
    <div aria-hidden="true" className="relative min-h-10 flex-1">
      <svg viewBox="0 0 100 100" preserveAspectRatio="none" className="absolute inset-0 h-full w-full overflow-visible">
        {chart && spans.flatMap(span => sides.map(side => {
          const clip = `${id}-${span.key}-${side.key}`
          return (
            <g key={clip}>
              <clipPath id={clip}><rect x={span.x} y={side.y} width={span.width} height={side.height} /></clipPath>
              <g clipPath={`url(#${clip})`} opacity={span.opacity}>
                <path d={chart.area} fill={side.color} fillOpacity={0.28} />
                <path d={chart.line} fill="none" stroke={side.color} strokeWidth={1.5} strokeLinejoin="round" vectorEffect="non-scaling-stroke" />
              </g>
            </g>
          )
        }))}
        {/* 가로 점선은 20시 값이다. 20시 값을 받지 못한 밤에는 없다. */}
        {chart && indicator?.basePrice != null && <path d={`M0 ${chart.baseY}H100`} stroke="var(--brand)" strokeDasharray="2 3" vectorEffect="non-scaling-stroke" />}
        <path d={`M${open} 0V100M${close} 0V100`} stroke="var(--ui-white)" strokeOpacity={0.2} vectorEffect="non-scaling-stroke" />
      </svg>
    </div>
  )
}

// 20시에서 08시까지 이어진 화살표와 그 사이의 등락률. 20시 값을 받지 못한 밤에는 화살표만 둔다.
function NightArrow({ change }: { change: IndicatorChange | null }) {
  return (
    <div className="mt-1 flex h-5 shrink-0 items-center">
      <span aria-hidden="true" className="h-0.5 min-w-2 flex-1 bg-brand-surface" />
      {change && <span data-home-night-change className="bg-brand-surface px-[7px] text-[14px] leading-5 font-bold text-ui-on-dark @max-[230px]:px-[5px] @max-[230px]:text-[12px] @max-[230px]:leading-[18px]">{change.rate}</span>}
      <span aria-hidden="true" className="relative h-0.5 min-w-2 flex-1 bg-brand-surface after:absolute after:top-1/2 after:right-0 after:h-[7px] after:w-[7px] after:-translate-y-1/2 after:rotate-45 after:border-t-2 after:border-r-2 after:border-brand-surface after:content-['']" />
    </div>
  )
}

function SideIndicator({ label, indicator, colors }: { label: IndicatorLabel; indicator: OvernightIndicator | undefined; colors: DirectionColors }) {
  const change = indicator ? changeFrom(indicator.price, indicator.previousClose, label.decimals) : null
  const nightChange = indicator ? changeFrom(indicator.endPrice, indicator.basePrice, label.decimals) : null
  return (
    <div data-home-indicator={label.code} className="@container my-2.5 min-w-0 border-l border-ui-white/10 px-2.5 whitespace-nowrap">
      <div className="flex h-5 items-center justify-between gap-1.5 text-[14px] text-ui-text @max-[180px]:gap-[3px] @max-[180px]:text-[12px] @max-[180px]:tracking-[-0.05em]">
        <span className="min-w-0 truncate">{label.name}</span>
        {nightChange && <span data-home-night-change className="shrink-0 bg-brand-surface px-[5px] py-px text-[12px] font-bold tracking-normal text-ui-on-dark @max-[180px]:px-[3px] @max-[180px]:text-[11px]">{nightChange.rate}</span>}
      </div>
      <div className="mt-0.5 flex h-7 items-center justify-between gap-1.5 font-bold @max-[180px]:gap-1">
        <strong className="text-[19px] @max-[180px]:text-[16px]">{indicator ? formatPrice(indicator.price, label.decimals) : '-'}</strong>
        {change && <span className="text-[14px] @max-[180px]:text-[12px]" style={{ color: colorOf(change, colors) }}>{change.rate}</span>}
      </div>
    </div>
  )
}

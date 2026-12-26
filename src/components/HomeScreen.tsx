import { useId, useState } from 'react'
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
  INDICATOR_GROUPS, changeFrom, chartLabelOf, formatPrice, nextSelection, nightChart, nightPosition,
  type IndicatorChange, type IndicatorGroup, type IndicatorLabel, type NightTimes, type OvernightIndicator,
} from '@/utils/overnightIndicators'

// 바꿀 수 있는 설정이 없어 읽기 전용 양식으로 두고, 무엇을 보는 화면인지만 적는다(2026-12-26 사용자 결정).
const SECTION_ORDER: SettingsPanelSectionId[] = ['sheet']
const noop = () => {}

// 묶음 네 개를 두 줄로 놓고 보이는 높이에 맞춘다. 한 줄이 270px보다 낮아지면 스크롤로 본다. 폭이 600px보다 좁으면 한 줄에 하나씩 300px로 쌓는다.
const GROUP_GRID = 'grid-cols-2 grid-rows-[repeat(2,max(270px,calc((100cqh-6px)/2)))] @max-[600px]/home:grid-cols-1 @max-[600px]/home:grid-rows-[repeat(4,300px)]'

interface DirectionColors {
  up: string
  down: string
}

// 20시 이후 등락률(청록 배지)이 먼저 보이게 전일 대비는 옅게 둔다(2026-12-26 사용자 결정).
const DAY_CHANGE_FADE = 'opacity-60'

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
          <ScrollArea overlay scrollLabel="간밤 지표" className="min-h-0 flex-1 [container:home/size]">
            <div data-home-indicators className={`grid gap-1.5 text-ui-white tabular-nums ${GROUP_GRID}`}>
              {INDICATOR_GROUPS.map(group => <IndicatorGroupPanel key={group.title} group={group} indicators={indicators} night={night} colors={direction} />)}
            </div>
          </ScrollArea>
        )}
      </div>
      <DisclaimerFooter />
    </PcPageShell>
  )
}

// 묶음 하나 — 왼쪽은 차트, 오른쪽은 묶음 이름과 지표 목록. 목록을 누르면 차트가 그 지표로 바뀐다(2026-12-26 사용자 결정).
function IndicatorGroupPanel({ group, indicators, night, colors }: { group: IndicatorGroup; indicators: readonly OvernightIndicator[]; night: NightTimes; colors: DirectionColors }) {
  const [selected, setSelected] = useState<string | null>(null)
  const titleId = useId()
  const indicatorOf = (label: IndicatorLabel) => indicators.find(indicator => indicator.code === label.code)
  const chartLabel = chartLabelOf(group, selected)
  return (
    <section data-home-group={group.title} aria-labelledby={titleId} className="@container/group min-h-0 min-w-0 bg-ui-surface p-3">
      <div className="flex h-full gap-3 @max-[480px]/group:gap-2">
        <IndicatorChart label={chartLabel} indicator={indicatorOf(chartLabel)} night={night} colors={colors} />
        <div className="flex w-[clamp(140px,34%,230px)] shrink-0 flex-col border-l border-ui-white/12">
          <h2 id={titleId} className="shrink-0 border-b border-ui-white/12 pb-2 pl-2.5 text-[16px] leading-5 font-bold @max-[480px]/group:pl-2 @max-[480px]/group:text-[15px]">{group.title}</h2>
          {group.items.map(label => (
            <IndicatorButton key={label.code} label={label} indicator={indicatorOf(label)} pressed={label.code === chartLabel.code} colors={colors} onPress={() => setSelected(nextSelection(group, selected, label.code))} />
          ))}
        </div>
      </div>
    </section>
  )
}

function IndicatorChart({ label, indicator, night, colors }: { label: IndicatorLabel; indicator: OvernightIndicator | undefined; night: NightTimes; colors: DirectionColors }) {
  const change = indicator ? changeFrom(indicator.price, indicator.previousClose, label.decimals) : null
  const nightChange = indicator ? changeFrom(indicator.endPrice, indicator.basePrice, label.decimals) : null
  const open = nightPosition(night.regularOpen, night)
  const close = nightPosition(night.regularClose, night)
  return (
    <div data-home-chart={label.code} className="@container/chart flex min-h-0 min-w-0 flex-1 flex-col">
      <h3 className="flex min-w-0 shrink-0 items-center gap-2 text-[14px] font-medium whitespace-nowrap">
        {label.flag && <MarketFlagIcon flag={label.flag} className="!h-4" />}
        <span className="min-w-0 truncate">{label.name}</span>
      </h3>
      {/* 정규장 마감 값이라 정규장 세로선 두 개의 가운데에 둔다(2026-12-26 사용자 결정). 선은 아래 그래프의 세로선과 이어진다. */}
      <div className="mt-1 flex h-[53px] shrink-0 flex-col items-center border-x border-ui-white/20 font-bold whitespace-nowrap" style={{ marginLeft: `${open}%`, width: `${close - open}%` }}>
        <strong className="text-[22px] leading-[26px] @max-[250px]/chart:text-[17px] @max-[250px]/chart:leading-[22px]">{indicator ? formatPrice(indicator.price, label.decimals) : '-'}</strong>
        {change && (
          <span className={`text-[14px] leading-[21px] @max-[250px]/chart:text-[12px] ${DAY_CHANGE_FADE}`} style={{ color: colorOf(change, colors) }}>
            <span className="@max-[250px]/chart:hidden">{change.amount} ({change.rate})</span>
            <span className="hidden @max-[250px]/chart:inline">{change.rate}</span>
          </span>
        )}
      </div>
      <NightLine indicator={indicator} night={night} open={open} close={close} colors={colors} />
      <div className="mt-1 flex shrink-0 justify-between text-[12px] text-ui-muted"><span>20시</span><span>08시</span></div>
      <NightArrow change={nightChange} />
    </div>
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
      {change && <span data-home-night-change className="bg-brand-surface px-[7px] text-[14px] leading-5 font-bold text-ui-on-dark @max-[250px]/chart:px-[5px] @max-[250px]/chart:text-[12px] @max-[250px]/chart:leading-[18px]">{change.rate}</span>}
      <span aria-hidden="true" className="relative h-0.5 min-w-2 flex-1 bg-brand-surface after:absolute after:top-1/2 after:right-0 after:h-[7px] after:w-[7px] after:-translate-y-1/2 after:rotate-45 after:border-t-2 after:border-r-2 after:border-brand-surface after:content-['']" />
    </div>
  )
}

function IndicatorButton({ label, indicator, pressed, colors, onPress }: { label: IndicatorLabel; indicator: OvernightIndicator | undefined; pressed: boolean; colors: DirectionColors; onPress: () => void }) {
  const change = indicator ? changeFrom(indicator.price, indicator.previousClose, label.decimals) : null
  const nightChange = indicator ? changeFrom(indicator.endPrice, indicator.basePrice, label.decimals) : null
  return (
    <button type="button" data-home-indicator={label.code} aria-pressed={pressed} onClick={onPress} className="group/item flex max-h-[72px] min-h-0 flex-1 cursor-pointer flex-col justify-center border-0 border-t border-solid border-ui-white/10 bg-transparent p-0 pl-2.5 text-left whitespace-nowrap first-of-type:border-t-0 @max-[480px]/group:pl-2">
      <span className="flex items-center justify-between gap-1.5 text-[14px] leading-[21px] @max-[480px]/group:gap-[3px] @max-[480px]/group:text-[12px] @max-[480px]/group:tracking-[-0.05em]">
        <span className={`min-w-0 truncate ${pressed ? 'font-bold text-brand' : 'text-ui-text group-hover/item:text-ui-white'}`}>{label.name}</span>
        {nightChange && <span data-home-night-change className="shrink-0 bg-brand-surface px-[5px] py-px text-[12px] leading-4 font-bold tracking-normal text-ui-on-dark @max-[480px]/group:px-[3px] @max-[480px]/group:py-0 @max-[480px]/group:text-[11px]">{nightChange.rate}</span>}
      </span>
      <span className="mt-0.5 flex items-baseline justify-between gap-1.5 font-bold">
        <span className="text-[18px] leading-[27px] @max-[480px]/group:text-[15px] @max-[480px]/group:leading-[22px]">{indicator ? formatPrice(indicator.price, label.decimals) : '-'}</span>
        {change && <span className={`text-[14px] @max-[480px]/group:text-[12px] ${DAY_CHANGE_FADE}`} style={{ color: colorOf(change, colors) }}>{change.rate}</span>}
      </span>
    </button>
  )
}

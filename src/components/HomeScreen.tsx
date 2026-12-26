import { useId, useState } from 'react'
import { FONT_BAR_TIME } from '@/components/FontStyle'
import DisclaimerFooter from '@/components/DisclaimerFooter'
import EmptyMessage, { EMPTY_DATA_MESSAGE } from '@/components/EmptyMessage'
import HomeGroupIcon from '@/components/icons/HomeGroupIcon'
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
  GROUP_ROW_COUNT, INDICATOR_GROUPS, changeFrom, chartLabelOf, formatPrice, isBeforeTrading, kstDateTime, listPrice, nightChart, nightPosition, nightProgress, widestListPrice,
  type IndicatorChange, type IndicatorGroup, type IndicatorLabel, type ListPrice, type NightTimes, type OvernightIndicator,
} from '@/utils/overnightIndicators'

// 바꿀 수 있는 설정이 없어 읽기 전용 양식으로 두고, 무엇을 보는 화면인지만 적는다(2026-12-26 사용자 결정).
const SECTION_ORDER: SettingsPanelSectionId[] = ['sheet']
const noop = () => {}

// 묶음 네 개를 두 줄로 놓고 보이는 높이에 맞춘다. 한 줄이 280px보다 낮아지면 스크롤로 본다. 폭이 800px보다 좁으면 차트가 납작해지므로 한 줄에 하나씩 300px로 쌓고 스크롤로 본다(2026-12-26 사용자 결정).
const GROUP_GRID = 'grid-cols-2 grid-rows-[repeat(2,max(280px,calc((100cqh-6px)/2)))] @max-[800px]/home:grid-cols-1 @max-[800px]/home:grid-rows-[repeat(4,300px)]'

interface DirectionColors {
  up: string
  down: string
}

// 20시 이후 등락률(청록 배지)이 먼저 보이게 전일 대비는 옅게 둔다(2026-12-26 사용자 결정).
const DAY_CHANGE_FADE = 'opacity-60'

type NightProgress = ReturnType<typeof nightProgress>

const colorOf = (change: IndicatorChange, colors: DirectionColors) =>
  change.direction === 0 ? 'var(--ui-white)' : change.direction > 0 ? colors.up : colors.down

// PC HOME — 한국 장이 닫힌 뒤(20시~08시) 해외 지표가 얼마나 움직였는지 한눈에 보는 화면(2026-12-26 사용자 결정).
export default function HomeScreen({ state, night, indicators, receivedAt, colors }: {
  state: MarketDataState
  night: NightTimes | null
  indicators: readonly OvernightIndicator[]
  // 값을 받은 시각(ms). 밤이 끝났는지 가린다.
  receivedAt: number
  colors: MarketColors
}) {
  const progress = night && indicators.length > 0 ? nightProgress(indicators, night, receivedAt) : null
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
      <Toolbar>
        <ToolbarModeText page="HOME" label="HOME" />
        {night && progress && <NightProgressBar night={night} progress={progress} />}
      </Toolbar>
      <div className="relative flex min-h-0 flex-1 flex-col">
        {state.status === 'loading' ? (
          <MainLoading />
        ) : state.status === 'error' ? (
          <MainLoadError onRetry={state.retry} />
        ) : night === null || progress === null ? (
          <EmptyMessage message={EMPTY_DATA_MESSAGE} topClass="top-0" />
        ) : (
          <ScrollArea overlay scrollLabel="간밤 지표" className="min-h-0 flex-1 [container:home/size]">
            <div data-home-indicators className={`grid gap-1.5 text-ui-white tabular-nums ${GROUP_GRID}`}>
              {INDICATOR_GROUPS.map(group => <IndicatorGroupPanel key={group.title} group={group} indicators={indicators} night={night} progress={progress} colors={direction} />)}
            </div>
          </ScrollArea>
        )}
      </div>
      <DisclaimerFooter />
    </PcPageShell>
  )
}

// 묶음 하나 — 왼쪽은 차트, 오른쪽은 묶음 이름과 지표 목록. 목록을 누르면 차트가 그 지표로 바뀐다(2026-12-26 사용자 결정).
function IndicatorGroupPanel({ group, indicators, night, progress, colors }: { group: IndicatorGroup; indicators: readonly OvernightIndicator[]; night: NightTimes; progress: NightProgress; colors: DirectionColors }) {
  const [selected, setSelected] = useState<string | null>(null)
  const titleId = useId()
  const indicatorOf = (label: IndicatorLabel) => indicators.find(indicator => indicator.code === label.code)
  const chartLabel = chartLabelOf(group, selected)
  const widestPrice = widestListPrice(group, indicators)
  return (
    <section data-home-group={group.title} aria-labelledby={titleId} className="@container/group min-h-0 min-w-0 bg-ui-surface p-3">
      <div className="flex h-full gap-3 @max-[480px]/group:gap-2">
        <IndicatorChart label={chartLabel} indicator={indicatorOf(chartLabel)} night={night} progress={progress} colors={colors} />
        <div className="flex w-[clamp(253px,36%,280px)] @max-[480px]/group:w-[203px] shrink-0 flex-col border-l border-ui-white/12">
          {/* 묶음 이름 줄의 오른쪽이 목록의 머리글이다. 칸 폭과 간격은 아래 IndicatorButton의 숫자 줄과 같다(2026-12-26 사용자 결정). */}
          <div className="flex shrink-0 items-center gap-2.5 border-b border-ui-white/12 pb-2 pl-2.5 text-[12px] leading-5 whitespace-nowrap text-ui-muted @max-[480px]/group:gap-1.5 @max-[480px]/group:pl-2 @max-[480px]/group:text-[11px]">
            <h2 id={titleId} className="flex flex-1 items-center gap-[7px] text-[16px] leading-5 font-bold text-ui-white @max-[480px]/group:text-[15px]"><HomeGroupIcon group={group.title} />{group.title}</h2>
            <span data-home-head-day>등락률</span>
            <span data-home-head-night className="w-16 text-center @max-[480px]/group:w-[50px]">20시 이후</span>
          </div>
          {group.items.map(label => (
            <IndicatorButton key={label.code} group={group} widestPrice={widestPrice} label={label} indicator={indicatorOf(label)} pressed={label.code === chartLabel.code} colors={colors} onPress={() => setSelected(label.code)} />
          ))}
          {Array.from({ length: GROUP_ROW_COUNT - group.items.length }, (_, index) => <span key={index} aria-hidden="true" className="max-h-[72px] min-h-0 flex-1" />)}
        </div>
      </div>
    </section>
  )
}

function IndicatorChart({ label, indicator, night, progress, colors }: { label: IndicatorLabel; indicator: OvernightIndicator | undefined; night: NightTimes; progress: NightProgress; colors: DirectionColors }) {
  const change = indicator ? changeFrom(indicator.price, indicator.previousClose, label.decimals) : null
  const nightChange = indicator ? changeFrom(indicator.endPrice, indicator.basePrice, label.decimals) : null
  const isWaiting = indicator !== undefined && isBeforeTrading(indicator, night, progress)
  const open = nightPosition(night.regularOpen, night)
  const close = nightPosition(night.regularClose, night)
  return (
    <div data-home-chart={label.code} className="@container/chart flex min-h-0 min-w-0 flex-1 flex-col">
      <h3 className="flex min-w-0 shrink-0 items-center gap-2 text-[14px] font-medium whitespace-nowrap">
        {label.flag && <MarketFlagIcon flag={label.flag} className="!h-4" />}
        <span className="min-w-0 truncate">{label.name}</span>
      </h3>
      {/* 정규장 마감 값이라 정규장 세로선 두 개의 가운데에 둔다(2026-12-26 사용자 결정). 선은 아래 그래프의 세로선과 이어진다. */}
      <div className={`mt-1 flex h-[53px] shrink-0 flex-col items-center border-x font-bold whitespace-nowrap ${isWaiting ? 'border-transparent' : 'border-ui-white/20'}`} style={{ marginLeft: `${open}%`, width: `${close - open}%` }}>
        <strong className="text-[22px] leading-[26px] @max-[250px]/chart:text-[17px] @max-[250px]/chart:leading-[22px]">{indicator ? formatPrice(indicator.price, label.decimals) : '-'}</strong>
        {change && (
          <span className={`text-[14px] leading-[21px] @max-[250px]/chart:text-[12px] ${DAY_CHANGE_FADE}`} style={{ color: colorOf(change, colors) }}>
            <span className="@max-[250px]/chart:hidden">{change.amount} ({change.rate})</span>
            <span className="hidden @max-[250px]/chart:inline">{change.rate}</span>
          </span>
        )}
      </div>
      {isWaiting ? (
        <div data-home-waiting className="flex min-h-10 flex-1 items-center justify-center text-[14px] text-ui-muted">거래 시작 전</div>
      ) : (
        <NightLine indicator={indicator} night={night} open={open} close={close} colors={colors} />
      )}
      <div className="mt-1 flex shrink-0 justify-between text-[12px] text-ui-muted"><span>20시</span><span>08시</span></div>
      {isWaiting ? <div className="mt-1 h-5 shrink-0" /> : <NightArrow change={nightChange} position={progress.position} />}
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

// 20시에서 마지막으로 받은 시각까지 이어진 화살표와 그 사이의 등락률(2026-12-26 사용자 결정). 초저녁에도 등락률이 들어가게 84px보다 짧아지지 않는다. 20시 값을 받지 못한 밤에는 화살표만 둔다.
function NightArrow({ change, position }: { change: IndicatorChange | null; position: number }) {
  return (
    <div data-home-arrow className="mt-1 flex h-5 min-w-[84px] shrink-0 items-center" style={{ width: `${position}%` }}>
      <span aria-hidden="true" className="h-0.5 min-w-2 flex-1 bg-brand-surface" />
      {change && <span data-home-night-change className="bg-brand-surface px-[7px] text-[14px] leading-5 font-bold text-ui-on-dark @max-[250px]/chart:px-[5px] @max-[250px]/chart:text-[12px] @max-[250px]/chart:leading-[18px]">{change.rate}</span>}
      <span aria-hidden="true" className="relative h-0.5 min-w-2 flex-1 bg-brand-surface after:absolute after:top-1/2 after:right-0 after:h-[7px] after:w-[7px] after:-translate-y-1/2 after:rotate-45 after:border-t-2 after:border-r-2 after:border-brand-surface after:content-['']" />
    </div>
  )
}

// 이름은 윗줄, 아랫줄에는 현재 값·정규장 등락률·20시 이후 등락률. 세 숫자를 저마다 세로로 맞춘다(2026-12-26 사용자 결정).
// 등락률이 비어도 현재 값의 자리가 그대로이게 두 칸의 폭을 고정한다.
function IndicatorButton({ group, widestPrice, label, indicator, pressed, colors, onPress }: { group: IndicatorGroup; widestPrice: ListPrice | null; label: IndicatorLabel; indicator: OvernightIndicator | undefined; pressed: boolean; colors: DirectionColors; onPress: () => void }) {
  const change = indicator ? changeFrom(indicator.price, indicator.previousClose, label.decimals) : null
  const nightChange = indicator ? changeFrom(indicator.endPrice, indicator.basePrice, label.decimals) : null
  const price = indicator ? listPrice(indicator.price, label, group) : null
  return (
    <button type="button" data-home-indicator={label.code} aria-pressed={pressed} onClick={onPress} className="group/item flex max-h-[72px] min-h-0 flex-1 cursor-pointer flex-col justify-center border-0 border-t border-solid border-ui-white/10 bg-transparent p-0 pl-2.5 text-left whitespace-nowrap first-of-type:border-t-0 @max-[480px]/group:pl-2">
      <span className={`w-full truncate text-[14px] leading-[19px] @max-[480px]/group:text-[12px] @max-[480px]/group:tracking-[-0.05em] ${pressed ? 'font-bold text-brand' : 'text-ui-text group-hover/item:text-ui-white'}`}>{label.name}</span>
      <span className="mt-0.5 flex w-full items-center gap-2.5 font-bold @max-[480px]/group:gap-1.5">
        {/* 묶음에서 가장 긴 값을 보이지 않게 깔아 폭을 잡는다. 그 값이 이름의 왼쪽 끝에서 시작하고 나머지는 소수점이 맞는다. */}
        <span className="flex min-w-0 flex-1 text-[18px] leading-6 @max-[480px]/group:text-[15px] @max-[480px]/group:leading-5">
          <span className="grid text-right *:col-start-1 *:row-start-1">
            {widestPrice && <span aria-hidden="true" className="invisible"><PriceText price={widestPrice} /></span>}
            <span data-home-price className="relative">{price ? <PriceText price={price} /> : '-'}</span>
          </span>
        </span>
        <span data-home-day-change className={`w-[61px] shrink-0 text-right text-[14px] @max-[480px]/group:w-[49px] @max-[480px]/group:text-[12px] ${DAY_CHANGE_FADE}`} style={change ? { color: colorOf(change, colors) } : undefined}>{change?.rate}</span>
        <span className="flex w-16 shrink-0 @max-[480px]/group:w-[50px]">
          {nightChange && <span data-home-night-change className="flex-1 bg-brand-surface py-px text-center text-[13px] leading-[18px] text-ui-on-dark @max-[480px]/group:py-0 @max-[480px]/group:text-[11px] @max-[480px]/group:leading-4">{nightChange.rate}</span>}
        </span>
      </span>
    </button>
  )
}

function PriceText({ price }: { price: ListPrice }) {
  return (
    <>
      {price.main}
      {price.tail && <span className={`ml-px inline-block text-[0.62em] leading-none ${price.isTailOutside ? 'absolute top-1 left-full' : 'align-[5px]'}`}>{price.tail}</span>}
    </>
  )
}

// 툴바 줄에서 20시~08시 중 어디까지 값을 받았는지 보기만 하는 막대(2026-12-26 사용자 결정). 눈금은 미국 정규장의 시작과 끝이다.
function NightProgressBar({ night, progress }: { night: NightTimes; progress: NightProgress }) {
  const isDone = progress.position >= 100
  // 끝에 가까우면 시각 글자가 막대 밖으로 나가지 않게 찬 부분의 왼쪽에 붙인다.
  const isLabelBefore = progress.position > 82
  return (
    <div data-home-progress className={`mr-2 ml-3 flex min-w-0 flex-1 items-center gap-2.5 whitespace-nowrap text-ui-white ${FONT_BAR_TIME}`}>
      <NightEdge time={night.start} />
      <div aria-hidden="true" className="relative h-1 min-w-0 flex-[0_1_300px] bg-ui-white/16">
        <span className="absolute inset-y-0 left-0 bg-brand" style={{ width: `${progress.position}%` }} />
        {[night.regularOpen, night.regularClose].map(time => <span key={time} className="absolute -top-1 h-3 w-px bg-ui-white/45" style={{ left: `${nightPosition(time, night)}%` }} />)}
        {!isDone && <span className={`absolute top-1/2 -translate-y-1/2 bg-ui-background px-1.5 font-bold text-brand ${isLabelBefore ? '-translate-x-full' : ''}`} style={{ left: `${progress.position}%` }}>{kstDateTime(progress.time).clock}</span>}
      </div>
      <NightEdge time={night.end} isMuted={!isDone} />
    </div>
  )
}

// 막대 양 끝의 날짜와 시각. 좁은 창에서는 연도를 뺀다.
function NightEdge({ time, isMuted = false }: { time: string; isMuted?: boolean }) {
  const { year, date, clock } = kstDateTime(time)
  return <span className={`shrink-0 ${isMuted ? 'text-ui-muted' : ''}`}><span className="max-[1000px]:hidden">{year}</span>{date}<span className="ml-[7px]">{clock}</span></span>
}

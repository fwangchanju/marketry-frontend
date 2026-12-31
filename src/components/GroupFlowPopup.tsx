import { LIST_POPUP_WIDTH_CLASS, POPUP_FRAME_CLASS, POPUP_ICON_BUTTON_CLASS } from '@/components/popupStyle'
import { useLayoutEffect, useMemo, useRef } from 'react'
import { createPortal } from 'react-dom'
import { EMPTY_DATA_MESSAGE } from '@/components/EmptyMessage'
import FlowLine from '@/components/FlowLine'
import { DROPDOWN_SCROLL_CLASS, DROPDOWN_SNAP_ITEM_CLASS } from '@/components/dropdownStyle'
import KindBadge from '@/components/KindBadge'
import { groupLevelKind } from '@/utils/groupLevelKind'
import { CandleIcon, TrashIcon } from '@/components/icons/AppIcons'
import { SessionDot } from '@/components/SessionGuideTable'
import SettingsSectionIcon from '@/components/SettingsSectionIcon'
import { LoadNote } from '@/components/LoadState'
import PopupStockName from '@/components/PopupStockName'
import { useCloseOnOutside } from '@/hooks/useCloseOnOutside'
import type { HeatmapItem } from '@/types/api'
import { confirmGroupExclusion } from '@/utils/confirmGroupExclusion'
import { priceNumber, type CurrencyUnit } from '@/utils/currencyUnit'
import { flowShape, type DayFlow, type FlowSeries } from '@/utils/dayFlow'
import { currentPriceLabel } from '@/utils/flowPriceLabels'
import { toPctSigned } from '@/utils/format'
import type { ColorScaleConfig } from '@/utils/heatmapColorScale'
import { popupRateInk } from '@/utils/popupRateInk'

const MARGIN = 8
const ICON_BUTTON_CLASS = `ml-auto ${POPUP_ICON_BUTTON_CLASS}`
export const GROUP_FLOW_POPUP_WIDTH = 460
// 그래프 칸 124px에서 FlowLine이 위아래로 비우는 5px씩을 뺀 선의 높이.
const CHART_PAD = 5
const CHART_HEIGHT = 114

export interface GroupFlowTarget {
  name: string
  // 분류 단계(1 대분류·2 중분류·3 소분류). 종목 하나의 창이면 'stock'이고 목록을 두지 않는다.
  level: number | 'stock'
  value: number
  items: HeatmapItem[]
  point: { x: number; y: number }
  // 오른쪽에 자리가 없을 때 창의 오른쪽 끝을 둘 곳. 창 너비가 내용에 따라 달라질 때 준다.
  leftEnd?: number
  // 창이 넘지 않을 화면 영역(지도).
  bounds: { right: number; bottom: number }
}

// MAP의 그룹·종목을 우클릭하면 뜨는 창 — 그룹의 하루 선과 그룹 안 모든 종목의 선·가격·등락률. 종목은 같은 창에서 목록만 뺀다.
// GRAPH에서는 선 위에 또 선이 겹쳐 정신없어서 뺐다(2026-12-26 사용자 결정).
export default function GroupFlowPopup({ target, series, flow, flowState, onRetry, startLabel, endLabel, slotCount, valueText, valueOf, colorScale, summary, session, details, prices, currencyUnit, onExclude, onOpenChart, onOpenTrend, onOpenStock, onClose, keepsPageOnClose = false }: {
  target: GroupFlowTarget
  series: FlowSeries | undefined
  flow: DayFlow | null
  // 그날 하루 시세가 없으면 empty다. 선 자리와 시각은 그대로 두고 안내 문구를 적는다(2026-12-26 사용자 결정).
  // none이면 선 자리 없이 목록만 보인다(CALENDAR의 오래된 날짜, MAP의 프리마켓·애프터마켓 별도).
  flowState: 'none' | 'empty' | 'loading' | 'error' | 'ready'
  onRetry: () => void
  startLabel: string
  endLabel: string
  slotCount: number
  valueText: (value: number) => string
  valueOf: (item: HeatmapItem) => number | null
  colorScale: ColorScaleConfig
  // 제목 아래에 작게 적는 숫자(MAP — 그룹은 가중 등락률·등락 종목·시총, 종목은 현재가·전일종가·시가총액).
  summary?: readonly string[]
  // 그 아래 줄에 색 점과 함께 적는 세션 이름(MAP의 프리마켓·애프터마켓 별도).
  session?: { label: string; color: string }
  // 목록이 없는 종목 창에 한 줄씩 적는 숫자.
  details?: readonly string[]
  // 종목 창에서 그래프 위에 적을 현재가와 전일종가.
  prices?: { current: number; last: number }
  currencyUnit: CurrencyUnit
  // 제외할 수 없는 그룹이면 넘기지 않는다.
  onExclude?: () => void
  // 있으면 제목 줄 오른쪽에 차트 아이콘을 둔다(종목 창).
  onOpenChart?: () => void
  // 있으면 제목 줄 오른쪽에 좌측 메뉴 TREND와 같은 아이콘을 둔다(CALENDAR의 날짜 창).
  onOpenTrend?: () => void
  // 목록의 종목명을 눌렀을 때.
  onOpenStock: (item: HeatmapItem) => void
  onClose: () => void
  // 바깥을 눌러 닫을 때 그 아래 화면은 눌리지 않게 한다.
  keepsPageOnClose?: boolean
}) {
  const ref = useRef<HTMLDivElement>(null)
  useCloseOnOutside(true, onClose, [ref], { swallowTap: keepsPageOnClose })
  const { x, y } = target.point
  const { bounds, leftEnd } = target
  useLayoutEffect(() => {
    const el = ref.current
    if (!el) return
    const { width, height } = el.getBoundingClientRect()
    // 지도 팝업처럼 메인 영역 안에만 띄워 설정창을 덮지 않는다.
    const right = Math.min(window.innerWidth, bounds.right)
    const bottom = Math.min(window.innerHeight, bounds.bottom)
    const shownX = leftEnd !== undefined && x + width > right - MARGIN && leftEnd - width >= MARGIN ? leftEnd - width : x
    el.style.left = `${Math.max(MARGIN, Math.min(shownX, right - width - MARGIN))}px`
    el.style.top = `${Math.max(MARGIN, Math.min(y, bottom - height - MARGIN))}px`
    el.style.visibility = 'visible'
  }, [x, y, bounds, leftEnd, flowState])
  const stocks = useMemo(
    () => target.items.flatMap(item => {
      const value = valueOf(item)
      return value === null ? [] : [{ item, value }]
    }).sort((a, b) => b.value - a.value),
    [target.items, valueOf],
  )
  const isListOnly = flowState === 'none'
  // 목록만 있으면 가격 칸도 가장 긴 가격에 맞춘다.
  const priceWidth = isListOnly ? `${Math.max(0, ...stocks.map(({ item }) => priceNumber(item.currentPrice, currencyUnit).length))}ch` : undefined
  const upInk = popupRateInk(1, colorScale)
  const downInk = popupRateInk(-1, colorScale)
  const inkOf = (value: number) => (value > 0 ? upInk : value < 0 ? downInk : undefined)
  const shape = useMemo(() => (prices && flowState === 'ready' && series ? flowShape(series, slotCount) : null), [prices, flowState, series, slotCount])
  const priceLabel = shape && currentPriceLabel(shape, CHART_HEIGHT, target.value < 0)
  const exclude = async () => {
    // 확인 창과 겹쳐 보이지 않게 먼저 닫는다(지도 팝업과 같다).
    onClose()
    if (await confirmGroupExclusion(target.name)) onExclude?.()
  }
  return createPortal(
    <div ref={ref} role="dialog" aria-label={`${target.name} 그래프`} data-heatmap-popup onContextMenu={event => event.preventDefault()} className={`invisible fixed z-[9999] ${isListOnly ? LIST_POPUP_WIDTH_CLASS : 'max-w-[calc(100vw-16px)]'} select-none ${POPUP_FRAME_CLASS} px-2.5 pb-2.5 pt-2`} style={isListOnly ? undefined : { width: GROUP_FLOW_POPUP_WIDTH }}>
      <div className="flex items-center gap-1.5 text-base font-bold">
        <KindBadge kind={target.level === 'stock' ? '종목' : groupLevelKind(target.level)} />
        <span className="min-w-0 truncate">{target.name}</span>
        <span className="tabular-nums" style={{ color: inkOf(target.value) }}>{valueText(target.value)}</span>
        {onExclude && <button type="button" aria-label={`${target.name} 제외`} onClick={() => void exclude()} className={ICON_BUTTON_CLASS}>
          <TrashIcon className="h-4 w-4" aria-hidden="true" />
        </button>}
        {onOpenChart && <button type="button" aria-label={`${target.name} 차트`} onClick={() => { onClose(); onOpenChart() }} className={ICON_BUTTON_CLASS}>
          <CandleIcon className="h-4 w-4" aria-hidden="true" />
        </button>}
        {onOpenTrend && <button type="button" aria-label="TREND에서 보기" onClick={() => { onClose(); onOpenTrend() }} className={ICON_BUTTON_CLASS}>
          <SettingsSectionIcon icon="trend" className="h-4 w-4" viewBox="2 1.5 20 20" strokeWidth={1.7} />
        </button>}
      </div>
      {summary && <p className="m-0 mt-1 flex flex-wrap justify-between gap-x-2 pl-1 text-xs tabular-nums text-ui-muted">{summary.map(text => <span key={text} className="whitespace-nowrap">{text}</span>)}</p>}
      {session && <p className="m-0 mt-1 flex items-center pl-1 text-xs text-ui-muted"><SessionDot color={session.color} /><span>{session.label}</span></p>}
      {details && <div className="mt-1 pl-1 text-sm tabular-nums">{details.map(text => <div key={text}>{text}</div>)}</div>}
      {!isListOnly && <div className="mt-2 flex">
        {/* 전일 종가는 점선이 시작하는 왼쪽에 적는다. 자리는 숫자 길이만큼만 쓴다. */}
        {prices && <span className="relative mr-1.5 self-start whitespace-nowrap text-xs tabular-nums text-ui-muted" style={{ top: shape ? CHART_PAD + (shape.zeroY / 100) * CHART_HEIGHT : 0, transform: 'translateY(-50%)', visibility: shape ? undefined : 'hidden' }}>{priceNumber(prices.last, currencyUnit)}</span>}
        {/* 시각의 가운데를 선의 양 끝에 맞춘다(2026-12-26 사용자 결정). 선은 끝점 자리 6px을 비우므로 오른쪽 여백이 6px 작다. */}
        <div className={`min-w-0 flex-1 ${prices ? '' : 'ml-[11px]'}`}>
          <div className="relative mr-[5px] flex h-[124px] items-center justify-center">
            {flowState === 'empty' ? (
              <>
                <span className="text-sm text-ui-muted">{EMPTY_DATA_MESSAGE}</span>
                {/* 전일 종가 점선. FlowLine과 같은 모양이고 끝점 자리 6px을 비운다. */}
                <svg aria-hidden="true" viewBox="0 0 100 1" preserveAspectRatio="none" className="absolute bottom-[5px] left-0 h-px w-[calc(100%-6px)] overflow-visible"><path d="M0 0.5H100" stroke="var(--ui-muted)" strokeWidth={1} strokeDasharray="2 3" vectorEffect="non-scaling-stroke" /></svg>
              </>
            ) : flowState === 'ready' ? <FlowLine series={series} slotCount={slotCount} upColor={upInk} downColor={downInk} /> : (
              <span className="flex items-center gap-2 text-sm text-ui-muted">
                <LoadNote state={flowState} />
                {flowState === 'error' && <button type="button" onClick={onRetry} className="cursor-pointer border-0 bg-transparent p-0 font-bold underline">다시 불러오기</button>}
              </span>
            )}
            {prices && shape && priceLabel && (
              <span
                className="absolute whitespace-nowrap text-[13px] font-bold leading-none tabular-nums"
                style={{
                  color: inkOf(target.value),
                  top: CHART_PAD + priceLabel.y,
                  ...(priceLabel.side === 'right' ? { left: `calc((100% - 6px) * ${shape.end.x / 100} + 8px)` } : { right: 0 }),
                  transform: 'translateY(-50%)',
                  // 선 위에 겹쳐도 읽히게 창 바탕색으로 두른다.
                  textShadow: '0 0 2px var(--ui-panel), 0 0 2px var(--ui-panel), 0 0 3px var(--ui-panel)',
                }}
              >{priceNumber(prices.current, currencyUnit)}</span>
            )}
          </div>
          <div className="mr-[11px] mt-1 flex justify-between text-xs tabular-nums text-ui-muted">
            <span className="flex w-0 justify-center whitespace-nowrap">{startLabel}</span><span className="flex w-0 justify-center whitespace-nowrap">{endLabel}</span>
          </div>
        </div>
      </div>}
      {/* 한 줄 36px × 8 = 288px. 드롭다운처럼 줄 단위로 멈춰 마지막 줄이 잘리지 않는다. */}
      {target.level !== 'stock' && <ul className={`m-0 mt-1.5 max-h-[288px] list-none p-0 text-sm ${DROPDOWN_SCROLL_CLASS}`}>
        {stocks.map(({ item, value }) => (
          <li key={item.stockCode} className={`${DROPDOWN_SNAP_ITEM_CLASS} flex h-[36px] items-center ${isListOnly ? 'gap-3' : 'gap-2'} border-t border-ui-border pr-1`}>
            <PopupStockName name={item.stockName} onOpen={() => { onClose(); onOpenStock(item) }} />
            {flowState !== 'empty' && !isListOnly && <span className="h-full w-[140px] shrink-0"><FlowLine series={flow?.changeRates[item.stockCode]} slotCount={slotCount} upColor={upInk} downColor={downInk} /></span>}
            <span className="w-[84px] shrink-0 text-right tabular-nums" style={{ width: priceWidth }}>{priceNumber(item.currentPrice, currencyUnit)}</span>
            <span className="w-[58px] shrink-0 text-right font-bold tabular-nums" style={{ color: inkOf(value) }}>{toPctSigned(value, 1)}</span>
          </li>
        ))}
      </ul>}
    </div>,
    document.body,
  )
}

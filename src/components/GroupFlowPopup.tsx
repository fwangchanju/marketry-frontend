import { LIST_POPUP_WIDTH_CLASS, POPUP_FLOW_LIST_MAX_ROWS, POPUP_FRAME_CLASS, POPUP_LIST_ITEM_CLASS, POPUP_LIST_STYLE, popupListClass, popupPaddingClass, POPUP_ROWS_BLOCK_CLASS } from '@/components/popupStyle'
import { useLayoutEffect, useMemo, useRef } from 'react'
import { createPortal } from 'react-dom'
import { EMPTY_DATA_MESSAGE } from '@/components/EmptyMessage'
import FlowLine from '@/components/FlowLine'
import { DROPDOWN_SCROLL_CLASS, DROPDOWN_SNAP_ITEM_CLASS } from '@/components/dropdownStyle'
import { groupLevelKind } from '@/utils/groupLevelKind'
import { CandleIcon, TrashIcon } from '@/components/icons/AppIcons'
import SettingsSectionIcon from '@/components/SettingsSectionIcon'
import { LoadNote } from '@/components/LoadState'
import { PopupDate, PopupHead, PopupIconButton, PopupNote, PopupRows, PopupTitle, type PopupSession } from '@/components/PopupParts'
import PopupStockName from '@/components/PopupStockName'
import { useCloseOnOutside } from '@/hooks/useCloseOnOutside'
import type { HeatmapItem } from '@/types/api'
import { confirmGroupExclusion } from '@/utils/confirmGroupExclusion'
import { priceNumber, type CurrencyUnit } from '@/utils/currencyUnit'
import type { DayFlow, FlowSeries } from '@/utils/dayFlow'
import { toPctSigned } from '@/utils/format'
import type { ColorScaleConfig } from '@/utils/heatmapColorScale'
import { popupRateInk } from '@/utils/popupRateInk'

const MARGIN = 8
export const GROUP_FLOW_POPUP_WIDTH = 400
// 이름·숫자 | 그래프 | 등락률·버튼. 머리와 목록이 같은 칸을 써서 그룹 그래프와 종목 그래프의 좌우 끝(시간축)이 똑같다 — 그룹 안에서 앞서는 종목을 위아래로 비교하기 위해서다(2026-12-31 사용자 결정).
const FLOW_GRID_CLASS = 'grid grid-cols-[154px_minmax(0,1fr)_56px] gap-x-[8px]'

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
export default function GroupFlowPopup({ target, series, flow, flowState, onRetry, startLabel, endLabel, slotCount, valueText, valueOf, colorScale, rows, date, session, currencyUnit, onExclude, onOpenChart, onOpenTrend, onOpenStock, onClose, closesOnOutside = false }: {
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
  // "이름: 값" 숫자 줄(MAP — 그룹은 크게 적지 않은 가중 등락률·등락 종목·시총, 종목은 현재가·전일종가·시가총액).
  rows?: readonly string[]
  // 요일까지 적은 날짜(CALENDAR, MAP의 프리마켓·애프터마켓 별도). 그룹이면 종목 수도 함께 적는다.
  date?: string
  // 날짜 뒤에 색 점과 함께 적는 세션(MAP의 프리마켓·애프터마켓 별도).
  session?: PopupSession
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
  // 바깥을 누르면 창이 스스로 닫히고 그 아래 화면은 눌리지 않는다. MAP은 지도(useDismissMapPopup)가 닫으므로 켜지 않는다.
  // 둘 다 들으면 운영 빌드에서 이 창이 먼저 닫혀, 지도의 누름 막기가 불리지 못하고 그룹으로 들어간다(2027-01-01).
  closesOnOutside?: boolean
}) {
  const ref = useRef<HTMLDivElement>(null)
  useCloseOnOutside(closesOnOutside, onClose, [ref], { swallowTap: true })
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
  const exclude = async () => {
    // 확인 창과 겹쳐 보이지 않게 먼저 닫는다(지도 팝업과 같다).
    onClose()
    if (await confirmGroupExclusion(target.name)) onExclude?.()
  }
  const isStock = target.level === 'stock'
  const rowCount = isStock ? 0 : stocks.length
  const title = { kind: target.level === 'stock' ? '종목' as const : groupLevelKind(target.level), name: target.name, rate: valueText(target.value), rateColor: inkOf(target.value) }
  const countText = `${target.items.length}종목`
  const buttons = (
    <>
      {onExclude && <PopupIconButton aria-label={`${target.name} 제외`} onClick={() => void exclude()}><TrashIcon aria-hidden="true" /></PopupIconButton>}
      {onOpenChart && <PopupIconButton aria-label={`${target.name} 차트`} onClick={() => { onClose(); onOpenChart() }}><CandleIcon aria-hidden="true" /></PopupIconButton>}
      {onOpenTrend && <PopupIconButton aria-label="TREND에서 보기" onClick={() => { onClose(); onOpenTrend() }}><SettingsSectionIcon icon="trend" viewBox="2 1.5 20 20" strokeWidth={1.7} /></PopupIconButton>}
    </>
  )
  return createPortal(
    <div ref={ref} role="dialog" aria-label={isListOnly ? target.name : `${target.name} 그래프`} data-heatmap-popup onContextMenu={event => event.preventDefault()} className={`invisible fixed z-[9999] ${isListOnly ? LIST_POPUP_WIDTH_CLASS : 'max-w-[calc(100vw-16px)]'} select-none ${POPUP_FRAME_CLASS} ${popupPaddingClass(rowCount, isListOnly ? (isStock ? 'numbers' : 'list') : isStock ? 'flow' : 'flowList')}`} style={isListOnly ? undefined : { width: GROUP_FLOW_POPUP_WIDTH }}>
      {isListOnly ? (
        <>
          <PopupHead {...title}>{buttons}</PopupHead>
          {date && <PopupNote className={isStock ? 'mt-[3px]' : 'mt-[5px]'}>{!isStock && <span>{countText}</span>}<PopupDate date={date} session={session} /></PopupNote>}
          {rows && <PopupRows rows={rows} inkOf={inkOf} className={POPUP_ROWS_BLOCK_CLASS} />}
        </>
      ) : (
        <div className={`${FLOW_GRID_CLASS} items-start`}>
          <div className="min-w-0">
            <PopupTitle {...title} />
            {rows && <PopupRows rows={rows} inkOf={inkOf} className="mt-[5px] text-[12px] leading-[18px]" />}
            {date && <><PopupNote className="mt-[5px]"><PopupDate date={date} session={session} /></PopupNote>{!isStock && <PopupNote>{countText}</PopupNote>}</>}
          </div>
          <div className="min-w-0">
            <div className="relative flex h-[124px] items-center justify-center">
              {flowState === 'empty' ? (
                <>
                  <span className="text-sm text-ui-muted">{EMPTY_DATA_MESSAGE}</span>
                  {/* 전일 종가 점선. FlowLine과 같은 모양이고 끝점 자리 6px을 비운다. */}
                  <svg aria-hidden="true" viewBox="0 0 100 1" preserveAspectRatio="none" className="absolute bottom-[5px] left-0 h-px w-[calc(100%-6px)] overflow-visible"><path d="M0 0.5H100" stroke="var(--ui-muted)" strokeWidth={1} strokeDasharray="2 3" vectorEffect="non-scaling-stroke" /></svg>
                </>
              ) : flowState === 'ready' ? <FlowLine series={series} slotCount={slotCount} upColor={upInk} downColor={downInk} /> : (
                <span className="flex flex-col items-center gap-2 text-sm text-ui-muted">
                  <LoadNote state={flowState} />
                  {flowState === 'error' && <button type="button" onClick={onRetry} className="cursor-pointer border-0 bg-transparent p-0 font-bold underline">다시 불러오기</button>}
                </span>
              )}
            </div>
            {/* 시각의 가운데를 선의 양 끝에 맞춘다(2026-12-26 사용자 결정). 선은 끝점 자리 6px을 비운다. */}
            <div className="mr-[6px] mt-[2px] flex justify-between text-xs tabular-nums text-ui-muted">
              <span className="flex w-0 justify-center whitespace-nowrap">{startLabel}</span><span className="flex w-0 justify-center whitespace-nowrap">{endLabel}</span>
            </div>
          </div>
          <div className="flex justify-end">{buttons}</div>
        </div>
      )}
      {/* 목록만 있으면 36px 여덟 줄, 그래프가 있으면 52px 다섯 줄까지 보인다(2027-01-01 사용자 결정). 드롭다운처럼 줄 단위로 멈춰 마지막 줄이 잘리지 않는다. */}
      {!isStock && <ul className={`${popupListClass(rowCount, isListOnly ? undefined : POPUP_FLOW_LIST_MAX_ROWS)} mt-[4px] ${isListOnly ? 'max-h-[288px]' : 'max-h-[260px]'} ${DROPDOWN_SCROLL_CLASS}`} style={POPUP_LIST_STYLE}>
        {stocks.map(({ item, value }) => {
          const name = <PopupStockName name={item.stockName} onOpen={() => { onClose(); onOpenStock(item) }} />
          const price = priceNumber(item.currentPrice, currencyUnit)
          const rate = <span className={`text-right font-bold tabular-nums ${isListOnly ? 'w-[58px] shrink-0' : ''}`} style={{ color: inkOf(value) }}>{toPctSigned(value, 1)}</span>
          return isListOnly ? (
            <li key={item.stockCode} className={`${DROPDOWN_SNAP_ITEM_CLASS} ${POPUP_LIST_ITEM_CLASS} flex h-[36px] items-center gap-3`}>
              {name}
              <span className="shrink-0 text-right tabular-nums" style={{ width: priceWidth }}>{price}</span>
              {rate}
            </li>
          ) : (
            <li key={item.stockCode} className={`${DROPDOWN_SNAP_ITEM_CLASS} ${POPUP_LIST_ITEM_CLASS} ${FLOW_GRID_CLASS} h-[52px] items-center`}>
              <div className="min-w-0 leading-[17px] [&_button]:py-0">
                {name}
                <span className="block text-[12px] leading-[15px] tabular-nums text-ui-muted">{price}</span>
              </div>
              <span className="h-[51px]">{flowState !== 'empty' && <FlowLine series={flow?.changeRates[item.stockCode]} slotCount={slotCount} upColor={upInk} downColor={downInk} />}</span>
              {rate}
            </li>
          )
        })}
      </ul>}
    </div>,
    document.body,
  )
}

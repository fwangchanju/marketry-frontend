import { useLayoutEffect, useRef } from 'react'
import { createPortal } from 'react-dom'
import { DROPDOWN_SCROLL_CLASS, DROPDOWN_SNAP_ITEM_CLASS } from '@/components/dropdownStyle'
import { groupLevelKind } from '@/utils/groupLevelKind'
import { LIST_POPUP_WIDTH_CLASS, POPUP_FRAME_CLASS, POPUP_LIST_ITEM_CLASS, POPUP_LIST_STYLE, popupListClass, popupPaddingClass } from '@/components/popupStyle'
import { PopupHead, PopupNote } from '@/components/PopupParts'
import PopupStockName from '@/components/PopupStockName'
import { useCloseOnOutside } from '@/hooks/useCloseOnOutside'
import { toPctSigned } from '@/utils/format'
import type { ColorScaleConfig } from '@/utils/heatmapColorScale'
import { popupRateInk } from '@/utils/popupRateInk'
import { averageModeLabel } from '@/utils/sectorAverage'
import type { StockTotal } from '@/utils/trendLines'

const GAP = 2
const MARGIN = 8

// TREND 오른쪽의 그룹명이나 CALENDAR 월간 랭킹의 줄을 우클릭하면 뜨는 창 — 그룹 안 종목의 그달 누적 등락률(2026-12-30 사용자 결정). 틀과 목록은 MAP의 우클릭 창(GroupFlowPopup)과 같다.
export default function TrendStocksPopup({ name, level, value, useSimpleAverage, month, stocks, anchor, colorScale, onOpenStock, onClose }: {
  name: string
  // 분류 단계(1 대분류·2 중분류·3 소분류).
  level: number
  value: number
  useSimpleAverage: boolean
  // YYYY-MM
  month: string
  stocks: readonly StockTotal[]
  // 우클릭한 이름 줄의 자리. 창은 그 왼쪽에 붙고, right를 주면 오른쪽에 붙는다(CALENDAR의 월간 랭킹).
  anchor: { left: number; top: number; right?: number }
  colorScale: ColorScaleConfig
  onOpenStock: (stock: StockTotal) => void
  onClose: () => void
}) {
  const ref = useRef<HTMLDivElement>(null)
  // 바깥을 눌러 닫을 때 그래프의 고정이 함께 풀리지 않게 한다.
  useCloseOnOutside(true, onClose, [ref], { swallowTap: true })
  useLayoutEffect(() => {
    const el = ref.current
    if (!el) return
    const { width, height } = el.getBoundingClientRect()
    el.style.left = `${anchor.right === undefined ? Math.max(MARGIN, anchor.left - GAP - width) : Math.min(anchor.right + GAP, window.innerWidth - width - MARGIN)}px`
    el.style.top = `${Math.max(MARGIN, Math.min(anchor.top, window.innerHeight - height - MARGIN))}px`
    el.style.visibility = 'visible'
  }, [anchor, stocks])
  const inkOf = (rate: number) => {
    const shown = Number(rate.toFixed(1))
    return shown === 0 ? undefined : popupRateInk(shown > 0 ? 1 : -1, colorScale)
  }
  return createPortal(
    <div ref={ref} role="dialog" aria-label={`${name} 종목 누적 등락률`} data-trend-stocks onContextMenu={event => event.preventDefault()} className={`invisible fixed z-[9999] ${LIST_POPUP_WIDTH_CLASS} select-none ${POPUP_FRAME_CLASS} ${popupPaddingClass(stocks.length, 'list')}`}>
      <PopupHead kind={groupLevelKind(level)} name={name} rate={toPctSigned(value, 1)} rateColor={inkOf(value)} rateNote={averageModeLabel(useSimpleAverage)} />
      <PopupNote className="mt-[5px]"><span>{stocks.length}종목</span><span>{Number(month.slice(5))}월 누적</span></PopupNote>
      <ul className={`${popupListClass(stocks.length)} mt-[4px] max-h-[288px] ${DROPDOWN_SCROLL_CLASS}`} style={POPUP_LIST_STYLE}>
        {stocks.map(stock => (
          <li key={stock.code} className={`${DROPDOWN_SNAP_ITEM_CLASS} ${POPUP_LIST_ITEM_CLASS} flex h-[36px] items-center gap-4`}>
            <PopupStockName name={stock.name} onOpen={() => { onClose(); onOpenStock(stock) }} />
            <span className="shrink-0 text-right font-bold tabular-nums" style={{ color: inkOf(stock.value) }}>{toPctSigned(stock.value, 1)}</span>
          </li>
        ))}
      </ul>
    </div>,
    document.body,
  )
}

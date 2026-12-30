import KindBadge, { type BadgeKind } from '@/components/KindBadge'
import type { GroupRate, MonthTotal, RateDirection } from '@/utils/leadingGroups'

// 월간 순위의 제목 줄과 순위 줄. 달력 옆 순위(CalendarMonthRanking)와 트로피 창(CalendarMonthTotals)이 같이 쓴다.
const LEVEL_KINDS: BadgeKind[] = ['대분류', '중분류', '소분류']

export interface MonthTotalsProps {
  month: string
  // 고른 분류 단계(1 대분류·2 중분류·3 소분류).
  depth: number
  // 그 달 거래일마다의 그룹 등락률. 고른 분류 단계의 것이다.
  days: readonly (readonly GroupRate[])[]
  // 같은 거래일마다의 지수 등락률.
  indexDays: readonly (readonly { name: string; value: number | null }[])[]
  direction: RateDirection
  pickedGroup: string | null
  onPick: (group: string) => void
  // 줄을 우클릭하면 그 그룹 종목의 누적 등락률 창을 연다.
  onOpenStocks: (total: MonthTotal, row: DOMRect) => void
  rateText: (value: number) => string
  rateInk: (value: number) => string | undefined
}

// 제목 줄 하나에 항목 이름까지 적는다. 거래일 수는 그동안의 누적 등락률 위에 놓는다(2026-12-30 사용자 결정, 항목 줄은 없앰).
export function TotalsHeader({ depth, title, dayCount, className }: { depth: number; title: string; dayCount: number | null; className: string }) {
  return (
    <div className={className}>
      <span className="col-span-2 flex items-center gap-1.5 whitespace-nowrap"><KindBadge kind={LEVEL_KINDS[depth - 1]} /><b>{title}</b></span>
      {dayCount !== null && (
        <>
          {/* 숫자는 오른쪽에 맞추고 이름은 두 자리 등락률(+12.3%)의 가운데에 놓는다. 왼쪽 여백 8px은 칸과 숫자의 폭 차이다. */}
          <span className="pl-2 text-center text-[12px] whitespace-nowrap text-ui-muted">{dayCount}거래일</span>
          <span className="text-right text-[12px] whitespace-nowrap text-ui-muted">3위권</span>
        </>
      )}
    </div>
  )
}

// 순위 줄. 줄을 누르면 달력의 모든 날에 그 그룹의 등락률과 순위만 적는다(2026-12-30 사용자 결정).
export function TotalsRows({ totals, direction, pickedGroup, onPick, onOpenStocks, rateText, rateInk, rowClass, indexClass, indexNameClass, groupClass, pickedClass, rowHeight }: Pick<MonthTotalsProps, 'direction' | 'pickedGroup' | 'onPick' | 'onOpenStocks' | 'rateText' | 'rateInk'> & {
  totals: readonly MonthTotal[]
  rowClass: string
  indexClass: string
  indexNameClass: string
  groupClass: string
  pickedClass: string
  // 줄마다 높이를 따로 줄 때만 넘긴다.
  rowHeight?: (index: number) => number
}) {
  const groupNames = totals.flatMap(({ name, leadingDays }) => leadingDays === null ? [] : [name])
  return (
    <>
      {groupNames.length === 0 && <p className="py-3 text-center text-ui-muted">{direction === 'up' ? '오른' : '내린'} 그룹이 없습니다.</p>}
      {totals.map((total, index) => {
        const { name, value, leadingDays } = total
        const style = rowHeight && { height: rowHeight(index) }
        // 지수는 GRAPH처럼 초록 이름으로 제 순서에 끼우고 순위를 매기지 않는다. 기준선으로 보이게 옅은 초록 바탕을 깐다(2026-12-30 사용자 결정).
        if (leadingDays === null) return (
          <div key={name} data-month-index={name} style={style} className={`${rowClass} ${indexClass} tabular-nums`}>
            <span className={`col-start-2 truncate font-semibold ${indexNameClass}`}>{name}</span>
            <b className="text-right" style={{ color: rateInk(value) }}>{rateText(value)}</b>
          </div>
        )
        const isPicked = pickedGroup === name
        return (
          <button key={name} type="button" data-month-total={name} style={style} aria-pressed={isPicked} onClick={() => onPick(name)} onContextMenu={event => { event.preventDefault(); onOpenStocks(total, event.currentTarget.getBoundingClientRect()) }} className={`${rowClass} text-left text-ui-white tabular-nums cursor-pointer ${groupClass} ${isPicked ? pickedClass : ''}`}>
            <span className="text-ui-muted">{groupNames.indexOf(name) + 1}</span>
            <span className="truncate font-semibold">{name}</span>
            <b className="text-right" style={{ color: rateInk(value) }}>{rateText(value)}</b>
            <span className="text-right text-ui-muted">{leadingDays}일</span>
          </button>
        )
      })}
    </>
  )
}

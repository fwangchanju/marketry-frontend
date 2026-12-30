import { TotalsColumns, TotalsRows, TotalsTitle, type MonthTotalsProps } from '@/components/CalendarTotalsRows'
import { EMPTY_DATA_MESSAGE } from '@/components/EmptyMessage'
import { LoadNote } from '@/components/LoadState'
import ScrollArea from '@/components/ScrollArea'
import { monthTotals, monthTotalsTitle } from '@/utils/leadingGroups'

// 달력 옆 순위의 한 줄. 높이와 아래 선은 STOCK 표와 같다(2026-12-30 사용자 결정).
const ROW_HEIGHT = 30
const SIDE_ROW_CLASS = 'grid h-[30px] w-full grid-cols-[20px_minmax(0,1fr)_62px_44px] items-center gap-1.5 border-x-0 border-t-0 border-b border-solid border-ui-border px-2.5'

// 달력 오른쪽에 늘 두는 월간 순위. 오른(내린) 그룹을 모두 적는다. 머리글 두 줄은 30px씩이라 STOCK 머리글·설정창 탭 줄(60px)과 아래 선이 이어진다(2026-12-30 사용자 결정).
export default function CalendarMonthRanking({ isLoading, weekHeight, ...props }: MonthTotalsProps & {
  // 달력 한 주의 높이(아래 선 포함).
  weekHeight: number
  // 그 달을 아직 다 받지 못했으면 누적이 틀리므로 적지 않는다.
  isLoading: boolean
}) {
  const { month, depth, days, indexDays, direction } = props
  const title = monthTotalsTitle(month, direction)
  const isEmpty = days.length === 0
  // 줄 선이 달력의 주 구분선과 만나게 한 주를 줄 몇 개로 똑같이 나눈다. 첫 주는 항목 줄(30px)이 한 줄을 차지한다(2026-12-30 사용자 결정).
  const rowsPerWeek = Math.max(2, Math.round(weekHeight / ROW_HEIGHT))
  const rowHeight = (index: number) => index < rowsPerWeek - 1 ? (weekHeight - ROW_HEIGHT) / (rowsPerWeek - 1) : weekHeight / rowsPerWeek
  return (
    <section aria-label={title} data-calendar-ranking className="flex w-[280px] shrink-0 flex-col border border-ui-border bg-ui-background text-[14px]">
      <div className="flex h-[30px] shrink-0 items-center justify-between border-b border-ui-border bg-ui-panel px-2.5">
        <TotalsTitle depth={depth} title={title} />
        {!isLoading && <span className="text-[12px] text-ui-muted">{days.length}거래일</span>}
      </div>
      <div className={`${SIDE_ROW_CLASS} shrink-0 bg-ui-panel text-[12px] text-ui-muted`}><TotalsColumns /></div>
      {isLoading || isEmpty ? <div className="flex flex-1 items-center justify-center text-ui-muted">{isLoading ? <LoadNote state="loading" /> : EMPTY_DATA_MESSAGE}</div> : (
        <ScrollArea overlay scrollLabel="월간 순위" className="min-h-0 flex-1">
          <TotalsRows {...props} totals={monthTotals(days, direction, indexDays, Infinity)} rowClass={SIDE_ROW_CLASS} rowHeight={rowHeight} indexClass="bg-[color-mix(in_srgb,var(--brand)_12%,transparent)]" indexNameClass="text-[var(--brand)]" groupClass="bg-transparent enabled:hover:bg-ui-white/10 focus-visible:bg-ui-white/10" pickedClass="!bg-ui-white/15" />
        </ScrollArea>
      )}
    </section>
  )
}

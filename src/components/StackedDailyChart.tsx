import ChartPartLegend from '@/components/ChartPartLegend'
import StackedBarsChart from '@/components/StackedBarsChart'
import { dailyChartDateLabel } from '@/utils/dailyChartDateLabel'

export interface StackedDailyRow {
  date: string
  guests: number
  members: number
}

// 한쪽만 볼 때 고른 부분. null이면 둘을 쌓아 합계로 보인다.
export type StackedDailyPart = 'members' | 'guests'

// 범례 순서다. 막대는 비회원(아래)과 회원(위)이 쌓이므로 거꾸로 넘긴다.
const PARTS: { key: StackedDailyPart; label: string; color: string }[] = [
  { key: 'members', label: '회원', color: 'var(--brand)' },
  { key: 'guests', label: '비회원', color: 'var(--brand-surface)' },
]

export function StackedDailyLegend({ only, onSelect }: { only: StackedDailyPart | null; onSelect: (part: StackedDailyPart) => void }) {
  return <ChartPartLegend<StackedDailyPart> items={PARTS} selected={only} onSelect={onSelect} />
}

// 총 방문자 막대 — 하루가 막대 하나다.
export default function StackedDailyChart({ rows, only }: { rows: StackedDailyRow[]; only: StackedDailyPart | null }) {
  const shown = PARTS.filter(part => only === null || part.key === only)
  return (
    <StackedBarsChart
      ariaLabel={`최근 ${rows.length}일 총 방문자 수(${shown.map(part => part.label).join('·')})`}
      bars={rows.map((row, index) => ({
        key: row.date,
        label: dailyChartDateLabel(row.date, index, rows.length),
        parts: [...shown].reverse().map(part => ({ key: part.key, count: row[part.key], color: part.color })),
      }))}
    />
  )
}

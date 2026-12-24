import StackedBarsChart from '@/components/StackedBarsChart'

// 시간대별 방문 막대 — 0시부터 23시까지 막대 24개. 칸이 좁아 시각은 3시간마다 적는다.
export default function HourlyVisitsChart({ rows, ariaLabel }: { rows: { hour: number; visitors: number }[]; ariaLabel: string }) {
  return (
    <StackedBarsChart
      ariaLabel={ariaLabel}
      bars={rows.map(({ hour, visitors }) => ({
        key: hour,
        label: hour % 3 === 0 ? `${hour}시` : '',
        parts: [{ key: 'visitors', count: visitors, color: 'var(--brand)' }],
      }))}
    />
  )
}

import ChartPartLegend from '@/components/ChartPartLegend'
import StackedBarsChart from '@/components/StackedBarsChart'
import { dailyChartDateLabel } from '@/utils/dailyChartDateLabel'
import { BOT_GROUPS, type BotDay, type BotGroupKey } from '@/utils/botGroups'

export function BotLegend({ keys, only = null, onSelect }: { keys: readonly BotGroupKey[]; only?: BotGroupKey | null; onSelect?: (key: BotGroupKey) => void }) {
  if (!keys.length) return null
  return <ChartPartLegend<BotGroupKey> items={BOT_GROUPS.filter(group => keys.includes(group.key))} selected={only} onSelect={onSelect} gapClass="gap-2.5" />
}

// 봇 접속 막대 — 하루가 막대 하나이고, 로봇 회사별(구글·네이버·다음·빙·기타)과 headless가 BOT_GROUPS 순서로 아래부터 쌓인다(2026-12-06 사용자 지시).
export default function BotDailyChart({ days, only = null }: { days: BotDay[]; only?: BotGroupKey | null }) {
  const shown = BOT_GROUPS.filter(group => only === null || group.key === only)
  return (
    <StackedBarsChart
      ariaLabel={`최근 ${days.length}일 봇 접속 수(${only === null ? '회사별' : shown[0].label})`}
      bars={days.map((day, index) => ({
        key: day.date,
        label: dailyChartDateLabel(day.date, index, days.length),
        parts: shown.map(group => ({ key: group.key, count: day.counts[group.key] ?? 0, color: group.color })),
      }))}
    />
  )
}

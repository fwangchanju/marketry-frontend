import ChartPartLegend from '@/components/ChartPartLegend'
import { formatCount } from '@/utils/formatCount'
import { dailyChartDateLabel } from '@/utils/dailyChartDateLabel'
import { BOT_GROUPS, type BotDay, type BotGroupKey } from '@/utils/botGroups'

// 봇 접속 막대 — 하루가 막대 하나이고, 로봇 회사별(구글·네이버·다음·빙·기타)과 headless가 쌓여 합계 높이가 된다(2026-12-06 사용자 지시).
// 막대 위에 합계, 아래에 날짜를 적고 0인 날은 숫자 없이 흐린 얇은 막대로 둔다. 막대에 마우스를 올리면 onHover로 그날을 알려
// 칸 오른쪽 위에 그날의 회사별 숫자를 적게 한다(BotDayReadout).
const total = (counts: BotDay['counts']) => BOT_GROUPS.reduce((sum, group) => sum + (counts[group.key] ?? 0), 0)

export function BotLegend({ keys, only = null, onSelect }: { keys: readonly BotGroupKey[]; only?: BotGroupKey | null; onSelect?: (key: BotGroupKey) => void }) {
  if (!keys.length) return null
  return <ChartPartLegend<BotGroupKey> items={BOT_GROUPS.filter(group => keys.includes(group.key))} selected={only} onSelect={onSelect} gapClass="gap-2.5" />
}

// 마우스를 올린 날의 회사별 숫자. 0인 이름은 뺀다. 날짜는 막대 아래에 있으니 적지 않는다(2026-12-06 사용자 지시).
export function BotDayReadout({ day }: { day: BotDay | null }) {
  if (!day) return null
  const parts = BOT_GROUPS.filter(group => (day.counts[group.key] ?? 0) > 0).map(group => `${group.label} ${formatCount(day.counts[group.key] ?? 0)}`)
  return (
    <p className="m-0 shrink-0 whitespace-nowrap text-[11px] leading-none text-ui-text">
      {parts.length ? parts.join(' · ') : '없음'}
    </p>
  )
}

export default function BotDailyChart({ days, onHover, only = null }: { days: BotDay[]; onHover: (day: BotDay | null) => void; only?: BotGroupKey | null }) {
  // 한 회사만 볼 때는 그 회사 수만 남겨 숫자와 막대 높이(가장 큰 날 기준)를 맞춘다. 마우스를 올린 날의 숫자(onHover)는 늘 회사 전체다.
  const shownCounts = (day: BotDay): BotDay['counts'] => (only === null ? day.counts : { [only]: day.counts[only] ?? 0 })
  const max = Math.max(1, ...days.map(day => total(shownCounts(day))))
  const dense = days.length > 31
  return (
    <div className="flex h-full min-h-[140px] w-full flex-col">
      <div className={`flex min-h-0 flex-1 items-end ${dense ? 'gap-px' : 'gap-1'}`} role="img" aria-label={`최근 ${days.length}일 봇 접속 수(${only === null ? '회사별' : BOT_GROUPS.find(group => group.key === only)?.label})`} onMouseLeave={() => onHover(null)}>
        {days.map((day, index) => {
          const counts = shownCounts(day)
          const sum = total(counts)
          return (
            <div key={day.date} className="flex h-full min-w-0 flex-1 flex-col items-center justify-end gap-1" onMouseEnter={() => onHover(day)}>
              <span className="text-xs leading-none tabular-nums text-ui-text">{sum === 0 ? '' : formatCount(sum)}</span>
              <span
                className="flex w-full flex-col justify-end overflow-hidden rounded-[2px]"
                style={{ height: `${Math.max(sum > 0 ? 6 : 2, (sum / max) * 100)}%`, maxWidth: 40, maxHeight: 'calc(100% - 40px)', backgroundColor: sum === 0 ? 'var(--brand)' : undefined, opacity: sum > 0 ? 1 : 0.2 }}
              >
                {/* 아래부터 BOT_GROUPS 순서로 쌓이도록 거꾸로 그린다(위에서 아래로 놓이는 칸이라). */}
                {[...BOT_GROUPS].reverse().map(group => <span key={group.key} style={{ flexGrow: counts[group.key] ?? 0, backgroundColor: group.color }} />)}
              </span>
              <span className={`flex h-[11px] w-full overflow-visible whitespace-nowrap text-[11px] leading-none tabular-nums text-ui-muted ${dense && index === days.length - 1 ? 'justify-end' : 'justify-center'}`}>{dailyChartDateLabel(day.date, index, days.length)}</span>
            </div>
          )
        })}
      </div>
    </div>
  )
}

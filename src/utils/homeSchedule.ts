import type { MarketEvent } from '@/api/marketEvents'
import { toShortDateLabel } from './format.ts'
import { shiftDate } from './indexChange.ts'
import type { MarketFlag } from './marketFlag'

export interface HomeEvent {
  key: string
  // 01/04 (월)
  dateLabel: string
  // 그 날짜의 첫 줄에만 날짜를 적는다.
  isFirstOfDay: boolean
  flag: MarketFlag
  // 한국 시각 HH:mm. 정해진 시각이 없는 일정(수출입·실적 마감)은 null이다.
  time: string | null
  title: string
}

// 오늘부터 사흘은 모두 적고, 일곱 줄이 안 되면 그 뒤 일정으로 채운다.
const FULL_DAYS = 3
const FILL_ROWS = 7
const SEARCH_DAYS = 31
// 다음 거래일까지 남는 지난 발표를 같이 받으려고 거슬러 묻는 날수. 가장 긴 연휴를 넘는다.
const PAST_DAYS = 14
// 적힌 순서가 같은 시각 안에서의 국가 순서다.
const FLAGS: Record<MarketEvent['country'], MarketFlag> = { 한국: 'KR', 일본: 'JP', 대만: 'TW', 미국: 'US', 중국: 'CN', 유럽: 'EU' }
// 시각이 없는 일정을 그날 맨 아래에 둔다.
const NO_TIME_ORDER = '99:99'
const COUNTRY_ORDER = Object.keys(FLAGS)

export const homeScheduleRange = (today: string) => ({ from: shiftDate(today, -PAST_DAYS), to: shiftDate(today, SEARCH_DAYS - 1) })

// 금리 결정은 국기가 국가를 알려 주므로 FOMC·ECB·BOJ·금통위로 나누어 적지 않는다(2027-01-02 사용자 결정).
const RATE_DECISION_KINDS = new Set(['fomc', 'ecb', 'boj', 'bok'])

// 문구는 사용자의 캘린더와 똑같다(2027-01-02 사용자 결정). 휴장은 이름을 괄호에 넣고, 이름에 든 휴장은 겹쳐 적지 않는다(`연말 휴장` → `휴장 (연말)`).
// 숫자를 받는 지표의 표기. 발표 전에는 전월만 괄호에 적고, 발표되면 새 숫자를 괄호 앞에 적는다(2027-01-02 사용자 결정).
const formatRate = (value: number) => `${value.toFixed(1)}%`
// 금리 결정은 발표 전에 `현재`, 발표되면 새 금리와 `이전`을 적는다(2027-01-02 사용자 결정).
const formatPolicyRate = (value: number) => `${value.toFixed(2)}%`
const formatJobs = (value: number) => `${value > 0 ? '+' : ''}${Number((value / 10).toFixed(1))}만 명`
const VALUE_FORMATS: Record<string, (value: number) => string> = { cpi: formatRate, ppi: formatRate, jobs: formatJobs }

function titleOf({ kind, title, detail, value, previousValue }: MarketEvent): string {
  if (RATE_DECISION_KINDS.has(kind)) return ['금리 결정', value !== null && formatPolicyRate(value), previousValue !== null && `(${value === null ? '현재' : '이전'} ${formatPolicyRate(previousValue)})`].filter(Boolean).join(' ')
  const format = VALUE_FORMATS[kind]
  if (format) return [title, value !== null && format(value), previousValue !== null && `(전월 ${format(previousValue)})`].filter(Boolean).join(' ')
  if (kind !== 'closed') return detail ? `${title} (${detail})` : title
  const name = title.replace(/^거래 휴장/, '휴장').replace(/ 휴장$/, '')
  return name.startsWith('휴장') ? name : `휴장 (${name})`
}

// HOME의 주요 일정 — 서버가 준 일정표를 날짜순으로 늘어놓기만 한다. 날짜 계산과 휴장 판단은 모두 서버가 한다.
// 시각이 있는 일정은 한국 시각의 날짜에, 시각이 없는 일정은 그 국가의 날짜에 적는다.
export function homeSchedule(today: string, marketEvents: readonly MarketEvent[]): HomeEvent[] {
  const lastFullDate = shiftDate(today, FULL_DAYS - 1)
  return marketEvents
    .filter(event => !event.cancelled)
    .map(event => ({ event, date: (event.koreaTime ?? event.date).slice(0, 10), time: event.koreaTime?.slice(11, 16) ?? null }))
    .filter(({ event, date }) => (event.shownUntil ?? date) >= today)
    .sort((a, b) => a.date.localeCompare(b.date) || (a.time ?? NO_TIME_ORDER).localeCompare(b.time ?? NO_TIME_ORDER) || COUNTRY_ORDER.indexOf(a.event.country) - COUNTRY_ORDER.indexOf(b.event.country))
    .filter(({ date }, index) => date <= lastFullDate || index < FILL_ROWS)
    .map(({ event, date, time }, index, rows) => ({
      key: `${event.id}:${event.date}`,
      dateLabel: toShortDateLabel(`${date}T00:00:00`),
      isFirstOfDay: rows[index - 1]?.date !== date,
      flag: FLAGS[event.country],
      time,
      title: titleOf(event),
    }))
}

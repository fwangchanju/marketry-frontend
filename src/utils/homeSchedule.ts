import type { MarketEvent } from '@/api/marketEvents'
import { shiftDate } from './indexChange.ts'
import type { MarketFlag } from './marketFlag'

export interface HomeEvent {
  key: string
  flag: MarketFlag
  // 한국 시각 HH:mm. 하루 내내인 일정(휴장)은 null이다.
  time: string | null
  title: string
}

export interface HomeEventDay {
  // 한국 날짜(yyyy-MM-dd).
  date: string
  label: string
  events: HomeEvent[]
}

const DAY_LABELS = ['오늘', '내일', '모레'] as const
// 적힌 순서가 같은 시각 안에서의 국가 순서다.
const FLAGS: Record<MarketEvent['country'], MarketFlag> = { 한국: 'KR', 일본: 'JP', 대만: 'TW', 미국: 'US', 중국: 'CN', 유럽: 'EU' }
const COUNTRY_ORDER = Object.keys(FLAGS)
const SESSION_TITLES: Readonly<Record<string, string>> = { closed: '증시 휴장', earlyClose: '증시 조기 폐장', lateOpen: '증시 지연 개장' }

export const homeScheduleRange = (today: string) => ({ from: today, to: shiftDate(today, DAY_LABELS.length - 1) })

const titleOf = ({ kind, title, detail }: MarketEvent) => SESSION_TITLES[kind] ?? (detail ? `${title} ${detail}` : title)

// HOME의 주요 일정 — 서버가 준 일정표를 오늘부터 사흘로 나누기만 한다. 날짜 계산과 휴장 판단은 모두 서버가 한다.
// 시각이 있는 일정은 한국 시각의 날짜에, 하루 내내인 일정은 그 국가의 날짜에 적는다.
export function homeSchedule(today: string, marketEvents: readonly MarketEvent[]): HomeEventDay[] {
  return DAY_LABELS.map((label, index) => {
    const date = shiftDate(today, index)
    const events = marketEvents
      .toSorted((a, b) => COUNTRY_ORDER.indexOf(a.country) - COUNTRY_ORDER.indexOf(b.country))
      .filter(event => !event.cancelled && (event.koreaTime ?? event.date).slice(0, 10) === date)
      .map(event => ({ key: `${event.id}:${event.date}`, flag: FLAGS[event.country], time: event.koreaTime?.slice(11, 16) ?? null, title: titleOf(event) }))
      .sort((a, b) => (a.time ?? '').localeCompare(b.time ?? ''))
    return { date, label, events }
  })
}

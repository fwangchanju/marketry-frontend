import { isUsaEarlyAfterHours } from './usaEarlyClose.ts'

// 뉴욕 증시 세션. 이름은 한국 증시 세션 칩과 같다. 시각은 모두 뉴욕 현지 기준이고, 저장된 시각(snapshotTime)도 현지 시각이다.
// 장중 5분 시세가 쌓이므로 보고 있는 시각이 어느 세션인지 따라간다. 16:00 줄은 종가를 저장한 줄이라 '장 마감'다.
export type UsaSession = '프리마켓' | '정규장' | '애프터마켓' | '장 마감'

export const USA_SESSION_GUIDE: readonly { session: UsaSession; range: string }[] = [
  { session: '프리마켓', range: '04:00~09:30' },
  { session: '정규장', range: '09:30~16:00' },
  { session: '애프터마켓', range: '16:00~20:00' },
]

// 그 시각이 어느 세션인지. 16:00 종가 줄과 프리마켓 전(04:00 앞)은 '장 마감'이고, 16:00보다 뒤는 20:00 뒤에도 다음 프리마켓까지 '애프터마켓'이다
// (한국 칩이 합산·별도 선택지가 보이는 동안 애프터마켓을 유지하는 것과 같다). 조기 폐장일은 13:00 뒤부터 '애프터마켓'이다.
// 5분 시세는 그 시각 직전 5분 봉의 값이지만(2026-12-07부터), 09:30 칸만 정규장 첫 봉의 개장 직후 값이라(2026-12-08 백엔드) 한국 09:00처럼
// 정규장 첫 칸이다. 그 전 날짜의 04:00 칸(봉 시작 시각으로 저장하던 때)은 그대로 프리마켓으로 본다.
export function usaSessionAt(snapshotTime: string): UsaSession {
  const clock = snapshotTime.slice(11, 16)
  if (clock >= '04:00' && clock < '09:30') return '프리마켓'
  if (isUsaEarlyAfterHours(snapshotTime)) return '애프터마켓'
  if (clock >= '09:30' && clock < '16:00') return '정규장'
  if (clock > '16:00') return '애프터마켓'
  return '장 마감'
}

// 지수와 종목을 같은 시간대 값으로 비교할 수 있는 시각인지 — 정규장과 16:00 종가 줄만이다.
// 프리마켓의 지수 값은 전날 등락률이고 애프터의 지수는 종가에 멈춰 있다.
export function isUsaRegularSnapshot(snapshotTime: string): boolean {
  const session = usaSessionAt(snapshotTime)
  return session === '정규장' || session === '장 마감'
}

const pad = (value: number) => String(value).padStart(2, '0')

// 그 날짜의 현지 마감 16:00이 한국 시각으로 몇 시인지. 서머타임이면 05:00, 아니면 06:00이고 둘 다 다음 날이다.
export function usaCloseInKst(date: string): { time: string; nextDay: boolean } {
  const [year, month, day] = date.split('-').map(Number)
  const newYorkHourAt = (utcHour: number) => Number(new Intl.DateTimeFormat('en-US', { timeZone: 'America/New_York', hour: '2-digit', hourCycle: 'h23' }).format(new Date(Date.UTC(year, month - 1, day, utcHour))))
  const utcHour = newYorkHourAt(20) === 16 ? 20 : 21
  return { time: `${pad((utcHour + 9) % 24)}:00`, nextDay: utcHour + 9 >= 24 }
}

// 뉴욕 시각 구간("04:00~09:30")을 한국 시각 구간으로 바꾼다. 서머타임 여부는 그 날짜(기본: 오늘 뉴욕 날짜)로 정한다 — 겨울 14시간, 여름 13시간 차이.
// 세션 안내 창의 한국 시각 칸이 쓴다(2026-12-06 사용자 지시).
export function usaRangeInKst(range: string, now: Date = new Date()): string {
  const newYorkDate = new Intl.DateTimeFormat('en-CA', { timeZone: 'America/New_York' }).format(now)
  const hoursAhead = usaCloseInKst(newYorkDate).time === '05:00' ? 13 : 14
  return range.split('~').map(clock => {
    const [hour, minute] = clock.split(':').map(Number)
    return `${pad((hour + hoursAhead) % 24)}:${pad(minute)}`
  }).join('~')
}

// 새로고침 칸에 마우스를 올리면 보이는 안내. 한국·일본과 같은 양식이다. 5분 칸 값은 그 시각 직전 값이고 2분 뒤에 받아 와 약 2분 늦다(2026-12-07부터).
export function usaRefreshHelp(): string {
  return '5분마다 갱신됩니다.\n시세는 약 2분 지연됩니다.'
}

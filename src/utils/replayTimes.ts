import type { SnapshotMarket } from './markets.ts'
import { isUsaEarlyCloseDay, trimUsaEarlyClose, USA_EARLY_CLOSE } from './usaEarlyClose.ts'

// 정규장(09:00~15:30) 5분 간격 시각 목록. until이 있으면(오늘) 그 시각까지만 넣는다. 날짜는 'yyyy-MM-dd', 시각은 서버 스냅샷과 같은 'yyyy-MM-ddTHH:mm:00'.
export function regularSessionTimes(date: string, until: string | null, open = '09:00', close = '15:30', stepMinutes = 5): string[] {
  const toMinutes = (hhmm: string) => Number(hhmm.slice(0, 2)) * 60 + Number(hhmm.slice(3, 5))
  const limit = until === null ? toMinutes(close) : Math.min(toMinutes(close), toMinutes(until.slice(11, 16)))
  const pad = (value: number) => String(value).padStart(2, '0')
  const times: string[] = []
  for (let minutes = toMinutes(open); minutes <= limit; minutes += stepMinutes) {
    times.push(`${date}T${pad(Math.floor(minutes / 60))}:${pad(minutes % 60)}:00`)
  }
  return times
}

// 한국 하루 재생의 시각. 마지막 칸은 마감 가격이 모두 들어온 15:35 저장분을 쓴다(15:30 저장분은 일부 종목이 마감 전 가격이다).
// 시계에는 15:30으로 보인다(koreaClockTime). 오늘 15:35 저장분이 아직 없으면 15:30까지만 넣는다.
// 지연 개장일(수능 10:00~16:30, 새해 첫 거래일 10:00~15:30)은 그날 여닫는 시각을 받아 같은 규칙으로 만든다.
export function koreaReplayTimes(date: string, until: string | null, open = '09:00', close = '15:30'): string[] {
  const times = regularSessionTimes(date, until, open, close)
  const closeSaved = `${close.slice(0, 3)}${String(Number(close.slice(3)) + 5).padStart(2, '0')}`
  const isCloseSaved = until === null || until.slice(11, 16) >= closeSaved
  return isCloseSaved ? [...times.slice(0, -1), `${date}T${closeSaved}:00`] : times
}

// 일본·대만·미국 하루 재생의 정규장 구간(그 나라 시각, 서버가 저장하는 시각과 같다).
// 일본은 점심 휴장(11:30~12:30)을 건너뛴다. 저장은 늦게 도착한 값 때문에 09:10~11:35, 12:35~15:25와 종가 15:30으로 쌓인다.
// 대만은 5분 칸이 끝난 시각으로 09:05~13:30이 쌓인다.
// 미국은 정규장 09:30~16:00만 재생한다(프리·애프터 제외, 2026-12-17 사용자 결정).
type ReplaySession = { open: string; close: string; windows: readonly (readonly [string, string])[] }
const SNAPSHOT_REPLAY_SESSIONS: Record<SnapshotMarket, ReplaySession> = {
  JAPAN: { open: '09:00', close: '15:30', windows: [['09:10', '11:35'], ['12:35', '15:30']] },
  TAIWAN: { open: '09:00', close: '13:30', windows: [['09:05', '13:30']] },
  USA: { open: '09:30', close: '16:00', windows: [['09:30', '16:00']] },
}

export const snapshotCloseTime = (market: SnapshotMarket) => SNAPSHOT_REPLAY_SESSIONS[market].close

export function hasSnapshotReplay(market: string): market is SnapshotMarket {
  return market in SNAPSHOT_REPLAY_SESSIONS
}

// 그날 저장된 시각 중 정규장 시각만 차례로 고른다. 빠진 시각은 건너뛴다. 미국 조기 폐장일은 13:00까지다.
export function snapshotReplayTimes(market: SnapshotMarket, snapshotTimes: readonly string[], date: string): string[] {
  const { open, close } = SNAPSHOT_REPLAY_SESSIONS[market]
  const times = snapshotTimes
    .filter(time => time.slice(0, 10) === date && time.slice(11, 16) >= open && time.slice(11, 16) <= close)
    .sort()
  return market === 'USA' ? trimUsaEarlyClose(times) : times
}

// 막대 전체 칸 수. 마감 시각까지 쌓인 날은 쌓인 칸 수 그대로, 아직 쌓이는 중인 날(오늘)은 하루 전체 칸 수다.
export function snapshotReplaySlotCount(market: SnapshotMarket, times: readonly string[]): number {
  const session = SNAPSHOT_REPLAY_SESSIONS[market]
  const last = times.at(-1)
  if (last === undefined || last.slice(11, 16) >= session.close) return times.length
  if (market === 'USA' && isUsaEarlyCloseDay(last)) return Math.max(regularSessionTimes(last.slice(0, 10), null, session.open, USA_EARLY_CLOSE).length, times.length)
  const full = session.windows.reduce((sum, [from, to]) => sum + regularSessionTimes(last.slice(0, 10), null, from, to).length, 0)
  return Math.max(full, times.length)
}

import { isJapanMarketClosed } from './japanMarketCalendar.ts'

// 도쿄 거래소 세션. 판정은 한국과 따로 한다. 이름은 한국어로 오전장·점심 휴장·오후장·장 마감(2026-12-06 사용자 결정).
// 시차가 없어 한국 시각과 같다. 안내 창에는 한국·미국처럼 장 마감 줄을 두지 않는다.
export type JapanSession = '오전장' | '점심 휴장' | '오후장' | '장 마감'

export const JAPAN_SESSION_GUIDE: readonly { session: JapanSession; range: string }[] = [
  { session: '오전장', range: '09:00~11:30' },
  { session: '점심 휴장', range: '11:30~12:30' },
  { session: '오후장', range: '12:30~15:30' },
]

// 그 시각이 어느 세션인지 — 장이 열려 있지 않은 시각은 모두 장 마감다.
export function japanSessionAt(snapshotTime: string): JapanSession {
  if (isJapanMarketClosed(snapshotTime.slice(0, 10))) return '장 마감'
  const clock = snapshotTime.slice(11, 16)
  if (clock >= '09:00' && clock < '11:30') return '오전장'
  if (clock >= '11:30' && clock < '12:30') return '점심 휴장'
  if (clock >= '12:30' && clock < '15:30') return '오후장'
  return '장 마감'
}

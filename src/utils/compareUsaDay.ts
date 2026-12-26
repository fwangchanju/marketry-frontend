import { isUsaEarlyAfterHours } from './usaEarlyClose.ts'

// COMPARE에서 아시아 장과 나란히 놓을 미국 장(뉴욕 현지 날짜·시각).
// - previous: 아시아 장이 열리기 전에 끝난 가장 최근 미국 장. 미국 장은 한국 시간으로 다음 날 새벽에 끝나므로 기준 날짜보다 앞선 날이다(주말·휴일도 같은 규칙).
// - same: 기준 날짜와 같은 날짜의 미국 장. 아시아 장이 끝난 뒤 열린다.
export type UsaLead = 'previous' | 'same'

const OPEN = '09:30'
const CLOSE = '16:00'
const isRegular = (time: string) => time.slice(11, 16) >= OPEN && time.slice(11, 16) <= CLOSE && !isUsaEarlyAfterHours(time)

// time이 null이면 최신 시세(지금 정규장이 열려 있다)를 쓴다. 그 장의 정규장 시세가 없으면(휴장, 개장 전) 통째로 null이다.
// 프리마켓·애프터마켓 시세는 쓰지 않는다.
export function usaCompareDay(times: readonly string[], liveTime: string | null, asiaDate: string, lead: UsaLead): { time: string | null } | null {
  const regular = times.filter(isRegular)
  if (liveTime !== null && isRegular(liveTime)) regular.push(liveTime)
  let picked: string | null = null
  for (const time of regular) {
    const date = time.slice(0, 10)
    if (lead === 'same' ? date !== asiaDate : date >= asiaDate) continue
    if (picked === null || time > picked) picked = time
  }
  if (picked === null) return null
  return { time: picked === liveTime ? null : picked }
}

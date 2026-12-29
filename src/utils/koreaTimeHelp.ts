import type { SnapshotMarket } from './markets.ts'
import { usaCloseInKst } from './usaMarketSession.ts'

// 그 시장 현지 시각이 한국보다 몇 시간 늦은지. 미국은 서머타임이면 13시간, 아니면 14시간이다. 일본은 시차가 없다.
function hoursBehindKorea(market: SnapshotMarket, date: string): number {
  if (market === 'JAPAN') return 0
  if (market === 'TAIWAN') return 1
  return usaCloseInKst(date).time === '05:00' ? 13 : 14
}

// 시계 툴팁에 넣는 한국 시각 한 줄("한국 12:00", 세션 안내 창과 같은 표기와 회색, ~~는 HoverHintLayer의 회색 표시). 시차가 없으면 null이다(2026-12-29 사용자 결정).
export function koreaTimeHelp(market: SnapshotMarket, localTime: string | null): string | null {
  if (localTime === null) return null
  const behind = hoursBehindKorea(market, localTime.slice(0, 10))
  if (behind === 0) return null
  const hour = Number(localTime.slice(11, 13)) + behind
  return `~~한국 ${String(hour % 24).padStart(2, '0')}:${localTime.slice(14, 16)}~~`
}

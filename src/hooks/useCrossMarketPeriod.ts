import { keepCloseRows, resolveRangeStartSnapshot, resolveSnapshotOnOrBefore, snapshotTimesAsDays } from '@/utils/snapshotPick'
import { SNAPSHOT_CLOSE_CLOCK } from '@/utils/snapshotCloseClock'
import { useDateSelection, type SnapshotPick } from './useDateSelection'
import type { SnapshotMarket } from '@/utils/markets'

// 일본·미국 지도와 그래프의 날짜·기간. 한국 지도·SUMMARY와 같은 저장소를 쓰므로 시장을 옮겨도 고른 기간이 이어진다.
// 저장소의 날짜가 이 시장의 종가 목록에 없으면 이전 거래일 종가로 옮긴다. 목록을 받기 전에는 isResolving이 true다.
// 반환값 selectedTime·rangeStart는 null이면 실시간(또는 기간이 없음)이다.
export function useCrossMarketPeriod(market: SnapshotMarket, times: readonly string[] | undefined) {
  const { pinned, range, setSelection } = useDateSelection()

  const closeDays = () => snapshotTimesAsDays(keepCloseRows(times ?? [], SNAPSHOT_CLOSE_CLOCK[market]))
  const resolve = (pick: SnapshotPick | null): string | null | undefined => {
    if (pick === null) return null
    if (pick.market === market) return pick.snapshotTime
    if (times === undefined) return undefined
    return resolveSnapshotOnOrBefore(closeDays(), pick.snapshotTime.slice(0, 10)) ?? null
  }

  const pinnedTime = resolve(pinned)
  // 기간 시작일은 휴장일이면 이후 거래일로 옮긴다(종료일은 이전 거래일). 이후 거래일이 종료일보다 뒤면 이전 거래일을 쓴다.
  const resolveRangeStart = (pick: SnapshotPick | null): string | null | undefined => {
    if (pick === null || pick.market === market) return resolve(pick)
    if (times === undefined) return undefined
    return resolveRangeStartSnapshot(closeDays(), pick.snapshotTime.slice(0, 10), pinnedTime?.slice(0, 10) ?? null) ?? null
  }
  const rangeTime = resolveRangeStart(range)
  const selectedTime = pinnedTime ?? null
  // 끝 날짜가 실시간으로 떨어지면 기간도 함께 푼다(시작만 남은 기간은 보여 주지 않는다).
  const rangeStart = selectedTime === null ? null : (rangeTime ?? null)
  const isResolving = (pinned !== null && pinnedTime === undefined) || (range !== null && rangeTime === undefined)

  const select = (time: string | null) => setSelection(time === null ? null : { market, snapshotTime: time }, null)
  const selectRange = (start: string, end: string) => setSelection({ market, snapshotTime: end }, { market, snapshotTime: start })

  return { selectedTime, rangeStart, isResolving, select, selectRange }
}

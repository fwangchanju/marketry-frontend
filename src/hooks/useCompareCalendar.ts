import { useSnapshotDays } from '@/hooks/useHeatmap'
import { useMarketSnapshotTimes } from '@/markets/useMarketQuotes'
import { compareOpenDays } from '@/utils/compareCalendar'
import { SNAPSHOT_CLOSE_CLOCK } from '@/utils/snapshotCloseClock'

// COMPARE 달력이 쓰는 조회. 거래일 기준은 compareCalendar.ts에 있다.
function useOtherMarketTimes(enabled: boolean) {
  const queries = [useMarketSnapshotTimes('JAPAN', enabled), useMarketSnapshotTimes('TAIWAN', enabled), useMarketSnapshotTimes('USA', enabled)]
  const [japan, taiwan, usa] = queries.map(query => query.data)
  return { queries, times: japan && taiwan && usa ? { japan, taiwan, usa } : undefined }
}

export function useCompareCalendarDays(month: string, options: { enabled: boolean; retry?: number | false }) {
  const korea = useSnapshotDays('ALL_STOCK', month, options)
  const { queries, times } = useOtherMarketTimes(options.enabled)
  const all = [korea, ...queries]
  const data = korea.data && times
    ? compareOpenDays(month, korea.data, [
        { times: times.japan, closeClock: SNAPSHOT_CLOSE_CLOCK.JAPAN },
        { times: times.taiwan, closeClock: SNAPSHOT_CLOSE_CLOCK.TAIWAN },
        { times: times.usa, closeClock: SNAPSHOT_CLOSE_CLOCK.USA },
      ])
    : undefined
  return {
    data,
    isLoading: all.some(query => query.isLoading),
    isError: all.some(query => query.isError),
    isSuccess: data !== undefined,
    // 실패한 조회만 다시 받는다.
    refetch: () => Promise.all(all.filter(query => query.isError).map(query => query.refetch())),
  }
}

// from(포함하지 않음)부터 to(포함)까지의 거래일 수. 한국의 전체 날짜 목록은 달마다 따로 받아야 해서 나머지 세 국가의 날짜로 센다.
// 한국만 열린 날은 2020년부터 2023-01-02 하루뿐이다.
export function useCompareCalendarGap(from: string | null, to: string | null, enabled: boolean): number | undefined {
  const { times } = useOtherMarketTimes(enabled && from !== null && to !== null)
  if (!enabled || !times || from === null || to === null) return undefined
  const dates = new Set(Object.values(times).flatMap(list => list.map(time => time.slice(0, 10))))
  return [...dates].filter(date => date > from && date <= to).length
}

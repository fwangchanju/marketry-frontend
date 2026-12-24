import { koreaClockTime } from '@/utils/koreaClockTime'
import { useMarketTradingSchedule } from './useMarketTradingSchedule'

// 한국 화면에서 저장된 시각을 시계에 보일 시각으로 바꾼다. 규칙과 이유는 koreaClockTime에 있다.
export function useKoreaClockTime() {
  const { schedule } = useMarketTradingSchedule()
  return (snapshotTime: string, afterHoursStart?: string | null) => koreaClockTime(snapshotTime, afterHoursStart, schedule)
}

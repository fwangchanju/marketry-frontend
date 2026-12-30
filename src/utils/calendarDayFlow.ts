// 서버는 최근 5거래일만 5분 시세를 남긴다. 연휴가 끼어도 이 날수보다 오래된 날에는 없으므로 묻지 않는다.
const FLOW_LOOKBACK_DAYS = 16

// 그 날짜에 하루 선이 있을 수 있는지. 있을 수 있는 날은 실제로 받아 보고 정한다.
export function mayHaveDayFlow(date: string, latestDate: string | null): boolean {
  return latestDate !== null && (Date.parse(latestDate) - Date.parse(date)) / 86_400_000 <= FLOW_LOOKBACK_DAYS
}

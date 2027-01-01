// 배너 순환 계산. 서버(BannerCampaignService.rotationIndex)와 같은 식이라 모두 같은 시각에 같은 배너를 본다.
const LIST_REFRESH_MS = 60_000
const CLOCK_TOLERANCE_MS = 2_000

/** 방문자 시계가 서버와 많이 다르면 그 차이를, 응답이 오가는 시간만큼의 작은 차이면 0을 준다. */
export function clockOffset(serverTimeMillis: number, receivedAt: number) {
  const offset = serverTimeMillis - receivedAt
  return Math.abs(offset) > CLOCK_TOLERANCE_MS ? offset : 0
}

export function rotationIndex(serverNow: number, intervalSeconds: number, count: number) {
  return Math.floor(serverNow / (intervalSeconds * 1_000)) % count
}

export function untilNextRotation(serverNow: number, intervalSeconds: number) {
  const interval = intervalSeconds * 1_000
  return interval - (serverNow % interval)
}

/** 목록은 1분마다, 그 전에 시작하거나 끝나는 배너가 있으면 그 시각에 다시 받는다. */
export function untilListRefresh(serverNow: number, nextChangeAtMillis: number | null) {
  if (nextChangeAtMillis === null) return LIST_REFRESH_MS
  const untilChange = nextChangeAtMillis - serverNow
  return untilChange > 0 ? Math.min(LIST_REFRESH_MS, untilChange + 250) : 1_000
}

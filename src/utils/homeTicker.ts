// HOME 전광판 — 지도 아래에 그룹과 대표 종목을 세 줄씩 보이고 다음 묶음으로 넘어간다(2027-01-02 사용자 결정).
export const TICKER_ROW_COUNT = 3

// turn번째로 보일 줄. 강한 그룹부터이고, 마지막 묶음은 앞 그룹과 겹쳐서라도 늘 세 줄을 채운다. 국가마다 그룹 수가 달라 저마다 처음으로 돌아간다.
export function tickerRows<T extends { changeRate: number }>(groups: readonly T[], turn: number): T[] {
  const sorted = groups.toSorted((a, b) => b.changeRate - a.changeRate)
  const pageCount = Math.max(1, Math.ceil(sorted.length / TICKER_ROW_COUNT))
  const start = Math.max(0, Math.min((turn % pageCount) * TICKER_ROW_COUNT, sorted.length - TICKER_ROW_COUNT))
  return sorted.slice(start, start + TICKER_ROW_COUNT)
}

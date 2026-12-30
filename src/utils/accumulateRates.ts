// 하루 등락률(%)을 이어 붙인 누적 등락률. 첫 값은 기준인 0이고, 그 뒤로 거래일마다 하나씩이다.
// 하루라도 값이 없으면 누적이 틀리므로 null이다. CALENDAR의 월간 순위와 TREND의 선이 같이 쓴다.
export function accumulateRates(rates: readonly (number | null | undefined)[]): number[] | null {
  const values = [0]
  let growth = 1
  for (const rate of rates) {
    if (rate === null || rate === undefined) return null
    growth *= 1 + rate / 100
    values.push((growth - 1) * 100)
  }
  return values
}

// 마지막 날까지의 누적 등락률.
export function totalRate(rates: readonly (number | null | undefined)[]): number | null {
  const values = accumulateRates(rates)
  return values && values[values.length - 1]
}

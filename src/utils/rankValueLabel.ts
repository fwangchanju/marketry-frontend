// 막대 옆 숫자. 단위는 제목에 적으므로 붙이지 않는다.
export function toValueLabel(value: number, decimalPlaces: number): string {
  const sign = value > 0 ? '+' : ''
  return `${sign}${value.toFixed(decimalPlaces)}`
}

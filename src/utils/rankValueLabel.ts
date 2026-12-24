// 막대 옆 숫자의 부호와 값. 단위는 RankBarTrack이 붙이고, 텔레그램 캡션용 값(data-capture-row)에는 붙이지 않는다.
export function toValueLabel(value: number, decimalPlaces: number): string {
  const sign = value > 0 ? '+' : ''
  return `${sign}${value.toFixed(decimalPlaces)}`
}

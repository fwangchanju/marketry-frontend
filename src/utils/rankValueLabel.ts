// 화면에 적히는 자릿수로 반올림한 등락률. 0에 가까운 하락이 -0.0이 되지 않게 0으로 맞춘다.
export const shownRate = (value: number, decimalPlaces: number): number => Number(value.toFixed(decimalPlaces)) || 0

// 막대 옆 숫자의 부호와 값. 단위는 부르는 쪽이 붙인다. 0.0으로 적히는 값에는 부호를 붙이지 않는다(2026-12-30 사용자 결정).
export function toValueLabel(value: number, decimalPlaces: number): string {
  const shown = shownRate(value, decimalPlaces)
  return `${shown > 0 ? '+' : ''}${shown.toFixed(decimalPlaces)}`
}

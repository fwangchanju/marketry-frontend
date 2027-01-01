// 설정값 둘이 같은지 본다. 태그처럼 이름표로 적은 값은 적힌 순서가 달라도 같은 값이다(떼었다가 다시 붙이면 순서만 바뀐다).
const inKeyOrder = (_: string, value: unknown) =>
  value !== null && typeof value === 'object' && !Array.isArray(value)
    ? Object.fromEntries(Object.entries(value).sort(([a], [b]) => (a < b ? -1 : a > b ? 1 : 0)))
    : value

export function isSameValue(a: unknown, b: unknown): boolean {
  return Object.is(a, b) || JSON.stringify(a, inKeyOrder) === JSON.stringify(b, inKeyOrder)
}

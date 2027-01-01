// 날짜 글자 — STATS의 일별 막대그래프가 같이 쓴다(7일 이하는 월/일, 20일까지는 일만, 31일까지는 하루 건너, 그보다 많으면 눈금 간격마다 월/일).
export function dailyChartDateLabel(date: string, index: number, total: number) {
  const monthDay = `${date.slice(5, 7)}/${date.slice(8, 10)}`
  const day = Number(date.slice(8, 10))
  if (total <= 7) return monthDay
  if (total <= 20) return String(day)
  if (total <= 31) return (total - 1 - index) % 2 === 0 ? String(day) : ''
  const step = Math.ceil(total / 6)
  return (total - 1 - index) % step === 0 ? monthDay : ''
}

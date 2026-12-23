
export function trendMonths(startDate: string, endDate: string): string[] {
  const months: string[] = []
  const cursor = new Date(`${startDate.slice(0, 7)}-01T00:00:00Z`)
  const endMonth = endDate.slice(0, 7)
  while (cursor.toISOString().slice(0, 7) <= endMonth) {
    months.push(cursor.toISOString().slice(0, 7))
    cursor.setUTCMonth(cursor.getUTCMonth() + 1)
  }
  return months
}

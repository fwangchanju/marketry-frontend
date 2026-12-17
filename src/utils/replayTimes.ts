// 정규장(09:00~15:30) 5분 간격 시각 목록. until이 있으면(오늘) 그 시각까지만 넣는다. 날짜는 'yyyy-MM-dd', 시각은 서버 스냅샷과 같은 'yyyy-MM-ddTHH:mm:00'.
export function regularSessionTimes(date: string, until: string | null, open = '09:00', close = '15:30', stepMinutes = 5): string[] {
  const toMinutes = (hhmm: string) => Number(hhmm.slice(0, 2)) * 60 + Number(hhmm.slice(3, 5))
  const limit = until === null ? toMinutes(close) : Math.min(toMinutes(close), toMinutes(until.slice(11, 16)))
  const pad = (value: number) => String(value).padStart(2, '0')
  const times: string[] = []
  for (let minutes = toMinutes(open); minutes <= limit; minutes += stepMinutes) {
    times.push(`${date}T${pad(Math.floor(minutes / 60))}:${pad(minutes % 60)}:00`)
  }
  return times
}

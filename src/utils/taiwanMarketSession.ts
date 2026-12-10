// 대만 증시 세션. 시각은 타이베이 현지 기준이고 저장된 시각(snapshotTime)도 현지 시각이다. 한국보다 1시간 늦다(서머타임 없음).
export type TaiwanSession = '정규장' | '장 마감'

export const TAIWAN_SESSION_GUIDE: readonly { session: TaiwanSession; range: string }[] = [
  { session: '정규장', range: '09:00~13:30' },
]

export function taiwanSessionAt(snapshotTime: string): TaiwanSession {
  const clock = snapshotTime.slice(11, 16)
  return clock >= '09:00' && clock < '13:30' ? '정규장' : '장 마감'
}

// 타이베이 시각 구간을 한국 시각 구간으로 바꾼다("09:00~13:30" → "10:00~14:30").
export const taiwanRangeInKst = (range: string) => range.replace(/(\d{2}):/g, (_, hour: string) => `${String((Number(hour) + 1) % 24).padStart(2, '0')}:`)

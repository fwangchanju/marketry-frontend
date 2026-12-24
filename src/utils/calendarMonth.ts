// 달력(시세 날짜·배너 게시 일정)이 같이 쓰는 달 계산.
export interface ShownMonth {
  year: number
  monthIndex: number
}

export const WEEKDAY_LABELS = ['일', '월', '화', '수', '목', '금', '토']

export const toShownMonth = (isoDate: string): ShownMonth => ({
  year: Number(isoDate.slice(0, 4)),
  monthIndex: Number(isoDate.slice(5, 7)) - 1,
})

export const toMonthKey = ({ year, monthIndex }: ShownMonth) => `${year}-${String(monthIndex + 1).padStart(2, '0')}`

export const addMonths = (month: ShownMonth, delta: number): ShownMonth => {
  const moved = new Date(month.year, month.monthIndex + delta, 1)
  return { year: moved.getFullYear(), monthIndex: moved.getMonth() }
}

// 한 달의 날짜 칸. 모든 달을 6주(42칸)로 고정해 달을 옮겨도 팝업 높이가 흔들리지 않게 한다. 빈칸은 null이다.
export function monthCells(month: ShownMonth) {
  const firstWeekday = new Date(month.year, month.monthIndex, 1).getDay()
  const daysInMonth = new Date(month.year, month.monthIndex + 1, 0).getDate()
  const cells = Array.from({ length: 42 }, (_, index) => {
    const day = index - firstWeekday + 1
    return day >= 1 && day <= daysInMonth ? day : null
  })
  return { firstWeekday, daysInMonth, cells }
}

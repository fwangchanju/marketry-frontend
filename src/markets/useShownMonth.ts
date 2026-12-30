import { useState } from 'react'

// CALENDAR와 TREND가 함께 보는 달(2026-12-30 사용자 결정). 한쪽에서 바꾸면 다른 쪽도 그 달로 열린다. 국가를 바꿔도 그대로이고, 새로고침하면 최근 달로 돌아온다. 최근 달은 null이다.
let lastMonth: string | null = null

export function useShownMonth() {
  const [month, setMonth] = useState(lastMonth)
  const selectMonth = (next: string | null) => {
    lastMonth = next
    setMonth(next)
  }
  return [month, selectMonth] as const
}

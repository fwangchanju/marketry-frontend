import type { RateDirection } from '@/utils/leadingGroups'

// MOBILE CALENDAR에서 보던 쪽과 보기. 국가나 페이지를 바꿔도 그대로이고, 새로고침하면 상승·달력으로 돌아온다.
export const lastCalendarView: { direction: RateDirection; isRanking: boolean } = { direction: 'up', isRanking: false }

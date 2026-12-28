// 봇 접속 칸의 묶음 — 서버가 남기는 로봇 이름(google·naver·daum·bing·headless, 그 밖은 걸린 낱말)을 화면 묶음으로 바꾼다(2026-12-06).
// yeti·daumoa는 12/06 전에 남던 이름이다. 그때 구글은 다른 로봇과 함께 bot으로 남아 기타로 묶인다.
// 색은 headless(어두운 --brand-surface)와 헷갈리지 않게 구글은 --brand, 네이버·다음은 흰색 쪽으로 밝힌 --brand, 빙은 어둡게 섞은 --brand로 둔다.
// 순서는 범례·그날 숫자의 순서다. 가장 많은 headless를 맨 앞에 둔다(2026-12-06 사용자 지시). 막대는 이 순서로 아래부터 쌓는다.
export const BOT_GROUPS = [
  { key: 'headless', label: '헤드리스', color: 'var(--brand-surface)' },
  { key: 'google', label: '구글', color: 'var(--brand)' },
  { key: 'naver', label: '네이버', color: 'color-mix(in srgb, var(--brand) 50%, var(--ui-white))' },
  { key: 'daum', label: '다음', color: 'color-mix(in srgb, var(--brand) 20%, var(--ui-white))' },
  { key: 'bing', label: '빙', color: 'color-mix(in srgb, var(--brand) 45%, var(--ui-background))' },
  // 관리자가 쓰는 AI 비서(주소의 utm_source가 muse·pickle·ai-이름). 관리자 전용 색을 쓴다(2026-12-28 사용자 결정).
  { key: 'adminAi', label: '관리자 AI', color: 'var(--admin-only)' },
  { key: 'other', label: '기타', color: 'var(--ui-muted)' },
] as const
export type BotGroupKey = (typeof BOT_GROUPS)[number]['key']
export type BotDay = { date: string; counts: Partial<Record<BotGroupKey, number>> }

const NAME_TO_GROUP: Record<string, BotGroupKey> = { google: 'google', naver: 'naver', yeti: 'naver', daum: 'daum', daumoa: 'daum', bing: 'bing', headless: 'headless', 'admin-ai': 'adminAi' }

export const botGroupOf = (name: string): BotGroupKey => NAME_TO_GROUP[name] ?? 'other'

// 날짜별 합(byDay, 날짜가 빠짐없이 온다)과 날짜·이름별 합(byDayName)을 막대 자료로 합친다.
// byDayName이 없는 옛 서버 응답이면 headless만 나누고 나머지는 기타로 둔다.
export function botDays(byDay: { date: string; visits: number; headless: number }[], byDayName: { date: string; name: string; visits: number }[]): BotDay[] {
  return byDay.map(day => {
    const named = byDayName.filter(row => row.date === day.date)
    if (!named.length) return { date: day.date, counts: { headless: day.headless, other: day.visits - day.headless } }
    const counts: Partial<Record<BotGroupKey, number>> = {}
    for (const row of named) counts[botGroupOf(row.name)] = (counts[botGroupOf(row.name)] ?? 0) + row.visits
    return { date: day.date, counts }
  })
}

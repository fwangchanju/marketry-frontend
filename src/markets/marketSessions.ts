import { accentColor } from '@/utils/accentPalette'
import { JAPAN_SESSION_GUIDE } from '@/utils/japanMarketSession'
import { USA_SESSION_GUIDE, usaRangeInKst } from '@/utils/usaMarketSession'
import { TAIWAN_SESSION_GUIDE, taiwanRangeInKst } from '@/utils/taiwanMarketSession'
import type { SnapshotMarket } from '@/utils/markets'

type SessionDefinition = {
  label: string
  guide: readonly { session: string; range: string }[]
  // 시간이 현지 기준인 시장(미국)은 한국 시각 칸을 하나 더 둔다. 그 칸의 값을 만든다.
  koreaRange?: (range: string) => string
  dotColors: Readonly<Record<string, string>>
}

// 시장마다 다른 세션 이름·시간표·색. 시장이 빠지면 빌드가 실패한다.
export const MARKET_SESSIONS: Readonly<Record<SnapshotMarket, SessionDefinition>> = {
  JAPAN: {
    label: '일본 증시 세션 안내',
    guide: JAPAN_SESSION_GUIDE,
    dotColors: { '오전장': 'var(--brand)', '점심 휴장': accentColor('선명한 주황'), '오후장': 'var(--brand)', '장 마감': accentColor('연회색') },
  },
  USA: {
    label: '미국 증시 세션 안내',
    guide: USA_SESSION_GUIDE,
    koreaRange: range => usaRangeInKst(range),
    dotColors: { '프리마켓': 'var(--sub-yellow)', '정규장': 'var(--brand)', '애프터마켓': 'var(--sub-purple)', '장 마감': accentColor('연회색') },
  },
  TAIWAN: {
    label: '대만 증시 세션 안내',
    guide: TAIWAN_SESSION_GUIDE,
    koreaRange: taiwanRangeInKst,
    dotColors: { '정규장': 'var(--brand)', '장 마감': accentColor('연회색') },
  },
}

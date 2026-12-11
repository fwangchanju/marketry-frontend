import { useLocation } from 'react-router-dom'
import { useSession } from '@/hooks/useSession'
import { frameBadgeSurface } from '@/utils/frameBadge'
import { exchangeNameOf } from '@/utils/markets'
import { TAXONOMY_NAMES, type TaxonomyKey } from '@/utils/taxonomyNames'

// 상단 오른쪽 분류 배지 — 지도·그룹·커스텀 페이지가 같은 모양을 쓰고, 높이는 왼쪽 제목 배지·칩(툴바에서 기본 26.25px)과 같다. 왼쪽 밝은 칸이 지금 보는 분류, 오른쪽 짙은 칸이 "모드"다("MARKETRY 분류"처럼 읽힌다).
// 내 분류는 이름 대신 내 닉네임을 보여 준다(닉네임이 없으면 '내 분류'). "모드"를 오른쪽 끝에 고정해서, 이름이 길면 배지가 왼쪽으로 늘어나다가 이름 끝을 줄인다.
export default function TaxonomyBadge({ taxonomy, strongIndustryColor }: { taxonomy: TaxonomyKey; strongIndustryColor?: string }) {
  const { data: session } = useSession()
  const { pathname } = useLocation()
  const isExchange = taxonomy === 'KRX' || taxonomy === 'NXT'
  const title = isExchange ? exchangeNameOf(pathname) : taxonomy === 'MINE' ? session?.nickname || TAXONOMY_NAMES.MINE.title : TAXONOMY_NAMES[taxonomy].title
  const accent = isExchange ? 'var(--exchange-accent)' : taxonomy === 'MINE' ? strongIndustryColor ?? '#fff59d' : 'var(--brand)'
  const surface = frameBadgeSurface(taxonomy, strongIndustryColor)
  return (
    // 그룹·커스텀의 body에 적용된 tabular-nums를 상속하지 않아 페이지마다 이름 폭이 달라지지 않게 한다.
    <span className="flex min-w-0 items-center justify-end normal-nums">
      <span className="toolbar-badge flex h-6 min-w-0 overflow-hidden rounded-none">
        <span style={{ backgroundColor: accent }} className="flex min-w-0 items-center px-1.5 text-base font-semibold text-ui-background">
          <span className="truncate">{title}</span>
        </span>
        <span style={{ backgroundColor: surface }} className="flex shrink-0 items-center whitespace-nowrap px-1.5 text-[14px] font-semibold text-ui-white">모드</span>
      </span>
    </span>
  )
}

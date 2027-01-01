import { Fragment } from 'react'
import { ChevronRightIcon } from '@/components/icons/AppIcons'

export interface PathCrumb {
  key: string
  label: string
  // 있으면 눌러서 돌아가는 버튼, 없으면 현재 위치(마지막) 또는 정적 이름(캡처 화면).
  onClick?: () => void
  // 마지막 현재 위치.
  current?: boolean
  // 이름에 청록 칸을 계속 켜 둔다 — CHART 설정창에서 고른 단계(2027-01-01 사용자 결정).
  highlighted?: boolean
}

const LINK_CLASS = 'h-[22px] shrink-0 cursor-pointer rounded border-0 transition-colors'

// 종목·그룹 지도, 차트, MOBILE 그래프가 함께 쓰는 상단 경로 줄. 지나온 단계는 회색, 마지막 이름만 흰색 굵게 그리고
// 이름 사이에 얇은 ›를 둔다(2026-12-24 사용자 결정 — 맨 앞 흰 막대, 이름마다 붙던 돌아가기 화살표, 강조색, 돌아가기 툴팁을 뺐다).
// variant만 바꿔서 PC(마우스 올림)와 MOBILE(누름) 양식을 쓰고, zoom·가로 이동 래퍼는 화면 배치에 따라 호출부에 둔다.
export default function PathBar({
  crumbs,
  variant = 'inline',
  ariaLabel = '그룹 이동 경로',
  currentAria,
}: {
  crumbs: PathCrumb[]
  variant?: 'inline' | 'mobile'
  ariaLabel?: string
  currentAria?: 'page' | 'location'
}) {
  const mobile = variant === 'mobile'
  return (
    <nav
      aria-label={ariaLabel}
      className={mobile
        ? 'flex h-[32px] items-center overflow-x-auto whitespace-nowrap text-[16px] leading-none'
        : 'flex h-7 w-full shrink-0 items-center truncate bg-ui-background/70 pl-2 text-lg leading-none'}
    >
      {crumbs.map((crumb, index) => {
        // 칸은 글자보다 양옆 6px 넓고, 그만큼 바깥으로 당겨 글자 자리는 4px 여백일 때와 같다.
        const chip = `${mobile ? 'px-1' : '-mx-0.5 px-1.5'} ${crumb.highlighted ? 'bg-brand-surface !text-ui-white' : 'bg-transparent'}`
        const tone = index === crumbs.length - 1 ? 'font-bold text-ui-white' : 'font-medium text-ui-muted'
        return (
          <Fragment key={crumb.key}>
            {index > 0 && <ChevronRightIcon aria-hidden="true" className="mx-px h-4 w-4 shrink-0 text-ui-control-hover" />}
            {crumb.onClick ? (
              <button
                type="button"
                onClick={crumb.onClick}
                data-capture-plain={index === crumbs.length - 1 ? 'ui-white' : 'ui-muted'}
                style={{ fontFamily: 'inherit' }}
                className={`${LINK_CLASS} ${chip} ${tone} ${mobile ? 'active:bg-ui-white/15 active:text-ui-white' : 'hover:bg-ui-white/35 hover:text-ui-white'}`}
              >
                {crumb.label}
              </button>
            ) : (
              <span aria-current={crumb.current ? currentAria : undefined} className={`shrink-0 px-1 ${tone}`}>{crumb.label}</span>
            )}
          </Fragment>
        )
      })}
    </nav>
  )
}

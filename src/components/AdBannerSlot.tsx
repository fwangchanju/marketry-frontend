import { useLayoutEffect, useState, type ReactNode } from 'react'

// 상단 배너 자리 — 로고와 오른쪽 프로필·아이콘 줄 사이의 빈 곳에 겹쳐 놓는다. 상단 바 높이는 키우지 않는다.
// 화면 맨 위에 붙이고, 가능하면 화면 가운데에 둔다(설정창이 왼쪽·오른쪽 어디에 있든 같은 자리).
// 프로필과 아이콘 줄의 시작은 화면에서 실제로 재서 쓴다. 배너 크기를 바꿀 때는 아래 값과 noticeBannerMetrics를 같이 고친다.
const BANNER_WIDTH = 728
const BANNER_HEIGHT = 90
// 배너와 로고 글자·프로필 묶음 사이의 최소 간격.
const GAP = 16
// 배너가 왼쪽으로 밀려 갈 수 있는 끝 — 상단 로고의 이름·슬로건 시작점이자 메인 영역 툴바 첫 배지의 왼쪽 끝(84px).
// 배너가 이 안쪽까지 오면 로고 글자는 숨는다(MarketryLogo). 2026-12-06 사용자 지시.
const BANNER_MIN_LEFT = 84
// 상단 로고의 이름·슬로건 오른쪽 끝(13rem 로고 기준 약 198px). 배너는 먼저 오른쪽으로 비켜서 이 글자를 가리지 않게 하고(2026-12-06 사용자 결정),
// 오른쪽에도 자리가 없을 때만 글자를 덮고 왼쪽으로 밀린다. 덮는 동안 <html>에 표시를 달아 로고 글자를 숨긴다.
const LOGO_TEXT_RIGHT = 198
const LOGO_TEXT_COVERED_ATTRIBUTE = 'data-logo-text-covered'
// 아직 재지 못했을 때(첫 그림) 쓰는 프로필 묶음 폭.
const FALLBACK_ACCOUNT_WIDTH = 130

interface Layout {
  screenWidth: number
  // 배너가 넘지 않아야 하는 오른쪽 끝 — 프로필과 그 아래 아이콘 줄(새로고침·캡처·전체 화면·설정창) 중 더 왼쪽 것 - 간격.
  // 배너(90px)는 아이콘 줄 높이까지 내려오므로 이것도 가리면 안 된다.
  rightEdge: number
}

function measure(): Layout {
  const screenWidth = window.innerWidth
  const account = document.querySelector<HTMLElement>('[data-account-area]')
  const accountLeft = account ? account.getBoundingClientRect().left : screenWidth - FALLBACK_ACCOUNT_WIDTH
  const actionsBox = document.getElementById('nav-actions-slot')?.getBoundingClientRect()
  const actionsLeft = actionsBox && actionsBox.width > 0 ? actionsBox.left : accountLeft
  return { screenWidth, rightEdge: Math.min(accountLeft, actionsLeft) - GAP }
}

interface Placement {
  left: number
  width: number
  // 배너가 로고 글자 자리를 덮는지.
  coversLogoText: boolean
}

// 원래 크기로 최대한 버틴다(가운데 → 오른쪽으로 비킴 → 홈페이지명을 덮고 왼쪽으로). BANNER_MIN_LEFT부터도 들어가지 않을 때만 높이는 그대로 두고 폭만 그 칸에 맞게 줄인다
// (2026-12-06 사용자 결정: 홈페이지명은 가려도 되고 프로필·아이콘 줄은 가리면 안 된다, 세로는 줄이지 않는다. 공지 글은 줄어든 폭 안에서 다시 줄을 맞추고, 이미지는 칸 안에 비율대로 들어간다).
function place({ screenWidth, rightEdge }: Layout): Placement | null {
  const textGuard = LOGO_TEXT_RIGHT + GAP
  if (textGuard + BANNER_WIDTH <= rightEdge) {
    const center = (screenWidth - BANNER_WIDTH) / 2
    return { left: Math.min(Math.max(center, textGuard), rightEdge - BANNER_WIDTH), width: BANNER_WIDTH, coversLogoText: false }
  }
  const left = Math.max(BANNER_MIN_LEFT, rightEdge - BANNER_WIDTH)
  const width = Math.min(BANNER_WIDTH, rightEdge - left)
  return width > 0 ? { left, width, coversLogoText: true } : null
}

export default function AdBannerSlot({ children }: { children: ReactNode }) {
  const [layout, setLayout] = useState<Layout>(() => measure())
  useLayoutEffect(() => {
    const update = () => setLayout(measure())
    update()
    window.addEventListener('resize', update)
    // 로그인 상태가 바뀌면 프로필 묶음과 아이콘 줄의 폭이 달라지므로 두 칸의 크기 변화도 따라간다.
    const observer = new ResizeObserver(update)
    document.querySelectorAll('[data-account-area], #nav-actions-slot').forEach(element => observer.observe(element))
    return () => {
      window.removeEventListener('resize', update)
      observer.disconnect()
      document.documentElement.removeAttribute(LOGO_TEXT_COVERED_ATTRIBUTE)
    }
  }, [])
  const placed = place(layout)
  // 로고 글자는 배너가 그 자리를 덮을 때만 숨긴다.
  const coversLogoText = placed?.coversLogoText ?? false
  useLayoutEffect(() => {
    document.documentElement.toggleAttribute(LOGO_TEXT_COVERED_ATTRIBUTE, coversLogoText)
  }, [coversLogoText])
  if (!placed) return null
  return (
    // 메뉴 줄(z-30)보다 위에 둬서 가려지지 않게 한다. 상단 바 안에 두면 상단 바의 쌓임 순서(z-20)에 갇혀 메뉴 줄 뒤로 숨는다.
    <div data-ad-banner-slot="" className="fixed top-0 z-[35] overflow-hidden" style={{ left: placed.left, width: placed.width, height: BANNER_HEIGHT }}>
      {children}
    </div>
  )
}

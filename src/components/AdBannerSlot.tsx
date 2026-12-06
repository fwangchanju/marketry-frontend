import { useLayoutEffect, useState, type ReactNode } from 'react'

// 광고 배너 자리 — 상단 로고 줄과 메뉴 줄(Home·Map·Graph·Custom) 가운데의 빈 곳에 겹쳐 놓는다. 상단 바 높이는 키우지 않는다.
// 화면 맨 위에 붙이고, 가능하면 화면 가운데에 둔다(설정창이 왼쪽·오른쪽 어디에 있든 같은 자리).
// 메뉴(관리자는 Admin까지 5개)나 오른쪽 프로필 묶음에 걸리면 이 순서로 줄여 본다:
//  1) 가운데에서 빈 칸 안쪽으로 밀기  2) 메뉴 글자 앞 아이콘을 숨겨 메뉴 폭 줄이기  3) 작은 규격으로 바꾸기. 어느 것으로도 안 들어갈 때만 숨긴다.
// 메뉴 끝과 프로필 묶음 시작은 화면에서 실제로 재서 쓴다. 광고 크기·규격을 바꿀 때는 아래 값만 고친다.
export interface AdBannerSize {
  width: number
  height: number
}
const AD_BANNER_SIZES: AdBannerSize[] = [
  { width: 728, height: 90 },
]
// 배너와 메뉴·프로필 묶음 사이의 최소 간격.
const GAP = 16
// 메뉴가 왼쪽 세로 줄에 있을 때(지금 PC) 배너가 왼쪽으로 밀려 갈 수 있는 끝 — 상단 로고의 이름·슬로건 시작점이자 메인 영역 툴바 첫 배지의 왼쪽 끝(84px).
// 배너가 이 안쪽까지 오면 로고 글자는 숨는다(MarketryLogo). 2026-12-06 사용자 지시.
const BANNER_MIN_LEFT = 84
// 상단 로고의 이름·슬로건 오른쪽 끝(13rem 로고 기준 약 198px). 배너는 먼저 오른쪽으로 비켜서 이 글자를 가리지 않게 하고(2026-12-06 사용자 결정),
// 오른쪽에도 자리가 없을 때만 글자를 덮고 왼쪽으로 밀린다. 덮는 동안 <html>에 표시를 달아 로고 글자를 숨긴다.
const LOGO_TEXT_RIGHT = 198
const LOGO_TEXT_COVERED_ATTRIBUTE = 'data-logo-text-covered'
// 이 너비보다 좁으면 메뉴 아이콘을 숨긴다.
const ICON_HIDE_WIDTH = 1100
// 아직 재지 못했을 때(첫 그림) 쓰는 값 — 메뉴 4개 끝(300px)과 프로필 묶음 폭(130px), 메뉴 아이콘 한 개가 차지하는 폭(아이콘 18px + 글자와의 간격 4.5px).
const FALLBACK_MENU_RIGHT = 300
const FALLBACK_ACCOUNT_WIDTH = 130
const FALLBACK_ICON_SPACE = 22.5
const COMPACT_ATTRIBUTE = 'data-nav-compact'

interface Layout {
  screenWidth: number
  // 메뉴 아이콘을 보일 때와 숨길 때의 메뉴 끝 위치.
  menuRightWithIcons: number
  menuRightWithoutIcons: number
  accountLeft: number
  // 프로필 아래 아이콘 줄(새로고침·캡처·전체 화면·설정창)의 왼쪽 끝. 배너(90px)는 이 줄 높이까지 내려오므로 이것도 가리면 안 된다. 없으면 accountLeft.
  actionsLeft: number
  // 메뉴가 배너와 같은 맨 윗줄에 있는지. 왼쪽 세로 메뉴(지금 PC)는 배너 아래에 있어 겹치지 않는다.
  menuInTopRow: boolean
}

let iconSpace = FALLBACK_ICON_SPACE

function measure(): Layout {
  const screenWidth = window.innerWidth
  const menus = document.querySelector<HTMLElement>('[data-nav-menus]')
  const account = document.querySelector<HTMLElement>('[data-account-area]')
  const accountLeft = account ? account.getBoundingClientRect().left : screenWidth - FALLBACK_ACCOUNT_WIDTH
  const actionsBox = document.getElementById('nav-actions-slot')?.getBoundingClientRect()
  const actionsLeft = actionsBox && actionsBox.width > 0 ? actionsBox.left : accountLeft
  if (!menus) return { screenWidth, menuRightWithIcons: FALLBACK_MENU_RIGHT, menuRightWithoutIcons: FALLBACK_MENU_RIGHT - 4 * iconSpace, accountLeft, actionsLeft, menuInTopRow: true }
  const menuInTopRow = menus.getBoundingClientRect().top < Math.max(...AD_BANNER_SIZES.map(size => size.height))
  const isCompact = document.documentElement.hasAttribute(COMPACT_ATTRIBUTE)
  const icon = menus.querySelector<SVGElement>('svg')
  // 아이콘이 보일 때만 한 개가 차지하는 폭(아이콘 + 간격)을 새로 잰다. 숨겨져 있으면 마지막으로 잰 값을 쓴다.
  if (!isCompact && icon) {
    const gap = parseFloat(getComputedStyle(icon.parentElement ?? icon).columnGap)
    iconSpace = icon.getBoundingClientRect().width + (Number.isNaN(gap) ? 0 : gap)
  }
  const iconTotal = menus.children.length * iconSpace
  const measuredRight = menus.getBoundingClientRect().right
  return isCompact
    ? { screenWidth, menuRightWithIcons: measuredRight + iconTotal, menuRightWithoutIcons: measuredRight, accountLeft, actionsLeft, menuInTopRow }
    : { screenWidth, menuRightWithIcons: measuredRight, menuRightWithoutIcons: measuredRight - iconTotal, accountLeft, actionsLeft, menuInTopRow }
}

interface Placement {
  size: AdBannerSize
  left: number
  hideMenuIcons: boolean
  // 배너가 로고 글자 자리를 덮는지.
  coversLogoText?: boolean
  // 자리가 모자라 비율대로 줄인 배율(1이면 원래 크기).
  scale?: number
}

// 큰 규격부터, 같은 규격이면 아이콘을 보이는 쪽부터 차례로 보고 빈 칸(메뉴 끝 + 간격 ~ 프로필 시작 - 간격)에 들어가는 첫 경우를 돌려준다. 가운데가 안 맞으면 빈 칸 안쪽으로 민다.
// 메뉴가 세로 줄이면: 화면 가운데에 두되 로고 글자(LOGO_TEXT_RIGHT + 간격)에 닿으면 오른쪽으로 비켜 간다. 오른쪽(프로필 시작 - 간격)에도 자리가 없으면
// 글자를 덮고 BANNER_MIN_LEFT까지 왼쪽으로 밀린다. 거기서도 안 들어가면 숨긴다(2026-12-06 사용자 결정, 예전에는 가운데에서 오른쪽에 걸리면 바로 숨겼다).
function place({ screenWidth, menuRightWithIcons, menuRightWithoutIcons, accountLeft, actionsLeft, menuInTopRow }: Layout): Placement | null {
  const zoneRight = accountLeft - GAP
  if (!menuInTopRow) {
    // 세로 메뉴(지금 PC): 오른쪽 끝은 프로필과 그 아래 아이콘 줄 중 더 왼쪽 것 - 간격. 원래 크기로 최대한 버티고(가운데 → 오른쪽으로 비킴 → 홈페이지명을 덮고 왼쪽으로),
    // BANNER_MIN_LEFT부터도 들어가지 않을 때만 사라지지 않고 그 칸에 맞게 비율대로 줄인다(2026-12-06 사용자 결정: 홈페이지명은 가려도 되고 프로필·아이콘 줄은 가리면 안 된다).
    const rightEdge = Math.min(accountLeft, actionsLeft) - GAP
    for (const size of AD_BANNER_SIZES) {
      const center = (screenWidth - size.width) / 2
      const textGuard = LOGO_TEXT_RIGHT + GAP
      if (textGuard + size.width <= rightEdge) return { size, left: Math.min(Math.max(center, textGuard), rightEdge - size.width), hideMenuIcons: false, coversLogoText: false }
      const left = Math.max(BANNER_MIN_LEFT, rightEdge - size.width)
      if (left + size.width <= rightEdge) return { size, left, hideMenuIcons: false, coversLogoText: true }
    }
    const size = AD_BANNER_SIZES[AD_BANNER_SIZES.length - 1]
    const scale = (rightEdge - BANNER_MIN_LEFT) / size.width
    return scale > 0 ? { size, left: BANNER_MIN_LEFT, hideMenuIcons: false, coversLogoText: true, scale } : null
  }
  for (const size of AD_BANNER_SIZES) {
    // 창이 좁으면 메뉴 아이콘을 먼저 숨겨 배너 자리를 넓힌다.
    for (const hideMenuIcons of screenWidth < ICON_HIDE_WIDTH ? [true] : [false, true]) {
      const left = Math.max((screenWidth - size.width) / 2, (hideMenuIcons ? menuRightWithoutIcons : menuRightWithIcons) + GAP)
      if (left + size.width <= zoneRight) return { size, left, hideMenuIcons }
    }
  }
  return null
}

// children은 들어간 규격을 받아 광고를 그린다. 광고가 없으면(null) 아무것도 그리지 않는다 — 숨긴 채로 불러오지 않는다.
export default function AdBannerSlot({ children }: { children: (size: AdBannerSize) => ReactNode }) {
  const [layout, setLayout] = useState<Layout>(() => measure())
  useLayoutEffect(() => {
    const update = () => setLayout(measure())
    update()
    window.addEventListener('resize', update)
    // 로그인 상태가 바뀌면 메뉴(Admin)와 프로필 묶음 폭이 달라지고, 아이콘을 숨기면 메뉴 폭이 줄어드므로 두 칸의 크기 변화도 따라간다.
    const observer = new ResizeObserver(update)
    document.querySelectorAll('[data-nav-menus], [data-account-area], #nav-actions-slot').forEach(element => observer.observe(element))
    return () => {
      window.removeEventListener('resize', update)
      observer.disconnect()
      document.documentElement.removeAttribute(COMPACT_ATTRIBUTE)
      document.documentElement.removeAttribute(LOGO_TEXT_COVERED_ATTRIBUTE)
    }
  }, [])
  const placed = place(layout)
  const content = placed ? children(placed.size) : null
  // 아이콘은 배너가 실제로 그려질 때만 숨긴다.
  const hideMenuIcons = Boolean(placed && content && placed.hideMenuIcons)
  useLayoutEffect(() => {
    document.documentElement.toggleAttribute(COMPACT_ATTRIBUTE, hideMenuIcons)
  }, [hideMenuIcons])
  // 로고 글자는 배너가 실제로 그려지고 그 자리를 덮을 때만 숨긴다.
  const coversLogoText = Boolean(placed && content && placed.coversLogoText)
  useLayoutEffect(() => {
    document.documentElement.toggleAttribute(LOGO_TEXT_COVERED_ATTRIBUTE, coversLogoText)
  }, [coversLogoText])
  if (!placed || !content) return null
  const scale = placed.scale ?? 1
  return (
    // 메뉴 줄(z-30)보다 위에 둬서 가려지지 않게 한다. 상단 바 안에 두면 상단 바의 쌓임 순서(z-20)에 갇혀 메뉴 줄 뒤로 숨는다.
    <div data-ad-banner-slot={`${placed.size.width}x${placed.size.height}`} className="fixed top-0 z-[35] overflow-hidden" style={{ left: placed.left, width: placed.size.width * scale, height: placed.size.height * scale }}>
      {/* 줄일 때는 원래 크기로 그린 뒤 왼쪽 위 기준으로 통째로 줄인다(글자·그림 비율 유지). */}
      {/* 안쪽 칸도 항상 배너 규격 크기를 가져야 한다 — 크기 없이 감싸면 배너 안의 꽉 채우기(높이 100%)가 풀려 원래 크기일 때 세로가 줄어 보인다. */}
      <div style={{ width: placed.size.width, height: placed.size.height, ...(scale === 1 ? {} : { transform: `scale(${scale})`, transformOrigin: 'top left' }) }}>{content}</div>
    </div>
  )
}

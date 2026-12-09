import { TOOLBAR_SIDE_GUTTER } from '@/utils/mobilePathBar'

// MOBILE 지도 공통 화면(MobileMapShell)의 줄 높이·배율과 판 위치 계산. 종목 차트 화면(CHART)도 같은 값으로 경로 줄 높이를 맞춘다.
// 툴바 줄 높이. 배지는 MOBILE에서만 위아래로 조금 키운다(index.css의 [data-mobile-toolbar-slot] 규칙, 가로·글자는 PC와 같다).
export const TOOLBAR_BASE_HEIGHT = 41
// 상단 줄 높이(MobileTopBar).
const TOP_BAR_HEIGHT = 52
// 화면 맨 아래 툴바 줄과 화면 끝 사이 여백 — 바닥에 붙인다(툴바 줄 안의 여백만 남김, 2026-11-27 사용자 결정). 아이폰 홈 막대 자리는 따로 더한다.
export const TOOLBAR_BOTTOM_GAP = 0
// 툴바 슬롯을 한국 기준으로 고정했으므로 세 시장의 자연 폭은 모두 이 값이다. 화면을 읽지 않고 이 상수로 배율을 계산한다.
const TOOLBAR_REFERENCE_WIDTH = 438
// 툴바 배지 크기는 시장의 배지 개수와 무관하게 한국 기준으로 고정한다. 좁은 화면에서만 넘치지 않게 줄인다.
export const TOOLBAR_FIXED_SCALE = 0.863

// 툴바 배율 — 창 폭과 기준 폭으로만 정한다.
export function toolbarScale() {
  return Math.min(TOOLBAR_FIXED_SCALE, (window.innerWidth - TOOLBAR_SIDE_GUTTER * 2) / TOOLBAR_REFERENCE_WIDTH)
}

// 판 위쪽 여백 — 판을 상단 줄과 툴바 줄 사이 남는 자리의 가운데에 둔다. 종목 차트 화면(CHART)도 경로 줄을 같은 높이에 두려고 쓴다.
export function mobileFrameTop(frameHeight: number, scale = toolbarScale()) {
  return Math.max(0, (window.innerHeight - TOP_BAR_HEIGHT - TOOLBAR_BASE_HEIGHT * scale - TOOLBAR_BOTTOM_GAP - frameHeight) / 2)
}

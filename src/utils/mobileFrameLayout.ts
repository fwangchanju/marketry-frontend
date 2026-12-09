import { remPixels, TOOLBAR_SIDE_GUTTER } from '@/utils/mobilePathBar'
import { SUMMARY_CAPTURE_FRAME_WIDTH } from '@/utils/screenshotToPreview'

// MOBILE 지도 공통 화면(MobileMapShell)의 줄 높이·배율과 판 위치 계산. 종목 차트 화면(CHART)도 같은 값으로 경로 줄 높이를 맞춘다.
// 툴바 줄 높이. 배지는 MOBILE에서만 위아래로 조금 키운다(index.css의 [data-mobile-toolbar-slot] 규칙, 가로·글자는 PC와 같다).
export const TOOLBAR_BASE_HEIGHT = 41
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

// 상단 줄 아래 끝에서 경로 줄 맨 앞 흰 막대 위 끝까지의 여백 — 폰 길이와 상관없이 늘 이 값이다(2026-12-09 사용자 결정, 전에는 판을 가운데에 둬서 긴 폰일수록 커졌다).
// 남는 높이는 판 아래(툴바 줄 위)로 간다.
const MOBILE_PATH_GAP = 16

// 업종 지도·그래프 판(바깥 여백 4px + 안쪽 p-1) 위 끝에서 경로 줄 흰 막대 위 끝까지의 거리.
// 판 좌표의 여백은 판 배율(화면 폭 / 810)로, 경로 줄(32px 줄 가운데의 1rem 막대)은 390px 기준 배율로 줄어든다.
function framePathBarTop() {
  const frameScale = window.innerWidth / SUMMARY_CAPTURE_FRAME_WIDTH
  const pathScale = window.innerWidth / 390
  return (4 + remPixels(0.25)) * frameScale + ((32 - remPixels(1)) / 2) * pathScale
}

// 판 위쪽 여백 — 경로 줄 흰 막대가 상단 줄에서 MOBILE_PATH_GAP만큼 떨어지게 둔다. 종목 차트 화면(CHART)도 같은 값을 쓴다.
// 종목 지도(MAP)도 같은 값을 써서 페이지를 밀어 넘길 때 판이 위아래로 튀지 않는다(MAP 경로 줄은 양식이 달라 약 4px 위에 온다).
export function mobileFrameTop() {
  return Math.max(0, MOBILE_PATH_GAP - framePathBarTop())
}

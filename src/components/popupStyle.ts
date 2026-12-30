// 뜨는 창(팝업·드롭다운·달력·말풍선)의 공통 틀 — PC와 MOBILE이 같다(2026-12-25 사용자 결정). 스크린샷 창만 예외로 어두운 색이다(2026-12-26 사용자 결정).
// 색은 여기에도 화면에도 적지 않는다. index.css의 "팝업 색" 묶음 하나만 고치면 모든 팝업이 함께 바뀐다.
// popup-theme 안에서는 text-ui-white·text-ui-muted·border-ui-border·bg-ui-panel 같은 평소 이름이 팝업 색으로 바뀌므로, 안쪽 부품은 어디에 놓이는지 몰라도 된다.
// 청록·짙은 회색 버튼(bg-brand-surface·bg-ui-control) 위의 글자는 자동으로 흰색이다. 그 밖의 진한 바탕에는 text-ui-on-dark를 쓴다.
export const POPUP_THEME_CLASS = 'popup-theme bg-ui-panel text-ui-white'
export const POPUP_FRAME_CLASS = `${POPUP_THEME_CLASS} rounded-[9px] shadow-2xl`

// 우클릭 창 중 목록만 있는 것의 너비. 가장 긴 종목명에 맞추고 최소·최대만 정한다(2026-12-30 사용자 결정). 하루 선이 있는 창은 선 길이가 일정해야 해서 고정이다.
export const LIST_POPUP_WIDTH_CLASS = 'w-max min-w-[200px] max-w-[min(340px,calc(100vw-16px))]'

// 팝업 제목 줄 오른쪽 아이콘 칸(그룹 제외·들어가기·종목 차트·TREND) — 크림색 바탕에서 경계가 흐려 보여 팝업 옛 외곽선 색으로 테두리를 둔다(2026-12-09 사용자 요청).
export const POPUP_ICON_BUTTON_CLASS = 'flex h-6 w-6 shrink-0 items-center justify-center rounded-md border border-[var(--ui-popup-border)] bg-ui-selection p-0 text-ui-surface outline-none transition-colors hover:bg-ui-selection-hover'

// 뜨는 창(팝업·드롭다운·달력·말풍선)의 공통 틀 — PC와 MOBILE이 같다(2026-12-25 사용자 결정). 스크린샷 창만 예외로 어두운 색이다(2026-12-26 사용자 결정).
// 색은 여기에도 화면에도 적지 않는다. index.css의 "팝업 색" 묶음 하나만 고치면 모든 팝업이 함께 바뀐다.
// popup-theme 안에서는 text-ui-white·text-ui-muted·border-ui-border·bg-ui-panel 같은 평소 이름이 팝업 색으로 바뀌므로, 안쪽 부품은 어디에 놓이는지 몰라도 된다.
// 청록·짙은 회색 버튼(bg-brand-surface·bg-ui-control) 위의 글자는 자동으로 흰색이다. 그 밖의 진한 바탕에는 text-ui-on-dark를 쓴다.
export const POPUP_THEME_CLASS = 'popup-theme bg-ui-panel text-ui-white'
export const POPUP_FRAME_CLASS = `${POPUP_THEME_CLASS} rounded-[9px] shadow-2xl`

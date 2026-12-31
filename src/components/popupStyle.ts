import type { CSSProperties } from 'react'

// 뜨는 창(팝업·드롭다운·달력·말풍선)의 공통 틀 — PC와 MOBILE이 같다(2026-12-25 사용자 결정). 스크린샷 창만 예외로 어두운 색이다(2026-12-26 사용자 결정).
// 색은 여기에도 화면에도 적지 않는다. index.css의 "팝업 색" 묶음 하나만 고치면 모든 팝업이 함께 바뀐다.
// popup-theme 안에서는 text-ui-white·text-ui-muted·border-ui-border·bg-ui-panel 같은 평소 이름이 팝업 색으로 바뀌므로, 안쪽 부품은 어디에 놓이는지 몰라도 된다.
// 청록·짙은 회색 버튼(bg-brand-surface·bg-ui-control) 위의 글자는 자동으로 흰색이다. 그 밖의 진한 바탕에는 text-ui-on-dark를 쓴다.
export const POPUP_THEME_CLASS = 'popup-theme bg-ui-panel text-ui-white'
export const POPUP_FRAME_CLASS = `${POPUP_THEME_CLASS} rounded-[9px] shadow-2xl`

// 우클릭 창 중 목록만 있는 것의 너비. 가장 긴 종목명에 맞추고 최소·최대만 정한다(2026-12-30 사용자 결정). 하루 선이 있는 창은 선 길이가 일정해야 해서 고정이다.
export const LIST_POPUP_WIDTH_CLASS = 'w-max min-w-[200px] max-w-[min(340px,calc(100vw-16px))]'

// 그룹·종목 창(PopupParts) 아래쪽 숫자 묶음.
export const POPUP_ROWS_BLOCK_CLASS = 'mt-[7px] border-t border-ui-border pt-[5px] text-[14px] leading-[21px]'

// 여백은 눈에 보이는 거리로 네 변을 맞춘다. 줄 높이에 든 빈틈(머리 2px, 목록 줄 6~11px)을 빼고 적는다(2026-12-31 사용자 결정).
// 네 변 모두 12px이다. 보이는 줄보다 종목이 많으면 필터 목록처럼 막대(6px)를 창 오른쪽 끝에 붙이고, 내용은 막대에서 12px 띄운다(2026-12-31 사용자 결정).
export const POPUP_LIST_MAX_ROWS = 8
// 하루 선이 있는 목록은 줄이 높아 다섯까지만 보인다(2027-01-01 사용자 결정).
export const POPUP_FLOW_LIST_MAX_ROWS = 5
export function popupPaddingClass(rowCount: number, content: 'numbers' | 'list' | 'flowList' | 'flow'): string {
  const right = rowCount > (content === 'flowList' ? POPUP_FLOW_LIST_MAX_ROWS : POPUP_LIST_MAX_ROWS) ? 'overflow-hidden pr-[18px]' : 'pr-[12px]'
  return `pl-[12px] ${right} pt-[10px] ${{ numbers: 'pb-[8px]', list: 'pb-[4px]', flowList: 'pb-[6px]', flow: 'pb-[9px]' }[content]}`
}

// 종목 목록 — 구분선은 종목명 글자부터 등락률 글자까지다. 왼쪽 4px은 종목명에 마우스를 올린 바탕이 잘리지 않게 넓힌 자리다.
export const popupListClass = (rowCount: number, maxRows = POPUP_LIST_MAX_ROWS) => `m-0 -ml-[4px] list-none p-0 pl-[4px] text-sm ${rowCount > maxRows ? '-mr-[18px] [&>li]:mr-[12px]' : ''}`
export const POPUP_LIST_ITEM_CLASS = 'border-t border-ui-border'
// 공통 scrollbar-width(thin)는 윈도우에서 막대가 6px보다 넓어 오른쪽 끝이 어긋난다. auto로 되돌려 6px 막대를 쓴다.
export const POPUP_LIST_STYLE: CSSProperties = { scrollbarWidth: 'auto', scrollbarColor: 'auto' }

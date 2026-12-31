// 툴바 줄의 아이콘 버튼(하루 재생·종목 검색) — 배지 바탕 없이 상단 영역 아이콘과 같은 규격으로 쓴다(2026-12-19 사용자 결정).
// 칸 폭 28px·높이는 툴바 배지 높이, 아이콘 20px·선 1.6, 평소 회색 글자색, 마우스·키보드·열린 상태는 청록.
// 규칙: 툴바의 아이콘은 캡처에 담지 않고 배지만 담는다(2026-12-19 사용자 결정). toolbar-icon-button 표시를 캡처가 빼므로 버튼마다 따로 표시하지 않는다.
// 마우스를 올리면 청록. 눌러서 막 끈 버튼(useOffHoverMute)은 마우스가 나갔다 올 때까지 청록이 되지 않는다.
export const BRAND_HOVER_CLASS = 'not-data-[hover-muted]:hover:text-[var(--brand)]'
export const TOOLBAR_ICON_BUTTON_CLASS = `toolbar-icon-button flex h-(--toolbar-badge-height) w-7 shrink-0 items-center justify-center border-0 bg-transparent p-0 outline-none transition-colors ${BRAND_HOVER_CLASS} focus-visible:text-[var(--brand)] disabled:pointer-events-none disabled:opacity-35`
export const TOOLBAR_ICON_CLASS = 'h-5 w-5 shrink-0'
export const TOOLBAR_ICON_STROKE = 1.6
// 켜지 않은 툴바·상단 아이콘 색 — 왼쪽 메뉴 아이콘과 같은 회색이다(2027-01-01 사용자 요청).
export const TOOLBAR_ICON_IDLE_CLASS = 'text-ui-muted'

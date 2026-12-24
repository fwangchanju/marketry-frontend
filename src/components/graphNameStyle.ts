// 그래프 옆 이름(그룹명·종목명·지수·⋮)의 좌우 정렬 — HOME 그룹 막대, PC GRAPH(막대·선), MOBILE GRAPH(막대·선), COMPARE가 같이 쓴다.
// 정렬을 바꿀 때는 아래 값 하나만 바꾼다. 화면마다 따로 적지 않는다(2026-12-24 사용자 결정).
const GRAPH_NAME_ALIGN: 'left' | 'right' = 'right'

const isRight = (GRAPH_NAME_ALIGN as string) === 'right'
// 이름을 담는 칸(flex)에 붙인다.
export const GRAPH_NAME_CELL_CLASS = isRight ? 'justify-end' : 'justify-start'
// 이름 글자에 붙인다.
export const GRAPH_NAME_TEXT_CLASS = isRight ? 'text-right' : 'text-left'

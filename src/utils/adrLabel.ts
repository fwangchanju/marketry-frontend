// 미국 예탁증서(ADR) 종목의 이름 뒤에 붙이는 표시(2026-12-26 사용자 결정). 모양을 바꿀 때는 여기만 고친다.
// STOCK 표의 두 이름 칸과 MAP 종목 창에 보이고, 종목 검색에서는 이 글자로도 찾는다. MAP 박스·GRAPH·CHART·엑셀에는 붙이지 않는다.
const ADR_SUFFIX = ' (ADR)'

export function withAdrLabel(name: string, isAdr: boolean | undefined): string {
  return isAdr ? `${name}${ADR_SUFFIX}` : name
}

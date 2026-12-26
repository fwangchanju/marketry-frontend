// 그날만 다른 시간표(미국 조기 폐장, 한국 지연 개장). 세션 안내 창의 평소 시간표 아래에 덧붙이고, 세션 배지와 이 묶음의 제목에 빨간 점을 찍는다(2026-12-26 사용자 결정).
export interface DaySessionGuide {
  title: string
  guide: readonly { session: string; range: string }[]
  koreaRange?: (range: string) => string
}

import type { ReactNode } from 'react'
import { SessionGuideTable } from '@/components/SessionGuideTable'
import PopupHeader from '@/components/PopupHeader'
import { useHolidayColor } from '@/hooks/useHolidayColor'
import type { DaySessionGuide } from '@/utils/daySessionGuide'

// 그날 시간표가 평소와 다르다는 6px 점. 달력의 휴장일과 같은 빨간색이고, 세션 배지와 팝업 제목의 오른쪽 위에 찍는다(2026-12-26 사용자 결정).
export function DaySessionDot({ className }: { className: string }) {
  return <span aria-hidden="true" data-day-session-dot className={`pointer-events-none absolute h-1.5 w-1.5 rounded-full ${className}`} style={{ backgroundColor: useHolidayColor() }} />
}

// 세션 안내 창의 평소 시간표 아래에 덧붙이는 그날 시간표. 한국과 다른 국가가 같이 쓴다. 두 묶음 사이는 선 없이 여백만 둔다.
export function DaySessionGuideSection({ day, dotColors }: { day: DaySessionGuide; dotColors: Readonly<Record<string, string>> }): ReactNode {
  return (
    <div className="mt-3">
      <PopupHeader><span className="relative">{day.title}<DaySessionDot className="-top-0.5 -right-2" /></span></PopupHeader>
      <SessionGuideTable rows={day.guide} dotColors={dotColors} koreaRange={day.koreaRange} />
    </div>
  )
}

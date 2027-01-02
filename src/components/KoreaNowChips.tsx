import { useEffect, useState } from 'react'
import ToolbarChip from '@/components/ToolbarChip'
import { CalendarIcon, ClockIcon } from '@/components/icons/AppIcons'
import { toSnapshotDateLabel, toSnapshotTimeOnlyLabel } from '@/utils/format'
import { getKstDateTime } from '@/utils/tradingWindow'

const ICON_CLASS = 'h-[15px] w-[15px] shrink-0'
const MINUTE_MS = 60_000

// 툴바의 지금 한국 날짜와 시각(HOME). 모양은 MAP의 날짜·시각 칩과 같지만 자료의 시각이 아니라서 누르거나 휠로 바꾸지 않는다(2027-01-02 사용자 결정).
export default function KoreaNowChips() {
  const [now, setNow] = useState(() => new Date())
  useEffect(() => {
    let timer: number | undefined
    // 분이 바뀌는 순간에 맞춰 넘긴다. 다른 탭에 있다 돌아오면 바로 맞춘다.
    const update = () => {
      window.clearTimeout(timer)
      setNow(new Date())
      timer = window.setTimeout(update, MINUTE_MS - (Date.now() % MINUTE_MS) + 50)
    }
    update()
    window.addEventListener('focus', update)
    return () => {
      window.clearTimeout(timer)
      window.removeEventListener('focus', update)
    }
  }, [])
  const dateTime = getKstDateTime(now)
  return (
    <>
      <ToolbarChip bare>
        <span data-korea-now-date className="flex items-center gap-1 px-1.5 font-medium tracking-normal">
          <CalendarIcon strokeWidth={2.2} className={ICON_CLASS} aria-hidden />
          {toSnapshotDateLabel(dateTime)}
        </span>
      </ToolbarChip>
      <ToolbarChip bare>
        <span data-korea-now-time className="flex items-center gap-1 px-1.5 font-medium tracking-normal tabular-nums">
          <ClockIcon strokeWidth={2.2} className={ICON_CLASS} aria-hidden />
          {toSnapshotTimeOnlyLabel(dateTime)}
        </span>
      </ToolbarChip>
    </>
  )
}

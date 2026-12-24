import PathBar, { type PathCrumb } from '@/components/PathBar'
import { MOBILE_PATH_CANVAS_ZOOM, mobilePathBarLeftShift } from '@/utils/mobilePathBar'

// MOBILE 판(810px 기준) 안에 그리는 경로 줄 — 390px 폰에서 글자 16px·줄 32px로 보이게 판 배율을 되돌리고,
// 줄 왼쪽 끝을 아래 툴바 첫 배지 왼쪽에 맞춘다. 그룹 지도·종목 차트가 같이 쓴다.
export default function MobileFramePathBar({ crumbs, framePadding, ariaLabel }: {
  crumbs: PathCrumb[]
  // 판 바깥 여백(px) — 줄 가로 맞춤에 쓴다.
  framePadding: number
  ariaLabel?: string
}) {
  return (
    <div style={{ zoom: MOBILE_PATH_CANVAS_ZOOM }}>
      <header className="shrink-0 bg-ui-background px-3 py-0" style={{ transform: `translateX(-${mobilePathBarLeftShift(framePadding)}px)` }}>
        <PathBar variant="mobile" currentAria="location" crumbs={crumbs} ariaLabel={ariaLabel} />
      </header>
    </div>
  )
}

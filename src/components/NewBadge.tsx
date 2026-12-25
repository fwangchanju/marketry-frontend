import { isNewBadgeVisible } from '@/utils/newBadge'

// 새로 생긴 것 옆의 NEW 배지 — 기한(lastDay, 한국 시각 그날까지)이 지나면 그리지 않는다.
// 글자가 아니라 그림으로 그린다(2026-12-24 사용자 결정). 윈도우는 작은 글자를 픽셀 칸에 맞춰 옮겨 그려서, 글자 밑선을 직접 정해도
// 1픽셀 위로 치우쳤다. 바탕과 글자를 한 그림에 넣어 따로 밀리지 않게 한다.
// 글자 모양은 화면 글꼴(Roboto 700)의 NEW 윤곽이고, 단위는 글꼴 크기 1em = 2048이다.
const NEW_PATH = 'M1315 -1456V0H1015L430 -976V0H130V-1456H430L1016 -479V-1456ZM2552 -234V0H1777V-234ZM1875 -1456V0H1575V-1456ZM2451 -863V-635H1777V-863ZM2551 -1456V-1221H1777V-1456ZM3078 -231 3368 -1456H3530L3567 -1252L3258 0H3084ZM2929 -1456 3169 -231 3149 0H2955L2632 -1456ZM3822 -236 4059 -1456H4356L4034 0H3840ZM3621 -1456 3913 -226 3905 0H3731L3420 -1253L3460 -1456Z'
const UNITS_PER_EM = 2048
const PATH_CENTER_X = (130 + 4356) / 2
const PATH_CENTER_Y = -1456 / 2

const SIZES = {
  normal: { width: 34, height: 14, fontSize: 10 },
  small: { width: 22, height: 10, fontSize: 7 },
}

export default function NewBadge({ lastDay, size = 'normal', className = '' }: { lastDay: string; size?: keyof typeof SIZES; className?: string }) {
  if (!isNewBadgeVisible(lastDay)) return null
  const { width, height, fontSize } = SIZES[size]
  const scale = fontSize / UNITS_PER_EM
  return (
    <svg role="img" aria-label="NEW" width={width} height={height} viewBox={`0 0 ${width} ${height}`} className={`shrink-0 text-ui-white ${className}`}>
      <rect width={width} height={height} rx={3} className="fill-brand-surface" />
      <path d={NEW_PATH} fill="currentColor" transform={`translate(${width / 2} ${height / 2}) scale(${scale}) translate(${-PATH_CENTER_X} ${-PATH_CENTER_Y})`} />
    </svg>
  )
}

import { useId } from 'react'
import marketryLogo from '@/assets/marketry-logo.png'
// 세로형·가로형(깨끗한)이 쓰는 건 그림 왼쪽 425×400(나무)뿐이라 그 부분만 잘라 둔 파일을 쓴다. 글자는 아래에서 따로 그린다.
// 파일은 289×272(425×400과 같은 비율)로 줄여 두었고 아래 <image>의 425×400은 SVG 좌표라 그대로 늘려 그린다. 가장 크게 쓰는 곳(스피너·SUMMARY 로고)도 화면에서 약 120px 이하다.
// 나무 그림은 확정 심볼(외곽선 심볼, 투명 배경, 2026-11-16 사용자 결정)을 쓴다. 정사각형 그림의 나무 영역(256px 기준 17~239, 25~233)을 기존 로고의 나무 자리(0~420, 0~400)에 맞추려고 486px로 키우고 x=-32, y=-47에 놓는다.
import marketrySymbol from '@/assets/marketry-symbol-confirmed.png'
import { MARKETRY_WORDMARK_PATH, MARKETRY_WORDMARK_WIDTH } from '@/components/marketryWordmarkPath'

const MOBILE_TEXT_SCALE = 1.12
// 상단 줄 로고의 이름·슬로건 색. 로컬 개발 화면만 골드로 칠해 운영과 구분한다(2026-12-30 사용자 결정, 빌드한 운영 화면은 항상 흰색).
const TOP_BAR_TEXT_COLOR = import.meta.env.DEV ? 'var(--admin-only)' : 'var(--ui-white)'

interface Props {
  className?: string
  layout?: 'horizontal' | 'stacked' | 'horizontalClean' | 'horizontalMobile'
}

// 원본 PNG는 보관하고 슬로건 영역만 가린다. SVG 텍스트가 로고와 같은 비율로 확대·축소된다.
// 슬로건 색은 로고의 MARKETRY 글자(원본 PNG의 약 var(--ui-white))와 같게 맞춘다.
// horizontalClean·stacked의 MARKETRY 글자는 원본 PNG의 회색 외곽선을 걷어낸 흰색 글자의 윤곽을 벡터 경로로 만든 것(marketryWordmarkPath.ts, 원본의 510·25 위치 1170×190 영역)을 쓴다.
// 예전에는 SVG 필터로 그 자리에서 만들었는데 일부 MOBILE 브라우저에서 글자가 사라졌고, 흰색 PNG 이미지로 바꾼 뒤에도 MOBILE이 이미지를 회색으로 어둡게 보여서, 옆의 슬로건 글자처럼 벡터로 그린다(필터·이미지 없음).
export default function MarketryLogo({ className, layout = 'horizontal' }: Props) {
  const clipId = useId()

  if (layout === 'stacked') {
    return (
      <svg aria-hidden="true" focusable="false" viewBox="0 0 1200 850" width={1200} height={850} className={`block ${className ?? ''}`}>
        <svg x={303} y={0} width={594} height={561.6} viewBox="0 0 425 400">
          <image href={marketrySymbol} x={-32} y={-47} width={486} height={486} />
        </svg>
        <g transform={`translate(209.95 595) scale(${780.1 / MARKETRY_WORDMARK_WIDTH})`}>
          <path d={MARKETRY_WORDMARK_PATH} fill="var(--ui-white)" fillRule="evenodd" />
        </g>
        <text x={600} y={733} textAnchor="middle" dominantBaseline="text-before-edge" fontSize={71.3} fontWeight={500} fill="var(--ui-white)" className="font-roboto-latin">
          Design Your Market
        </text>
      </svg>
    )
  }

  if (layout === 'horizontalClean' || layout === 'horizontalMobile') {
    // 좁은 창 글자 숨김은 PC 상단 줄(horizontalClean)만 쓴다. 모바일 상단 줄(horizontalMobile)은 항상 글자를 보인다.
    // 숨기는 때는 창 폭이 아니라 상단 배너가 글자 자리를 실제로 덮을 때다(AdBannerSlot이 <html>에 data-logo-text-covered를 단다, index.css의 .logo-pc-text).
    // 배너는 글자에 닿으면 먼저 오른쪽으로 비켜 간다(2026-12-06 사용자 결정). 예전에는 1280px 미만이면 숨겼다.
    const isPc = layout === 'horizontalClean'
    const narrowHidden = isPc ? 'logo-pc-text' : undefined
    // PC 상단 줄(2026-12-06 사용자 결정): 나무는 왼쪽 메뉴 칸(80px)의 가운데(40px)를 그대로 두고 1.4배로 키우고,
    // 이름·슬로건은 메인 영역 툴바 첫 배지의 왼쪽 끝(84px)에서 시작한다(13rem 폭 기준 1단위 ≈ 0.103px, 로고 왼쪽 18px).
    // MOBILE 상단 줄도 같은 비율로 나무를 키우고 글자를 오른쪽으로 옮겨 간격을 벌린다(2026-12-09 사용자 요청). 예전 MOBILE은 나무 1배, 글자 495.
    const treeTransform = 'translate(211 198) scale(1.4) translate(-211 -198)'
    const textX = 643
    // MOBILE은 이름·슬로건을 글자 칸 가운데(세로)를 기준으로 조금 더 키운다(2026-12-09 사용자 요청). 나무는 그대로.
    const textTransform = isPc ? undefined : `translate(${textX} 200) scale(${MOBILE_TEXT_SCALE}) translate(${-textX} -200)`
    return (
      // 키운 나무가 그림 칸(2025×400) 밖으로 나가도 잘리지 않게 넘침을 보이게 한다(안쪽 svg로 감싸면 그 칸에서 잘린다).
      <svg aria-hidden="true" focusable="false" viewBox="0 0 2025 400" width={2025} height={400} style={{ overflow: 'visible', pointerEvents: isPc ? 'none' : undefined }} className={`block ${className ?? ''}`}>
        <g transform={treeTransform}>
          <image href={marketrySymbol} x={-32} y={-47} width={486} height={486} />
        </g>
        <g transform={textTransform}>
          <g className={narrowHidden} transform={`translate(${textX} 47.5) scale(${1117.5 / MARKETRY_WORDMARK_WIDTH})`}>
            <path d={MARKETRY_WORDMARK_PATH} fill={TOP_BAR_TEXT_COLOR} fillRule="evenodd" stroke="var(--ui-background)" strokeWidth={41} paintOrder="stroke" />
          </g>
          <text x={textX} y={242.5} dominantBaseline="text-before-edge" fontSize={110} fontWeight={500} fill={TOP_BAR_TEXT_COLOR} className={narrowHidden ? `font-roboto-latin ${narrowHidden}` : "font-roboto-latin"}>
            Design Your Market
          </text>
        </g>
        {isPc && (
          // PC 상단 줄은 링크 칸 전체가 아니라 보이는 나무·글자 자리만 눌린다(2026-12-06 사용자 지시: 글자가 숨으면 그 빈자리는 안 눌리게).
          // 링크(NavBar)와 이 그림은 누름을 받지 않고, 아래 투명 칸만 받는다. 글자 칸은 글자와 같이 숨는다.
          <>
            <rect x={-84} y={-79} width={590} height={553} fill="transparent" pointerEvents="all" />
            <rect x={textX} y={47.5} width={1117.5} height={305} fill="transparent" pointerEvents="all" className={narrowHidden} />
          </>
        )}
      </svg>
    )
  }

  return (
    <svg
      aria-hidden="true"
      focusable="false"
      viewBox="0 0 1681 400"
      width={1681}
      height={400}
      className={`block ${className ?? ''}`}
    >
      <defs>
        <clipPath id={clipId} clipPathUnits="objectBoundingBox">
          <polygon points="0,0 1,0 1,0.56 0.27,0.56 0.27,1 0,1" />
        </clipPath>
      </defs>
      <image href={marketryLogo} width={1681} height={400} clipPath={`url(#${clipId})`} />
      <text
        x="30.5%"
        y="60%"
        dominantBaseline="text-before-edge"
        fontSize={117.36}
        fontWeight={500}
        fill="var(--ui-white)"
        className="font-roboto-latin"
      >
        Design Your Market
      </text>
    </svg>
  )
}

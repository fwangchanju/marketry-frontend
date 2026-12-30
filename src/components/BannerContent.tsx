import BannerTypeBadge from '@/components/BannerTypeBadge'
import { NOTICE_BANNER_FONT_SIZE, NOTICE_BANNER_LINE_HEIGHT, NOTICE_BANNER_MAX_LINES, NOTICE_BANNER_TITLE_FONT_SIZE } from '@/utils/noticeBannerMetrics'

// 배지 + 제목 한 줄. 글 배너와 이미지 배너의 이미지 선택 전 미리보기가 같은 크기·굵기·가운데 정렬을 쓴다(2026-12-16 사용자 지시).
export function BannerTitleRow({ type, title }: { type: 'NOTICE' | 'AD'; title: string }) {
  return (
    <div data-banner-title-row="" className="flex w-full min-w-0 items-center justify-center gap-2">
      <BannerTypeBadge type={type} size="normal" label={type === 'NOTICE' ? '공지' : undefined} />
      <p data-banner-title="" className="m-0 min-w-0 truncate font-bold leading-tight" style={{ fontSize: `${NOTICE_BANNER_TITLE_FONT_SIZE}px` }}>{title}</p>
    </div>
  )
}

export function NoticeBanner({ title, text, linkUrl, preview = false }: { title: string; text: string; linkUrl: string | null; preview?: boolean }) {
  // 배치(2026-12-06 사용자 지시): 1줄째 [공지 배지 + 제목], 2줄째부터 본문(최대 2줄). 전부 가로 가운데 정렬.
  // "자세히 보기"는 오른쪽 끝에 따로 띄우고, 링크가 있으면 글 칸 양옆을 같은 폭만큼 비워 가운데가 어긋나지 않게 한다.
  const content = (
    <div className="relative flex h-full w-full items-center justify-center overflow-hidden bg-ui-cream text-ui-background tracking-normal px-5">
      <div data-banner-text-area="" className={`flex min-w-0 flex-1 flex-col items-center text-center ${linkUrl ? 'px-20' : ''}`}>
        <BannerTitleRow type="NOTICE" title={title} />
        {text && <p data-banner-text-body="" className="m-0 w-full whitespace-pre-line text-ui-background/85 [display:-webkit-box] [-webkit-box-orient:vertical] [overflow:hidden] [overflow-wrap:anywhere] font-normal" style={{ fontSize: `${NOTICE_BANNER_FONT_SIZE}px`, lineHeight: `${NOTICE_BANNER_LINE_HEIGHT}px`, WebkitLineClamp: NOTICE_BANNER_MAX_LINES }}>{text}</p>}
      </div>
      {linkUrl && <span className="absolute top-1/2 -translate-y-1/2 whitespace-nowrap font-bold text-brand right-5 text-xs">자세히 보기 ›</span>}
    </div>
  )
  return linkUrl && !preview
    ? <a href={linkUrl} className="block h-full w-full no-underline">{content}</a>
    : content
}


// 그림에 width=728·height=90을 함께 적으면 광고 차단 프로그램(AdGuard 등)이 광고로 보고 숨긴다. 크기는 바깥 칸이 정하므로 여기에는 적지 않는다.
export function BannerImage({ src, title, linkUrl, preview = false }: { src: string; title: string; linkUrl?: string | null; preview?: boolean }) {
  const image = <img src={src} alt={title} className="h-full w-full object-contain" />
  return linkUrl && !preview
    ? <a href={linkUrl} className="block h-full w-full no-underline">{image}</a>
    : image
}

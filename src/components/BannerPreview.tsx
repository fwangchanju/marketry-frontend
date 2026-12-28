import type { AdBannerSize } from '@/components/AdBannerSlot'
import { BannerImage, BannerTitleRow, NoticeBanner } from '@/components/BannerContent'
import { noticeBannerMetrics } from '@/utils/noticeBannerMetrics'

export default function BannerPreview({
  type,
  title,
  text = '',
  linkUrl = null,
  imageUrl,
  size = { width: 728, height: 90 },
  textScalePercent = 100,
  textBold = false,
  emptyMessage = '이미지 없음',
  className = '',
  framed = true,
}: {
  type: 'NOTICE' | 'AD'
  title: string
  text?: string
  // 글 배너에 링크가 있으면 실제 배너처럼 "자세히 보기" 자리를 비운다. 빼먹으면 편집에서 허용한 글이 실제 배너에서 잘린다.
  linkUrl?: string | null
  imageUrl?: string | null
  size?: AdBannerSize
  textScalePercent?: number
  textBold?: boolean
  emptyMessage?: string
  className?: string
  framed?: boolean
}) {
  const emptyAdPreview = framed && type === 'AD' && !imageUrl
  const previewClassName = framed
    ? `flex h-[90px] w-full max-w-[728px] items-center justify-center overflow-hidden border border-ui-border ${emptyAdPreview ? 'bg-ui-cream' : 'bg-ui-panel'} ${className}`
    : `flex h-full w-full items-center justify-center overflow-hidden ${className}`

  return (
    <div className={previewClassName}>
      {type === 'NOTICE'
        ? <NoticeBanner title={title || '제목을 입력해 주세요.'} text={text || '내용을 입력해 주세요.'} linkUrl={linkUrl} size={size} preview textScalePercent={textScalePercent} textBold={textBold} />
        : imageUrl
          ? <BannerImage src={imageUrl} title={title || '이미지 배너'} preview />
          : emptyAdPreview
            ? <div className="w-full px-5 text-ui-background"><BannerTitleRow type="AD" title="파일을 선택해 주세요." titleFontSize={noticeBannerMetrics(size.height).titleFontSize} /></div>
            : <span className="text-center text-sm text-ui-muted">{emptyMessage}</span>}
    </div>
  )
}

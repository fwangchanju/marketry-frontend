// 관리자 화면에서는 배너를 만드는 방식인 텍스트·이미지로 부른다(2026-12-16 사용자 결정, 이미지 배너로 이벤트도 하므로 광고가 아니다).
// 방문자에게 보이는 글 배너만 label로 `공지`를 쓴다.
export default function BannerTypeBadge({ type, size = 'small', label = type === 'NOTICE' ? '텍스트' : '이미지' }: { type: 'NOTICE' | 'AD'; size?: 'small' | 'normal'; label?: string }) {
  const sizeClass = size === 'normal' ? 'h-6 rounded-[4px] px-2 text-sm' : 'h-5 rounded-[4px] px-1.5 text-xs'
  return (
    <span className={`inline-flex shrink-0 items-center justify-center font-semibold leading-none ${sizeClass} ${type === 'NOTICE' ? 'bg-ui-control text-ui-white' : 'bg-admin-only text-ui-background'}`}>
      {label}
    </span>
  )
}

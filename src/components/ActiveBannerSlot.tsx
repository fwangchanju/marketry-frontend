import { useEffect, useState } from 'react'
import { useQuery } from '@tanstack/react-query'
import { getActiveBanners, type ActiveBanner } from '@/api/adminBanners'
import { BannerImage, NoticeBanner } from '@/components/BannerContent'
import AdBannerSlot from '@/components/AdBannerSlot'
import { clockOffset, rotationIndex, untilListRefresh, untilNextRotation } from '@/utils/bannerRotation'

const SLIDE_DURATION_MS = 450

function bannerContent(banner: ActiveBanner) {
  return banner.type === 'AD' && banner.imageUrl ? (
    <BannerImage src={banner.imageUrl} title={banner.title} linkUrl={banner.linkUrl} />
  ) : banner.type === 'NOTICE' ? (
    <NoticeBanner title={banner.title} text={banner.text ?? ''} linkUrl={banner.linkUrl} />
  ) : null
}

// 게재 중인 배너 전체를 한 번 받아 화면이 돌린다. 배너가 바뀔 때마다 서버에 묻지 않는다.
function useCurrentBanner(): ActiveBanner | undefined {
  const { data, dataUpdatedAt } = useQuery({
    queryKey: ['banners', 'active'],
    queryFn: async ({ signal }) => {
      const list = await getActiveBanners(signal)
      return { ...list, clockOffset: clockOffset(list.serverTimeMillis, Date.now()) }
    },
    retry: false,
    staleTime: 0,
    refetchInterval: query => {
      const list = query.state.data
      return untilListRefresh(Date.now() + (list?.clockOffset ?? 0), list?.nextChangeAtMillis ?? null)
    },
  })
  const [tickedAt, setTickedAt] = useState(0)
  const count = data?.banners.length ?? 0
  const intervalSeconds = data?.intervalSeconds ?? 0
  const offset = data?.clockOffset ?? 0
  useEffect(() => {
    if (count < 2) return
    let timer = 0
    const schedule = () => {
      timer = window.setTimeout(() => {
        setTickedAt(Date.now())
        schedule()
      }, untilNextRotation(Date.now() + offset, intervalSeconds) + 20)
    }
    schedule()
    return () => window.clearTimeout(timer)
  }, [count, intervalSeconds, offset])

  if (!data || count === 0) return undefined
  return data.banners[rotationIndex(Math.max(tickedAt, dataUpdatedAt) + offset, intervalSeconds, count)]
}

export default function ActiveBannerSlot() {
  const data = useCurrentBanner()
  const [transition, setTransition] = useState<{ current: ActiveBanner | undefined; outgoing: ActiveBanner | null }>(() => ({ current: data, outgoing: null }))
  if (transition.current !== data) {
    const outgoing = transition.current && data && transition.current.id !== data.id ? transition.current : null
    setTransition({ current: data, outgoing })
  }
  useEffect(() => {
    if (!transition.outgoing) return
    const timer = window.setTimeout(() => setTransition(current => ({ ...current, outgoing: null })), SLIDE_DURATION_MS)
    return () => window.clearTimeout(timer)
  }, [transition.outgoing])

  const banner = transition.current
  const outgoingBanner = transition.outgoing
  if (!banner) return null
  return (
    <AdBannerSlot>
      <div className="relative h-full w-full overflow-hidden">
        {outgoingBanner && <div className="active-banner-slide-out absolute inset-0">{bannerContent(outgoingBanner)}</div>}
        <div className={outgoingBanner ? 'active-banner-slide-in absolute inset-0' : 'h-full w-full'}>{bannerContent(banner)}</div>
      </div>
    </AdBannerSlot>
  )
}

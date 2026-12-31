import type { Dispatch, SetStateAction } from 'react'
import { useSession } from '@/hooks/useSession'
import { useTransientSetting } from '@/hooks/useTransientSetting'
import { isAdminSession } from '@/utils/adminAccess'
import type { DepthMetric } from '@/utils/heatmapTypes'

const DEFAULT_DEPTH_METRIC: DepthMetric = 'weightedAvgChangeRate'

// 지도의 그룹명 옆에 적을 값. 관리자만 관리자 탭에서 잠깐 바꿔 보고 저장하지 않는다(2027-01-01 사용자 결정).
// 그 밖의 사용자와 텔레그램은 예전에 저장한 값이 있어도 늘 시총 가중 등락률이다. 네 국가가 같은 값을 본다.
export function useDepthMetric(): [DepthMetric, Dispatch<SetStateAction<DepthMetric>>] {
  const isAdmin = isAdminSession(useSession().data)
  const [chosen, setChosen] = useTransientSetting<DepthMetric>('map.depthMetric', DEFAULT_DEPTH_METRIC)
  return [isAdmin ? chosen : DEFAULT_DEPTH_METRIC, setChosen]
}

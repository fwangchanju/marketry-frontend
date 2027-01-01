import MobileScreen from '@/components/MobileScreen'
import { useKoreaMobileData } from '@/markets/useKoreaMobileData'

// 한국 MOBILE 그룹 등락률의 데이터를 공통 화면에 넘긴다.
export default function KoreaMobile() {
  return <MobileScreen data={useKoreaMobileData()} />
}

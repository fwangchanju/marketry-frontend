import { useTransientSetting } from '@/hooks/useTransientSetting'

// MOBILE MAP의 그룹 보기 — MAP과, GRAPH에서 MAP으로 밀 때의 미리보기가 같은 값을 쓴다.
// 저장하지 않는다(2027-01-01 사용자 결정). 페이지·국가를 옮길 때는 이어지고, 새로고침하거나 새로 열면 종목 지도다.
export function useMobileGroupView() {
  return useTransientSetting('mobile.groupView', false)
}

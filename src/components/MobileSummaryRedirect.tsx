import { Navigate, useLocation } from 'react-router-dom'

// MOBILE에는 SUMMARY 화면이 없다. 예전 그룹 지도(SECTOR)는 MAP의 그룹 보기로 합쳐서, SUMMARY 주소로 들어오면 같은 시장의 MAP을 연다(2026-12-24 사용자 결정).
export default function MobileSummaryRedirect() {
  const { pathname, search, hash } = useLocation()
  return <Navigate to={{ pathname: pathname.replace(/^\/summary/, '/map'), search, hash }} replace />
}

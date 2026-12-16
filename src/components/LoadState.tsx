import MainAreaLoading from '@/components/MainAreaLoading'
import Spinner from '@/components/Spinner'

// 불러오는 중·불러오기 실패 안내는 모두 이 파일의 부품으로 그린다(2026-12-16 사용자 결정).
// 화면마다 문구와 자리를 직접 적어서, 새 화면을 만들 때마다 안내가 왼쪽 위에 글자로만 나오는 일이 되풀이됐다.
// 다른 파일에서 문구를 직접 적으면 src/utils/loadState.test.mjs가 실패한다.
const LOAD_ERROR_MESSAGE = '데이터를 불러오지 못했습니다.'

// 메인 영역 한가운데의 로딩 원.
export function MainLoading({ showElapsed = true }: { showElapsed?: boolean }) {
  return <MainAreaLoading><Spinner delayReveal showElapsed={showElapsed} /></MainAreaLoading>
}

// 메인 영역 한가운데의 실패 로고와 "다시 불러오기". 제목이 있는 화면은 실패한 동안 제목을 빼서 낮은 창에서 겹치지 않게 한다.
export function MainLoadError({ onRetry }: { onRetry?: () => void }) {
  return <MainAreaLoading><LoadErrorLogo onRetry={onRetry} /></MainAreaLoading>
}

// 달력·MOBILE 판처럼 가운데 자리를 부모가 정하는 곳의 실패 로고.
export function LoadErrorLogo({ onRetry, className }: { onRetry?: () => void; className?: string }) {
  return <Spinner errorMessage={LOAD_ERROR_MESSAGE} onRetry={onRetry} className={className} />
}

// 로고가 들어갈 수 없는 작은 칸(STATS 칸·설정창 목록·드롭다운)의 짧은 글자. 자리는 부모가, 크기와 색은 className이 정한다.
export function LoadNote({ state, hint, className }: { state: 'loading' | 'error'; hint?: string; className?: string }) {
  return (
    <span role={state === 'error' ? 'alert' : 'status'} className={className}>
      {state === 'error' ? '불러오지 못했습니다.' : '불러오는 중입니다.'}{hint && ` ${hint}`}
    </span>
  )
}

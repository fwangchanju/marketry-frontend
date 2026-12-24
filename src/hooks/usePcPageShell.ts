import { useRef } from 'react'
import { useScreenshotShare } from '@/hooks/useScreenshotShare'
import { useSettingsPanelOpen } from '@/hooks/useSettingsPanelOpen'
import { useSettingsPanelSide } from '@/hooks/useSettingsPanelSide'

// PC 화면 틀(PcPageShell)이 쓰는 상태 — 메인 영역 자리, 스크린샷 창, 설정창 열림과 좌우.
// 화면이 메인 영역이나 스크린샷 상태를 직접 봐야 할 때만 불러서 PcPageShell의 shell로 넘긴다. 아니면 틀이 스스로 만든다.
export function usePcPageShell() {
  const mainRef = useRef<HTMLElement>(null)
  const share = useScreenshotShare()
  const side = useSettingsPanelSide()
  // 열림 상태는 모든 화면의 설정창이 같은 저장값을 쓴다.
  const [isPanelOpen, setIsPanelOpen] = useSettingsPanelOpen()
  return { mainRef, share, side, isPanelOpen, setIsPanelOpen }
}

export type PcPageShellState = ReturnType<typeof usePcPageShell>

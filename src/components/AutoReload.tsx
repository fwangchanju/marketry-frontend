import { useEffect, useLayoutEffect, useRef } from 'react'
import { useLocation } from 'react-router-dom'
import queryClient from '@/api/queryClient'
import { hasDateSelection } from '@/hooks/useDateSelection'
import { CHECK_INTERVAL_MS, SPREAD_MS, VERSION_URL, claimReload, isIdleReloadDue, isReloadHeld, parseVersion } from '@/utils/autoReload'
import { hasDrafts } from '@/utils/settingsDraft'

// 이 탭이 열 때 받은 버전. 개발 서버에는 없어서 자동 새로고침도 켜지지 않는다.
const runningVersion = () => document.querySelector<HTMLMetaElement>('meta[name="app-version"]')?.content ?? null

const INPUT_EVENTS = ['pointermove', 'pointerdown', 'touchstart', 'touchmove', 'wheel', 'keydown', 'input'] as const
// 마우스를 올려 둔 동안 떠 있는 툴팁(pointer-events-none)은 열린 창으로 보지 않는다. 지도 위에 마우스를 둔 채 자리를 비울 수 있다.
const OPEN_WINDOW_SELECTOR = '[role="dialog"], [role="alertdialog"], [data-heatmap-popup]:not(.pointer-events-none), .fixed.inset-0'

type TextField = HTMLInputElement | HTMLTextAreaElement
const isTextField = (target: EventTarget | null): target is TextField =>
  target instanceof HTMLTextAreaElement || (target instanceof HTMLInputElement && !['range', 'checkbox', 'radio', 'button', 'file'].includes(target.type))

// 새로고침하면 메모리에만 있던 값이 사라지는 상태 — 저장 전 설정, 달력에서 고른 지난 날짜·기간, 진행 중인 저장.
const wouldLoseState = () => hasDrafts() || hasDateSelection() || queryClient.isMutating() > 0 || isReloadHeld()

// 열어 둔 탭을 새 버전으로 바꾼다 — 1분 동안 입력이 없으면 보던 주소 그대로, 다른 페이지로 가면 가려던 주소로 새로고침한다.
export default function AutoReload() {
  const { pathname } = useLocation()
  const newVersionRef = useRef<string | null>(null)
  const shownPathRef = useRef(pathname)

  useLayoutEffect(() => {
    if (shownPathRef.current === pathname) return
    shownPathRef.current = pathname
    const version = newVersionRef.current
    if (version === null || wouldLoseState() || !navigator.onLine) return
    if (claimReload(version, () => window.sessionStorage)) window.location.reload()
  }, [pathname])

  useEffect(() => {
    const running = runningVersion()
    // 텔레그램 캡처(?capture) 화면은 찍는 도중에 바뀌면 안 된다.
    if (running === null || new URLSearchParams(window.location.search).has('capture')) return
    let lastInputAt = Date.now()
    let readyAt = 0
    let isChecking = false
    let wasHidden = document.hidden
    const typedFields = new Set<TextField>()

    const handleInput = (event: Event) => {
      lastInputAt = Date.now()
      if (event.type === 'input' && isTextField(event.target)) typedFields.add(event.target)
    }
    const isTyping = () => {
      for (const field of typedFields) if (!field.isConnected || field.value === '') typedFields.delete(field)
      return typedFields.size > 0
    }
    const isHeld = () => wouldLoseState() || isTyping() || document.fullscreenElement !== null || document.querySelector(OPEN_WINDOW_SELECTOR) !== null

    const reloadIfDue = () => {
      const version = newVersionRef.current
      if (version === null || !navigator.onLine) return
      if (!isIdleReloadDue({ now: Date.now(), lastInputAt, readyAt, isVisible: !document.hidden, isHeld: isHeld() })) return
      if (claimReload(version, () => window.sessionStorage)) window.location.reload()
    }
    const check = async (spreadMs: number) => {
      if (document.hidden || isChecking) return
      isChecking = true
      try {
        const response = await fetch(VERSION_URL, { cache: 'no-store' })
        const latest = response.ok ? parseVersion(await response.text()) : null
        if (latest === null) return
        if (latest === running) newVersionRef.current = null
        else if (latest !== newVersionRef.current) {
          newVersionRef.current = latest
          readyAt = Date.now() + Math.random() * spreadMs
        }
      } catch {
        // 확인하지 못하면 다음 차례에 다시 본다.
      } finally {
        isChecking = false
      }
      reloadIfDue()
    }
    const handleVisibility = () => {
      const isReturning = wasHidden && !document.hidden
      wasHidden = document.hidden
      // 돌아오는 때는 사람마다 달라서 어긋나게 하지 않고 바로 바꾼다.
      if (isReturning) void check(0)
    }

    const checkTimer = window.setInterval(() => void check(SPREAD_MS), CHECK_INTERVAL_MS)
    const reloadTimer = window.setInterval(reloadIfDue, 5_000)
    INPUT_EVENTS.forEach(type => window.addEventListener(type, handleInput, { capture: true, passive: true }))
    document.addEventListener('visibilitychange', handleVisibility)
    return () => {
      window.clearInterval(checkTimer)
      window.clearInterval(reloadTimer)
      INPUT_EVENTS.forEach(type => window.removeEventListener(type, handleInput, { capture: true }))
      document.removeEventListener('visibilitychange', handleVisibility)
    }
  }, [])

  return null
}

import type { ReactNode } from 'react'

// TONIGHT 묶음 이름과 HOME 맨 위 칸 제목(2027-01-02 사용자 결정) 앞의 선 아이콘(2026-12-26 사용자 결정). 왼쪽 메뉴처럼 선으로만 그리고 이름보다 옅다. 미국 지도는 가로로 길어 폭만 29px이고 나머지는 20px이다.
const DEFAULT_SHAPE = { viewBox: '0 0 24 24', strokeWidth: 1.6, className: 'h-5 w-5' }
// HOME 칸 제목은 글자가 더 작아 아이콘도 툴바의 달력처럼 15px이다(2027-01-02 사용자 결정). 선 굵기는 다른 아이콘과 같게 보인다.
const HOME_SHAPE = { viewBox: '2 2 20 20', strokeWidth: 1.78, className: 'h-[15px] w-[15px]' }
const ICONS: Record<string, { viewBox: string; strokeWidth: number; className: string; body: ReactNode }> = {
  '미국 시장': {
    viewBox: '0 4 24 16',
    strokeWidth: 1.3,
    className: 'h-[19.3px] w-[29px]',
    body: <path d="M1.0 5.7L1.7 5.4L12.2 5.4L13.5 6.5L15.0 6.2L16.3 6.7L15.1 7.5L15.2 8.9L15.7 8.0L16.2 6.9L17.1 8.0L16.9 8.9L18.4 8.4L19.5 7.9L20.0 7.3L21.3 7.3L22.2 6.2L23.0 7.4L21.6 8.2L21.9 8.9L20.3 9.5L19.6 11.1L19.7 12.0L17.6 13.8L18.0 16.0L17.8 16.9L17.0 15.5L16.5 14.6L14.5 14.5L12.7 14.8L11.5 15.7L11.4 16.5L10.6 16.1L9.9 14.7L9.2 15.1L7.9 13.7L6.2 13.9L4.8 13.4L3.9 13.4L2.6 12.3L1.9 11.1L1.2 9.6L1.3 6.8Z" />,
  },
  '반도체': { ...DEFAULT_SHAPE, body: <><rect x="6" y="6" width="12" height="12" rx="1.5"/><rect x="10" y="10" width="4" height="4"/><path d="M9 6V3M15 6V3M9 21v-3M15 21v-3M6 9H3M6 15H3M21 9h-3M21 15h-3"/></> },
  '환율·금리': { ...DEFAULT_SHAPE, body: <><circle cx="12" cy="12" r="9"/><path d="M15 9.2c-.5-1-1.6-1.5-3-1.5-1.700 0-3 .8-3 2.100 0 3 6 1.500 6 4.400 0 1.300-1.300 2.100-3 2.100-1.500 0-2.700-.6-3.200-1.700M12 6v12"/></> },
  // 왼쪽 메뉴의 CALENDAR와 같은 그림이다.
  '주요 일정': { ...HOME_SHAPE, body: <path d="M5 4h14a2 2 0 0 1 2 2v14a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V6a2 2 0 0 1 2-2zM16 2v4M8 2v4M3 10h18" /> },
  '간밤 해외 지표': { ...HOME_SHAPE, body: <path d="M12 3a6 6 0 0 0 9 9 9 9 0 1 1-9-9Z" /> },
  '상품': { ...DEFAULT_SHAPE, body: <><ellipse cx="12" cy="5" rx="7" ry="2.500"/><path d="M5 5v14c0 1.400 3.100 2.500 7 2.500s7-1.100 7-2.500V5M5 9.700c0 1.400 3.100 2.500 7 2.500s7-1.100 7-2.500M5 14.400c0 1.400 3.100 2.500 7 2.500s7-1.100 7-2.500"/></> },
}

export default function TonightGroupIcon({ group }: { group: string }) {
  const icon = ICONS[group]
  if (!icon) return null
  return (
    <svg viewBox={icon.viewBox} fill="none" stroke="currentColor" strokeWidth={icon.strokeWidth} strokeLinecap="round" strokeLinejoin="round" aria-hidden="true" className={`shrink-0 text-ui-muted ${icon.className}`}>
      {icon.body}
    </svg>
  )
}

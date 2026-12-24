import { useId, useMemo } from 'react'
import { flowShape, type FlowSeries } from '@/utils/dayFlow'

// 하루 흐름 선 — 점선은 전일 종가다. 위는 상승색, 아래는 하락색이고 끝점은 마지막 값이다(COMPARE는 끝점 없이 선만 그린다). 크기는 부모 칸을 채운다.
export default function FlowLine({ series, slotCount, upColor, downColor, showEnd = true }: { series: FlowSeries | undefined; slotCount: number; upColor: string; downColor: string; showEnd?: boolean }) {
  const id = useId()
  const shape = useMemo(() => (series ? flowShape(series, slotCount) : null), [series, slotCount])
  if (shape === null) return null
  const parts = [
    { key: 'up', color: upColor, y: -10, height: shape.zeroY + 10 },
    { key: 'down', color: downColor, y: shape.zeroY, height: 110 - shape.zeroY },
  ]
  return (
    // 끝점이 잘리지 않게 오른쪽 6px, 위아래 5px을 비운다.
    <div aria-hidden="true" className="relative h-full w-full py-[5px] pr-1.5">
      <div className="relative h-full w-full">
        <svg viewBox="0 0 100 100" preserveAspectRatio="none" className="absolute inset-0 h-full w-full overflow-visible">
          {parts.map(part => (
            <g key={part.key}>
              <clipPath id={`${id}-${part.key}`}><rect x="-5" y={part.y} width="110" height={part.height} /></clipPath>
              <g clipPath={`url(#${id}-${part.key})`}>
                <path d={shape.area} fill={part.color} fillOpacity={0.28} />
                <path d={shape.line} fill="none" stroke={part.color} strokeWidth={1.5} strokeLinejoin="round" vectorEffect="non-scaling-stroke" />
              </g>
            </g>
          ))}
          <path d={`M0 ${shape.zeroY}H100`} stroke="var(--ui-muted)" strokeWidth={1} strokeDasharray="2 3" vectorEffect="non-scaling-stroke" />
        </svg>
        {showEnd && <span
          className="absolute h-1.5 w-1.5 -translate-x-1/2 -translate-y-1/2 rounded-full"
          style={{ left: `${shape.end.x}%`, top: `${shape.end.y}%`, backgroundColor: shape.end.y <= shape.zeroY ? upColor : downColor }}
        />}
      </div>
    </div>
  )
}

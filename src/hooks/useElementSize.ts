import { useLayoutEffect, useState, type RefObject } from 'react'

// 요소의 안쪽 크기(clientWidth·clientHeight)를 재고, 크기가 바뀌면 다시 잰다. 재기 전에는 0이다.
// isPresent: 요소가 나중에 생기는 화면(빈 안내가 먼저 나오는 그래프)은 요소가 그려지는지를 넘겨 생길 때 다시 재게 한다.
export function useElementSize(ref: RefObject<HTMLElement | null>, isPresent = true): { width: number; height: number } {
  const [size, setSize] = useState({ width: 0, height: 0 })
  useLayoutEffect(() => {
    const element = ref.current
    if (!isPresent || !element) return
    const measure = () => {
      const { clientWidth: width, clientHeight: height } = element
      setSize(previous => (previous.width === width && previous.height === height ? previous : { width, height }))
    }
    measure()
    const observer = new ResizeObserver(measure)
    observer.observe(element)
    return () => observer.disconnect()
  }, [ref, isPresent])
  return size
}

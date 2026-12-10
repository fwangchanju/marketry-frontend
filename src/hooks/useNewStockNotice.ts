import { useEffect } from 'react'
import { useSession } from '@/hooks/useSession'
import { appAlert } from '@/utils/appDialogBus'
import { NEW_INCLUSION_SECTOR_NAME, NEW_LISTING_SECTOR_NAME } from '@/utils/protectedSector'

type NoticeSector = { id: number; parentId: number | null; name: string }

// 이번 방문에서 이미 확인한 시장. 같은 방문 중 화면을 다시 그려도 두 번 띄우지 않는다.
const checkedThisVisit = new Set<string>()

const storageKey = (userId: number, market: string) => `stock.newNotice.seen.${userId}.${market}`

function readSeen(key: string): Set<string> | null {
  try {
    const raw = localStorage.getItem(key)
    return raw === null ? null : new Set(JSON.parse(raw) as string[])
  } catch {
    return null
  }
}

function writeSeen(key: string, codes: readonly string[]): void {
  try {
    localStorage.setItem(key, JSON.stringify(codes))
  } catch {
    // 저장소가 막힌 브라우저(프라이빗 모드 등)에서는 기억하지 못한다 — 조용히 넘긴다.
  }
}

// 내 기준 STOCK에 들어올 때 신규 상장(한국·대만)·신규 편입(일본·미국) 그룹에 아직 못 본 종목이 있으면 알린다(2026-12-06 사용자 결정).
// 본 종목은 이 브라우저에 사용자·시장별로 기억한다. 처음 들어올 때는 지금 담긴 종목을 본 것으로 기록만 하고 띄우지 않는다.
// market: 시장 구분 값. sectors: 내 기준 업종 목록. sectorIdByCode: 종목마다 담긴 업종 번호. 아직 모르면 undefined. isActive: 내 기준이고 자료가 다 온 상태.
export function useNewStockNotice({ market, sectors, sectorIdByCode, isActive }: {
  market: string
  sectors: readonly NoticeSector[] | undefined
  sectorIdByCode: ReadonlyMap<string, number | null> | undefined
  isActive: boolean
}) {
  const userId = useSession().data?.userId ?? null

  useEffect(() => {
    if (!isActive || userId === null || sectors === undefined || sectorIdByCode === undefined) return
    const visitKey = `${userId}.${market}`
    if (checkedThisVisit.has(visitKey)) return
    const groupName = market === 'KOREA' || market === 'TAIWAN' ? NEW_LISTING_SECTOR_NAME : NEW_INCLUSION_SECTOR_NAME
    const group = sectors.find(item => item.parentId === null && item.name === groupName)
    if (!group) return
    checkedThisVisit.add(visitKey)

    const codes = [...sectorIdByCode].filter(([, sectorId]) => sectorId === group.id).map(([code]) => code).sort()
    const key = storageKey(userId, market)
    const seen = readSeen(key)
    // 그룹에서 빠진 종목은 잊는다 — 다시 들어오면 새 종목으로 알린다.
    writeSeen(key, codes)
    if (seen === null) return
    const added = codes.filter(code => !seen.has(code)).length
    if (added > 0) void appAlert(`[${groupName}]\n그룹에 ${added.toLocaleString('ko-KR')}종목이 추가되었습니다.`, { title: groupName })
  }, [isActive, userId, market, sectors, sectorIdByCode])
}

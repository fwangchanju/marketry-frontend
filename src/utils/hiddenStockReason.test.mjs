import assert from 'node:assert/strict'
import test from 'node:test'
import { collectHiddenReasons, collectSuspendedNodes } from './hiddenStockReason.ts'

const item = (stockCode, totalMarketValue) => ({ stockCode, totalMarketValue, marketValueTier: '' })
const node = (sectorId, items, children = []) => ({ sectorId, items, children })
const exclusions = Object.assign(new Set(), { marketValueRange: { min: 100, max: null } })
const collect = (options = {}) => collectHiddenReasons({
  nodes: [node(1, [item('shown', 500), item('small', 50), item('flat', 500), item('zero', 0)]), node(2, [], [node(3, [item('excluded', 50)])])],
  suspendedNodes: [node(9, [item('halted', 50)])],
  shownCodes: new Set(['shown']),
  excludedSectorIds: new Set([2]),
  exclusions,
  isDirectionFiltered: true,
  ...options,
})

test('지도에 없는 종목마다 먼저 걸리는 이유 하나를 준다', () => {
  assert.deepEqual(Object.fromEntries(collect()), {
    small: '시가총액 제외', flat: '등락 방향 제외', zero: '지도에 없음', excluded: '그룹 제외', halted: '거래 정지',
  })
})

test('등락 방향을 끄면 그 이유를 쓰지 않는다', () => {
  assert.equal(collect({ isDirectionFiltered: false }).get('flat'), '지도에 없음')
})

test('거래 정지로 빠진 종목은 지도 자료에 없는 종목만 남긴다', () => {
  const named = (sectorName, items) => ({ ...node(1, items), sectorName })
  const full = [named('반도체', [item('a', 1), item('halted1', 1)]), named('거래 정지', [item('halted2', 1), item('resumed', 1)]), named('금융', [item('b', 1)])]
  const map = [named('반도체', [item('a', 1)]), named('거래 정지', [item('resumed', 1)]), named('금융', [item('b', 1)])]
  const codes = nodes => nodes.flatMap(entry => entry.items.map(stock => stock.stockCode))
  assert.deepEqual(codes(collectSuspendedNodes(full, map, false)), ['halted1', 'halted2'])
  assert.deepEqual(codes(collectSuspendedNodes(full, map, true)), ['halted2'])
})

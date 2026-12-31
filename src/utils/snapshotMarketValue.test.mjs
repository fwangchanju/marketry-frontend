import assert from 'node:assert/strict'
import { test } from 'node:test'
import { snapshotCountRange, snapshotCountRangeLabel, snapshotMarketValueSteps } from './snapshotMarketValue.ts'
import { JAPAN_MAP_DRAFT_KEY_MAP } from './japanMapSettings.ts'
import { USA_MAP_DRAFT_KEY_MAP } from './usaMapSettings.ts'
import { draftScopeOfKeyMap } from './settingsDraft.ts'

const tree = count => [{ items: [], children: [{ children: [], items: Array.from({ length: count }, (_, i) => ({ totalMarketValue: (i + 1) * 10 })) }] }]

test('종목 수 칸의 하한은 그 순위 종목의 시가총액이다', () => {
  assert.deepEqual(snapshotMarketValueSteps(tree(500)).map(step => step.thresholdValue), [0, 2010, 3010, 4010, 4510])
})

test('종목이 칸보다 적으면 전체가 들어간다', () => {
  assert.deepEqual(snapshotMarketValueSteps(tree(102)).map(step => step.thresholdValue), [0, 0, 0, 30, 530])
  assert.deepEqual(snapshotMarketValueSteps([]).map(step => step.thresholdValue), [0, 0, 0, 0, 0])
})

test('금액으로 저장한 옛 값은 처음 값(상위 200개)으로 본다', () => {
  for (const old of [0, 50e9, 30e9, undefined, null]) assert.deepEqual(snapshotCountRange(old, 1e12), { count: 200, skip: null })
  assert.deepEqual(snapshotCountRange(500, null), { count: 500, skip: null })
  assert.deepEqual(snapshotCountRange(300, 50), { count: 300, skip: 50 })
  assert.deepEqual(snapshotCountRange(100, 100), { count: 100, skip: null })
})

test('범위 이름', () => {
  assert.equal(snapshotCountRangeLabel('japan.mine.', 200, null), '상위 200개')
  assert.equal(snapshotCountRangeLabel('japan.mine.', 500, null), '상위 500개')
  assert.equal(snapshotCountRangeLabel('taiwan.mine.', 300, 50), '51위 ~ 300위')
  assert.equal(snapshotCountRangeLabel('taiwan.mine.', 500, 100), '101위 ~ 500위')
})

test('미국은 500개가 넘어 첫 칸을 전체로 적는다', () => {
  assert.equal(snapshotCountRangeLabel('usa.mine.', 500, null), '전체')
  assert.equal(snapshotCountRangeLabel('usa.marketry.', 500, 100), '101위부터 전체')
  assert.equal(snapshotCountRangeLabel('usa.', 300, null), '상위 300개')
  assert.equal(snapshotMarketValueSteps(tree(523))[0].thresholdValue, 0)
})

test('시가총액 범위 변경 점 이름은 시장별 범위(japan·usa)로 센다', () => {
  assert.equal(JAPAN_MAP_DRAFT_KEY_MAP['heatmap.tierRangeMinValue'], 'japan.mine.tierRangeMinValue')
  assert.equal(USA_MAP_DRAFT_KEY_MAP['heatmap.tierRangeMaxValue'], 'usa.mine.tierRangeMaxValue')
  assert.equal(draftScopeOfKeyMap(JAPAN_MAP_DRAFT_KEY_MAP), 'japan')
  assert.equal(draftScopeOfKeyMap(USA_MAP_DRAFT_KEY_MAP), 'usa')
})

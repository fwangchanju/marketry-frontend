import assert from 'node:assert/strict'
import { test } from 'node:test'
import { createDefaultColorScale, resolveHeatmapColor } from './heatmapColorScale.ts'

test('5퍼센트 경계가 없어도 달력의 휴장 색을 계산한다', () => {
  const scale = createDefaultColorScale()
  assert.equal(resolveHeatmapColor(5, scale), '#bc2f2f')
  scale.thresholds = scale.thresholds.map(item => Math.abs(item.thresholdPercent) === 5
    ? { ...item, thresholdPercent: Math.sign(item.thresholdPercent) * 6 }
    : item)
  assert.match(resolveHeatmapColor(5, scale), /^#[0-9a-f]{6}$/)
})

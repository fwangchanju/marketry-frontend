import assert from 'node:assert/strict'
import { test } from 'node:test'
import { applyPreferenceEntries, preferenceDifference, toPreferenceChanges } from './preferenceChanges.ts'
import { readBrowserSettings } from './browserSettings.ts'

test('바꾼 값과 지울 이름을 나눈다(null은 값, 나중 것이 이긴다)', () => {
  assert.deepEqual(toPreferenceChanges([['a', 1], ['b', null], ['c', undefined], ['a', undefined], ['c', 2]]), { values: { b: null, c: 2 }, removedKeys: ['a'] })
  assert.deepEqual(applyPreferenceEntries({ a: 1, k: 9 }, [['a', undefined], ['b', 2]]), { k: 9, b: 2 })
  assert.deepEqual(preferenceDifference({ a: 1, b: 2, c: [1] }, { b: 3, c: [1], d: null }), [['a', undefined], ['b', 3], ['d', null]])
})

test('이 브라우저의 옛 설정을 저장 이름으로 읽고 깨진 값은 뺀다', () => {
  const data = { 'settings.browser.v1.korea.marketry.topPickCount': '3', 'chart.trigger': '"click"', 'settings.browser.v1.bad': '{', other: '1' }
  const keys = Object.keys(data)
  const storage = { length: keys.length, key: index => keys[index], getItem: key => data[key] }
  assert.deepEqual(readBrowserSettings(storage), { 'korea.marketry.topPickCount': 3, 'common.stockChartTrigger': 'click' })
  assert.deepEqual(readBrowserSettings(null), {})
})

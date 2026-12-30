import assert from 'node:assert/strict'
import { test } from 'node:test'
import { shownRate, toValueLabel } from './rankValueLabel.ts'

test('0.0으로 적히는 등락률에는 부호를 붙이지 않는다', () => {
  assert.equal(toValueLabel(-0.04, 1), '0.0')
  assert.equal(toValueLabel(0.04, 1), '0.0')
  assert.equal(toValueLabel(-0, 1), '0.0')
  assert.ok(Object.is(shownRate(-0.04, 1), 0))
})

test('0.1부터는 부호를 그대로 붙인다', () => {
  assert.equal(toValueLabel(-0.06, 1), '-0.1')
  assert.equal(toValueLabel(0.06, 1), '+0.1')
  assert.equal(toValueLabel(-12.34, 1), '-12.3')
})

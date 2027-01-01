import assert from 'node:assert/strict'
import test from 'node:test'
import { isSameValue } from './isSameValue.ts'

test('적힌 순서만 다른 태그는 같은 값이고, 값이나 배열 순서가 다르면 다른 값이다', () => {
  assert.equal(isSameValue({ a: 1, b: 2 }, { b: 2, a: 1 }), true)
  assert.equal(isSameValue({}, {}), true)
  assert.equal(isSameValue({ a: 1 }, { a: 2 }), false)
  assert.equal(isSameValue({ a: 1 }, {}), false)
  assert.equal(isSameValue([1, 2], [2, 1]), false)
  assert.equal(isSameValue(null, -1), false)
})

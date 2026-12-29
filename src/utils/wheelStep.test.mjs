import assert from 'node:assert/strict'
import test from 'node:test'
import { stepItem, wheelStep } from './wheelStep.ts'

test('한 번 굴리는 동안 이어지는 이벤트는 한 칸으로 센다', () => {
  assert.equal(wheelStep(100, 1000, -Infinity), 1)
  assert.equal(wheelStep(100, 1050, 1000), 0)
  assert.equal(wheelStep(-4, 1300, 1050), -1)
  assert.equal(wheelStep(0, 2000, 1300), 0)
})

test('끝에서는 처음으로 돌아가고, 목록에 없는 화면은 맨 앞으로 본다', () => {
  const items = active => ['한국', '일본', '대만', '미국'].map(name => ({ name, active: name === active }))
  assert.equal(stepItem(items('대만'), 1).name, '미국')
  assert.equal(stepItem(items('미국'), 1).name, '한국')
  assert.equal(stepItem(items('한국'), -1).name, '미국')
  assert.equal(stepItem(items('코스피'), 1).name, '일본')
})

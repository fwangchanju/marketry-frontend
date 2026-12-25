import assert from 'node:assert/strict'
import { readFileSync, readdirSync } from 'node:fs'
import test from 'node:test'

const root = new URL('../', import.meta.url)
const files = readdirSync(root, { recursive: true }).filter(name => /\.tsx?$/.test(name))

test('뜨는 창은 바탕과 그림자를 따로 적지 않고 popupStyle.ts의 틀을 쓴다', () => {
  const own = files.filter(name => !name.endsWith('popupStyle.ts') && readFileSync(new URL(name, root), 'utf8').split('\n').some(line => /bg-ui-panel|--ui-panel\)\]|bg-ui-popup |--ui-popup\)/.test(line) && /shadow-(lg|xl|2xl)/.test(line)))
  assert.deepEqual(own, [])
})

test('팝업 색은 index.css의 팝업 색 묶음에서만 정한다', () => {
  const css = readFileSync(new URL('index.css', root), 'utf8')
  for (const name of ['--ui-popup', '--ui-popup-ink', '--ui-popup-muted']) assert.equal(css.split(`${name}:`).length - 1, 1, name)
  const direct = files.filter(name => /--ui-popup-(ink|muted)|--ui-popup\)/.test(readFileSync(new URL(name, root), 'utf8')))
  assert.deepEqual(direct, [])
})

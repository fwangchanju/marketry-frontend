import assert from 'node:assert/strict'
import { readFileSync, readdirSync } from 'node:fs'
import test from 'node:test'
import { DEFAULT_MINUS_THRESHOLDS, DEFAULT_PLUS_THRESHOLDS } from './heatmapColorScale.ts'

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

// 바탕색을 바꾸면 그 위의 글자·호버가 옅어지는지 잡는다(2026-12-26, 어두운 팝업을 크림색으로 바꿀 때 놓쳤다).
const css = readFileSync(new URL('index.css', root), 'utf8')
const hexToRgb = hex => [1, 3, 5].map(at => parseInt(hex.slice(at, at + 2), 16))
const mix = (a, b, ratio) => a.map((value, index) => value * ratio + b[index] * (1 - ratio))
function colorOf(value) {
  if (value.startsWith('#')) return hexToRgb(value)
  const name = value.match(/^var\((--[\w-]+)\)$/)?.[1]
  if (name) return colorOf(css.match(new RegExp(`^  ${name}: ([^;]+);`, 'm'))[1])
  const [, a, percent, b] = value.match(/^color-mix\(in srgb, (.+?) (\d+)%, (.+)\)$/)
  return mix(colorOf(a), colorOf(b), percent / 100)
}
const luminance = rgb => {
  const [r, g, b] = rgb.map(value => (value / 255 <= 0.04045 ? value / 255 / 12.92 : ((value / 255 + 0.055) / 1.055) ** 2.4))
  return 0.2126 * r + 0.7152 * g + 0.0722 * b
}
const contrast = (a, b) => {
  const [high, low] = [luminance(a), luminance(b)].sort((x, y) => y - x)
  return (high + 0.05) / (low + 0.05)
}
const paper = colorOf('var(--ui-popup)')
const ink = colorOf('var(--ui-popup-ink)')

test('팝업 바탕 위의 글자는 모두 명암비 4.5를 넘는다', () => {
  for (const name of ['ink', 'muted', 'accent', 'purple', 'error']) {
    const ratio = contrast(colorOf(`var(--ui-popup-${name})`), paper)
    assert.ok(ratio >= 4.5, `--ui-popup-${name}: ${ratio.toFixed(2)}`)
  }
  assert.ok(contrast(colorOf('var(--ui-popup-yellow)'), paper) >= 3, '--ui-popup-yellow(점)')
  for (const { color } of [DEFAULT_PLUS_THRESHOLDS, DEFAULT_MINUS_THRESHOLDS].map(list => list.reduce((best, item) => (Math.abs(item.thresholdPercent) <= 8 && Math.abs(item.thresholdPercent) > Math.abs(best.thresholdPercent) ? item : best)))) {
    const ratio = contrast(mix(hexToRgb(color), ink, 0.85), paper)
    assert.ok(ratio >= 4.5, `등락색 ${color}: ${ratio.toFixed(2)}`)
  }
})

test('팝업 목록 줄의 호버는 바탕과 구분되고 그 위의 글자도 읽힌다', () => {
  const percent = Number(css.match(/--ui-popup-row-hover: color-mix\(in srgb, var\(--ui-popup-ink\) (\d+)%, transparent\)/)[1])
  const hover = mix(ink, paper, percent / 100)
  assert.ok(contrast(hover, paper) >= 1.4, `호버와 바탕: ${contrast(hover, paper).toFixed(2)}`)
  assert.ok(contrast(ink, hover) >= 4.5, `호버 위 글자: ${contrast(ink, hover).toFixed(2)}`)
})

test('팝업 파일은 어두운 화면용 호버(글자색 10%)를 쓰지 않는다', () => {
  const faint = files.filter(name => {
    const source = readFileSync(new URL(name, root), 'utf8')
    return /POPUP_FRAME_CLASS|DROPDOWN_PANEL_CLASS|ToolbarPopup|dropdownStyle/.test(source) && /(hover|focus-visible|touch-active\]):bg-ui-white\/10/.test(source)
  })
  assert.deepEqual(faint, [])
})

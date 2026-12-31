import { fileURLToPath, URL } from 'node:url'
import { defineConfig, loadEnv } from 'vite'
import react from '@vitejs/plugin-react'
import tailwindcss from '@tailwindcss/vite'
import type { Plugin } from 'vite'

// 차트 부품(lightweight-charts)의 가격 축은 숫자 양옆에 글자 크기에 비례한 여백(12px 글자에 약 5px씩)을 더 붙이고,
// 설정으로는 끌 수 없다. 축 숫자·가격 배지 양옆이 너무 비어 보여 그 두 값만 0으로 바꾼다(2026-12-09 사용자 요청, PC·MOBILE 공통).
// 오른쪽 라벨 여백(원래 5px)도 줄여 숫자 양옆이 왼쪽 눈금 자리(5px)와 비슷하게 보이게 한다. 부품 판이 바뀌어 고칠 줄을 못 찾으면 빌드를 멈춘다.
const AXIS_LABEL_OFFSET = 3
// 날짜 줄 왼쪽 끝에 걸려 앞이 잘리는 글자("26년"이 "6년"으로 보임)는 그리지 않는다(2027-01-01 사용자 요청). 부품이 스스로 안쪽으로 옮기는 첫 글자는 그대로 둔다.
function chartAxisPaddingPlugin(): Plugin {
  const replacements: Record<string, [string, string][]> = {
    'lightweight-charts.production.mjs': [['t.V=i/12*t.C,t.B=i/12*t.C', 't.V=0,t.B=0'], ['i.S+i.C+i.V+i.B+5+a', `i.S+i.C+i.V+i.B+${AXIS_LABEL_OFFSET}+a`],
      ['if(e.weight<s){const n=e.needAlign', 'if(e.weight<s&&(e.needAlignCoordinate||e.coord>=this.om.Ii(t,e.label)/2)){const n=e.needAlign'],
      ['if(e.weight>=s){const n=e.needAlign', 'if(e.weight>=s&&(e.needAlignCoordinate||e.coord>=this.om.Ii(t,e.label)/2)){const n=e.needAlign']],
    'lightweight-charts.development.mjs': [
      ['rendererOptions._internal_paddingInner = currentFontSize / 12 * rendererOptions._internal_tickLength;', 'rendererOptions._internal_paddingInner = 0;'],
      ['rendererOptions._internal_paddingOuter = currentFontSize / 12 * rendererOptions._internal_tickLength;', 'rendererOptions._internal_paddingOuter = 0;'],
      ['5 /* Constants.LabelOffset */ +', `${AXIS_LABEL_OFFSET} /* Constants.LabelOffset */ +`],
      ['if (tickMark.weight < maxWeight) {', 'if (tickMark.weight < maxWeight && (tickMark.needAlignCoordinate || tickMark.coord >= this._private__widthCache._internal_measureText(ctx, tickMark.label) / 2)) {'],
      ['if (tickMark.weight >= maxWeight) {', 'if (tickMark.weight >= maxWeight && (tickMark.needAlignCoordinate || tickMark.coord >= this._private__widthCache._internal_measureText(ctx, tickMark.label) / 2)) {'],
    ],
  }
  return {
    name: 'marketry-chart-axis-padding',
    enforce: 'pre',
    transform(code, id) {
      const file = Object.keys(replacements).find(name => id.split('?')[0].endsWith(`/lightweight-charts/dist/${name}`))
      if (!file) return null
      let next = code
      for (const [from, to] of replacements[file]) {
        if (next.split(from).length !== 2) throw new Error(`차트 축 여백 수정 줄을 찾지 못함(${file}): 차트 부품 판이 바뀌었는지 확인`)
        next = next.replace(from, to)
      }
      return { code: next, map: null }
    },
  }
}

export default defineConfig(({ mode }) => {
  const backendUrl = loadEnv(mode, process.cwd(), 'VITE_BACKEND_URL').VITE_BACKEND_URL || 'http://localhost:8081'

  return {
    plugins: [react(), tailwindcss(), chartAxisPaddingPlugin()],
    // 개발 서버도 위 축 여백 수정을 거치도록 차트 부품은 미리 묶지 않는다.
    optimizeDeps: { exclude: ['lightweight-charts'] },
    resolve: {
      alias: {
        '@': fileURLToPath(new URL('./src', import.meta.url)),
      },
    },
    server: {
      proxy: {
        '/api': {
          target: backendUrl,
          changeOrigin: true,
        },
      },
    },
    build: {
      cssMinify: false,
    },
  }
})

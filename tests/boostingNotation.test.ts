import { describe, expect, it, vi } from 'vitest'
import { h } from 'vue'
import { renderToString } from 'vue/server-renderer'
import { examples } from '../src/boosting/registry'

vi.mock('../src/deep/measure', () => ({
  measure: () => ({ width: { value: 360 }, font: { value: 16 } }),
}))

// 화면의 사칙연산, 분수, 제곱과 exp만 읽는다. 문자가 든 정의식은 계산하지 않는다.
function calculate(input: string): number | undefined {
  const s = input
    .replace(/^(?:city |표시값끼리 더하면 |품종 [012] +(?=[+−]))/, '')
    .replace(/[,\s%]|명|달러|열/g, '')
  if (!s || /[^0-9.()²+−×÷/]/.test(s.replaceAll('exp', ''))) return
  let i = 0
  function take(t: string) {
    if (!s.startsWith(t, i)) return false
    i += t.length
    return true
  }
  function atom(): number {
    if (take('−')) return -atom()
    if (take('+')) return atom()
    const exp = take('exp')
    let v: number
    if (take('(')) {
      v = add()
      if (!take(')')) return NaN
      if (exp) v = Math.exp(v)
    } else {
      const digits = s.slice(i).match(/^\d+(?:\.\d+)?/)?.[0]
      if (!digits) return NaN
      i += digits.length
      v = Number(digits)
    }
    return take('²') ? v * v : v
  }
  function multiply() {
    let v = atom()
    while (true) {
      if (take('×')) v *= atom()
      else if (take('÷') || take('/')) v /= atom()
      else return v
    }
  }
  function add() {
    let v = multiply()
    while (true) {
      if (take('+')) v += multiply()
      else if (take('−')) v -= multiply()
      else return v
    }
  }
  const v = add()
  if (i === s.length && Number.isFinite(v)) return v
}
describe('계산 기호', () => {
  for (const example of examples)
    it(example.name, async () => {
      const html = await renderToString(h(example.page))
      const equations = html
        .replace(/<pre[^>]*>[\s\S]*?<\/pre>/g, '')
        .replace(/<\/(?:div|text|td|th|h3|p)>/g, '\n')
        .replace(/<[^>]+>/g, '')
        .split('\n')
        .filter((l) => /[=≈]/.test(l))
      const errors = new Set<string>()
      let checked = 0
      for (const line of equations) {
        if (/-\d|\(\d+(?:\.\d+)?\)²|× \(\d+(?:\.\d+)?\)/.test(line)) errors.add(line)
        const parts = line.split(/([=≈])/)
        for (let j = 1; j < parts.length; j += 2) {
          const a = calculate(parts[j - 1]),
            b = calculate(parts[j + 1])
          if (a === undefined || b === undefined) continue
          checked++
          const delta = Math.abs(a - b)
          if (
            parts[j] === '='
              ? delta > 1e-10
              : delta < 1e-10 ||
                delta > Math.max(0.0011, 0.5 * 10 ** -(parts[j + 1].trim().split('.')[1]?.length ?? 0))
          )
            errors.add(line)
        }
      }
      expect(checked).toBeGreaterThan(60)
      expect([...errors]).toEqual([])
    })
})

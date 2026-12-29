import { binary, update } from './binary'
import { sum } from './math'
export const city = 'Busan Seoul Daegu Busan Busan Busan Seoul Seoul Seoul Daegu Seoul Seoul'.split(' ')
export const device = 'pc mobile pc mobile mobile pc pc pc mobile pc mobile pc'.split(' ')
export const y = [0, 1, 0, 1, 0, 0, 1, 0, 1, 0, 1, 1]
export const ids = y.map((_, i) => i)
export function prior(name: string, until = city.length) {
  const rows = ids.filter((i) => i < until && city[i] === name)
  const count = sum(rows.map((i) => y[i]))
  return { rows, count, value: (count + 0.5) / (rows.length + 1) }
}
export const history = city.map(prior)
export function visitRound(scores?: number[]) {
  const data = binary(y, scores)
  const cut = (k: number) => k / 15
  function evaluate(k: number, both: boolean) {
    const groups = Array.from({ length: both ? 4 : 2 }, (_, j) => {
      const rows = ids.filter((i) => {
        const pc = Number(device[i] === 'pc'),
          low = Number(history[i].value <= cut(k))
        return (both ? 2 * pc + low : k ? low : pc) === j
      })
      const g = sum(rows.map((i) => data.errors[i]))
      return { rows, errors: rows.map((i) => data.errors[i]), g, value: (g * g) / (rows.length + 1) }
    })
    return {
      k,
      label: k ? 'city ' + k + ' ÷ 15 ' + (k % 3 ? '≈ ' : '= ') + cut(k).toFixed(3) : 'mobile',
      groups,
      total: sum(groups.map((g) => g.value)),
    }
  }
  const first = Array.from({ length: 15 }, (_, k) => evaluate(k, false))
  const second = first.slice(1).map(({ k }) => evaluate(k, true))
  // 실제 모델에서 선택한 질문을 사용합니다. 비교용 점수로 동점을 깨지 않습니다.
  const parts = second[7].groups.map((g) => g.rows)
  return { ...data, first, second, ...update(data, parts, 1) }
}
export const first = visitRound(),
  second = visitRound(first.next)

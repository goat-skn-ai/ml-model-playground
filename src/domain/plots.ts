import { feature, type Dataset } from './data'
import type { Learned } from './model'
export function question(d: Dataset, t: Learned, index = 0) {
  const [, , f, limit] = t.nodes[index]
  if (f < 0) return '나누지 않음'
  const key = t.features[f]
  return feature(d, key) + ' ≤ ' + Number(limit.toFixed(4)) + (d === 'iris' ? ' cm' : '')
}
export function layout(t: Learned, expanded: boolean) {
  const nodes = [] as { i: number; x: number; y: number; depth: number }[]
  const edges = [] as { x: number; y: number; end: number; yes: boolean }[]
  let slots = 0
  function put(i: number, depth: number): number {
    const [left, right] = t.nodes[i]
    const y = depth * 140 + 2
    let x = 0
    if (left < 0 || (!expanded && depth >= 3)) x = 39 + slots++ * 78
    else {
      const a = put(left, depth + 1),
        b = put(right, depth + 1)
      x = (a + b) / 2
      edges.push({ x, y: y + 100, end: a, yes: true }, { x, y: y + 100, end: b, yes: false })
    }
    nodes.push({ i, x, y, depth })
    return x
  }
  put(0, 0)
  return {
    nodes,
    edges,
    width: slots * 78,
    height: Math.max(...nodes.map((n) => n.y)) + 105,
    hidden: t.nodes.length - nodes.length,
  }
}
// 눈금은 5%p 단위로 맞추고 위아래로 여백을 둔다. 축의 폭은 최소 0.20이다.
export function foldAxis(values: number[]) {
  const floor = Math.min(...values) < 0 ? -Infinity : 0
  const bottom = Math.max(floor, Math.floor((Math.min(...values) * 100 - 1) / 5))
  const top = Math.min(20, Math.ceil((Math.max(...values) * 100 + 1) / 5))
  const step = Math.max(1, Math.ceil((top - bottom) / 4))
  const first = Math.max(floor, Math.min(20 - 4 * step, Math.floor((bottom + top) / 2) - 2 * step))
  const ticks = Array.from({ length: 5 }, (_, i) => (first + i * step) / 20)
  return { ticks, low: ticks[0], high: ticks[4] }
}
// 반달 트리의 각 잎을 정확한 직사각형으로 투영한다. SVG 세로축은 위에서 아래로 증가한다.
export const sx = (x: number) => 55 + (x + 2) * 104
export const sy = (y: number) => 23 + (2.2 - y) * 92
export function regions(t: Learned) {
  const cells: { x: number; y: number; w: number; h: number; label: number }[] = []
  function add(i: number, x: number, y: number, x1: number, y1: number) {
    const [l, r, f, threshold, , label] = t.nodes[i]
    if (l < 0) {
      cells.push({ x, y, w: x1 - x, h: y1 - y, label })
      return
    }
    if (f === 0) {
      add(l, x, y, sx(threshold), y1)
      add(r, sx(threshold), y, x1, y1)
    } else {
      add(l, x, sy(threshold), x1, y1)
      add(r, x, y, x1, sy(threshold))
    }
  }
  add(0, sx(-2), sy(2.2), sx(3), sy(-1.8))
  return cells
}

export function rawTicks([lo, hi]: number[]) {
  const target = (hi - lo) / 5
  const base = 10 ** Math.floor(Math.log10(target))
  const step = base * [1, 2, 2.5, 5, 10].find((v) => base * v >= target)!
  const ticks = []
  for (let i = Math.ceil(lo / step); i <= Math.floor(hi / step); i++)
    ticks.push(Number((i * step).toPrecision(8)))
  return ticks
}
export function axisName(d: Dataset, key: string) {
  const units: Record<string, string> = { Age: '세', SibSp: '명', Parch: '명', Fare: '파운드' }
  const unit = d === 'iris' ? 'cm' : units[key]
  return feature(d, key) + (unit ? ' (' + unit + ')' : '')
}

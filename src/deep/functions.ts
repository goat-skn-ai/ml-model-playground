export function softmax(z: number[]) {
  const a = z.map((v) => Math.exp(v - Math.max(...z))),
    total = a.reduce((x, y) => x + y)
  return a.map((v) => v / total)
}
export const presets = [
  [0.4, 0.5, -0.5],
  [0.7, 0.3, -0.2],
  [-0.5, -0.5, 0.8],
  [-0.5, -0.5, 0.8],
]
export const hidden = [
  [1, 1, -0.5],
  [-1, -1, 1.5],
  [1, 1, -1.5],
]
export const sum = ([x, y]: number[], [a, b, c]: number[]) => +(x * a + y * b + c).toFixed(10) || 0
export function gate(input: number[], weights: number[][]) {
  const h = weights.slice(0, -1).map((w) => +(sum(input, w) > 0))
  const z = sum(h.length ? h : input, weights.at(-1)!)
  return { h, z, out: +(z > 0) }
}
export function activate(i: number, x: number, a: number, depth: number) {
  let g = 1
  return Array.from({ length: depth }, () => {
    const y = [+(x > 0), 1 / (1 + Math.exp(-x)), Math.tanh(x), Math.max(x, 0), x > 0 ? x : a * x][i]
    g *= [0, y * (1 - y), 1 - y * y, +(x > 0), x > 0 ? 1 : a][i]
    x = y
    return { y, g }
  })
}
export function costs(e: number, d: number) {
  const a = Math.abs(e)
  return [e * e, a, a <= d ? (e * e) / 2 : d * (a - d / 2)]
}
export function averages(n: number, d: number) {
  const errors = [2.5, 0, 2.1, 7.8, 15, 7.7].slice(0, n).map((v, i) => v - [3, -0.5, 2, 7, 50.5, 60][i])
  return [0, 1, 2].map((i) => errors.reduce((s, e) => s + costs(e, d)[i], 0) / n)
}

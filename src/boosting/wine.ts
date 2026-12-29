import { group, split, softmax } from './math'
export const wines = [
  [11, 14.12, 5, 0],
  [12, 13.75, 5.6, 0],
  [47, 13.9, 6.1, 0],
  [80, 12, 2.5, 1],
  [111, 12.52, 2, 1],
  [71, 13.86, 3.38, 1],
  [169, 13.4, 8.5, 2],
  [149, 13.08, 9.4, 2],
  [175, 13.27, 10.2, 2],
]
export const fresh = [177, 14.13, 9.2, 2]
export const rate = 0.5
export function wineRound(before = wines.map(() => [0, 0, 0]), newBefore = [0, 0, 0]) {
  const trees = [0, 1, 2].map((k) => {
    const errors = wines.map((r, i) => Number(r[3] === k) - softmax(before[i])[k])
    const weights = errors.map(Math.abs)
    const root = group(
      wines.map((_, i) => i),
      errors,
      weights,
      1,
    )
    const choices = [1, 2]
      .flatMap((col) =>
        wines.map((r) => {
          const cut = r[col],
            test = (row: number[]) => row[col] < cut
          return {
            ...split(
              root,
              (i) => test(wines[i]),
              errors,
              weights,
              (col === 1 ? '알코올 ' : '색 진하기 ') + cut.toFixed(col === 1 || cut === 3.38 ? 2 : 1),
            ),
            test,
            col,
            cut,
          }
        }),
      )
      .filter((q) => q.sides.every((s) => s.w >= 1 - 1e-9))
      .sort((a, b) => b.gain - a.gain)
    return { errors, choices, best: choices[0] }
  })
  const update = (row: number[], scores: number[]) =>
    trees.map(({ best }, k) => scores[k] + rate * best.sides[best.test(row) ? 0 : 1].leaf)
  const scores = wines.map((row, i) => update(row, before[i])),
    next = update(fresh, newBefore)
  return { trees, scores, next, prob: scores.map(softmax), newProb: softmax(next) }
}
export const first = wineRound(),
  second = wineRound(first.scores, first.next)
export const prices = [1, 2, 2, 4, 4, 5]
export const average = prices.reduce((s, v) => s + v, 0) / prices.length
export function regions(before = prices.map(() => average)) {
  const errors = prices.map((v, i) => v - before[i]),
    weights = prices.map(() => 1)
  const parent = group(
    prices.map((_, i) => i),
    errors,
    weights,
    1,
  )
  const choices = [3, 4, 5, 6, 7].map((c) => split(parent, (i) => i + 2 < c, errors, weights, String(c)))
  const best = [...choices].sort((a, b) => b.gain - a.gain)[0]
  const next = before.map((v, i) => v + rate * best.sides[Number(i + 2 >= Number(best.label))].leaf)
  return { choices, next }
}
export const region1 = regions(),
  region2 = regions(region1.next)

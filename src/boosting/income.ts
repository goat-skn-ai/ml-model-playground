import { group, split, type Group } from './math'
import { binary, update } from './binary'
export const age = [22, 25, 28, 31, 34, 38, 42, 45, 48, 52, 57, 63],
  hours = [38, 45, 42, 55, 30, 48, 50, 60, 20, 40, 35, 25],
  y = [0, 1, 0, 0, 1, 0, 1, 1, 0, 1, 1, 0]
export const bins = [age, hours].map((values) => {
  const order = values.map((_, i) => i).sort((a, b) => values[a] - values[b])
  return [0, 3, 6, 9].map((j) => ({
    ids: order.slice(j, j + 3),
    cut: j ? (values[order[j - 1]] + values[order[j]]) / 2 : 0,
  }))
})
export function incomeRound(scores?: number[]) {
  const data = binary(y, scores),
    { errors, weights } = data
  const candidates = (parent: Group) =>
    bins
      .flatMap((rows, k) =>
        rows
          .slice(1)
          .map(({ cut }) =>
            split(
              parent,
              (i) => [age, hours][k][i] <= cut,
              errors,
              weights,
              (k ? '근무 ' : '나이 ') + cut + (k ? '시간' : '세'),
            ),
          ),
      )
      .filter((q) => q.sides.every((s) => s.ids.length))
  const all = candidates(
    group(
      age.map((_, i) => i),
      errors,
      weights,
    ),
  )
  const best = (options: typeof all) =>
    options.filter((q) => q.sides.every((s) => s.ids.length >= 2)).sort((a, b) => b.gain - a.gain)[0]
  const root = best(all),
    children = root.sides.map(candidates),
    winners = children.map(best)
  const selected = winners[0].gain > winners[1].gain ? 0 : 1
  const parts = root.sides
    .flatMap((side, i) => (i === selected ? winners[i].sides : [side]))
    .map((g) => g.ids)
  return { ...data, all, children, winners, ...update(data, parts, 0) }
}
export const first = incomeRound(),
  second = incomeRound(first.next)

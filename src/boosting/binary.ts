import { sigmoid, group } from './math'
export function binary(y: number[], scores = y.map(() => 0)) {
  const prob = scores.map(sigmoid),
    errors = y.map((v, i) => v - prob[i]),
    weights = prob.map((p) => p * (1 - p))
  return { scores, prob, errors, weights }
}
export function update(data: ReturnType<typeof binary>, parts: number[][], reg: number) {
  const leaves = parts.map((ids) => {
    const g = group(ids, data.errors, data.weights, reg),
      before = data.scores[ids[0]],
      score = before + 0.5 * g.leaf
    return { ...g, before, score, prob: sigmoid(score) }
  })
  return {
    leaves,
    next: data.scores.map((s, i) => s + 0.5 * leaves.find((l) => l.ids.includes(i))!.leaf),
  }
}

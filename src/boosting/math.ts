export const sum = (xs: number[]) => xs.reduce((a, b) => a + b, 0)
export const sigmoid = (s: number) => 1 / (1 + Math.exp(-s))
export const softmax = (s: number[]) => {
  const e = s.map(Math.exp)
  return e.map((x) => x / sum(e))
}
export function group(ids: number[], errors: number[], weights: number[], reg = 0) {
  const g = sum(ids.map((i) => errors[i])),
    w = sum(ids.map((i) => weights[i]))
  return {
    ids,
    errors: ids.map((i) => errors[i]),
    weights: ids.map((i) => weights[i]),
    g,
    w,
    reg,
    value: (g * g) / (w + reg),
    leaf: g / (w + reg),
  }
}
export type Group = ReturnType<typeof group>
export function split(
  parent: Group,
  test: (i: number) => boolean,
  errors: number[],
  weights: number[],
  label: string,
) {
  const sides = [true, false].map((flag) =>
    group(
      parent.ids.filter((i) => test(i) === flag),
      errors,
      weights,
      parent.reg,
    ),
  )
  const gain = sum(sides.map((s) => s.value)) - parent.value
  return { parent, sides, gain: Math.abs(gain) < 1e-12 ? 0 : gain, label }
}
export type Split = ReturnType<typeof split>

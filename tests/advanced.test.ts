import { expect, it } from 'vitest'
import { fitLine } from '../src/deep/line'
import { fitXor } from '../src/deep/xor'
import { restore } from '../src/deep/restore'
import { pass, review, shapes, square } from '../src/deep/steps'
import ref from './advanced-reference.json'
function check(values: number[], truth: number[], direct = false) {
  values.forEach((v, i) =>
    expect(Math.abs(v - truth[i])).toBeLessThanOrEqual(
      direct ? 1e-5 : Math.abs(truth[i]) < 1e-4 ? 1e-4 : 0.02 * Math.abs(truth[i]),
    ),
  )
}
for (const [batch, rate, epochs, ...values] of ref.lines)
  it('06 ' + [batch, rate, epochs], () => {
    const r = fitLine({ batch, rate, epochs })
    expect(r.diverged).toBe(values.length === 3)
    if (!r.diverged) expect(r.loss.length).toBe(r.total)
    check(
      [...r.loss.slice(0, 3), ...(r.diverged ? [] : [r.mse, r.weights.at(-1)!, r.bias.at(-1)!])],
      values,
    )
  })
for (const t of ref.xors)
  it('07 ' + [t.lr, t.clear], () => {
    const r = fitXor({ lr: t.lr, clear: +t.clear, steps: 1000 })
    check(
      [0, 200, 400, 1000].map((i) => r.loss[i]),
      t.loss,
    )
    check(r.p, t.p)
  })
for (const t of ref.resumes)
  it('10 ' + [t.epoch, t.keep], () => {
    const r = restore({ epochs: t.epoch, keep: +t.keep, extra: 100 })
    check([r.loss[0], r.loss[1], r.loss.at(-1)!], t.loss)
    check(r.pred.flat(), t.pred.flat())
    expect(r.pred[0]).toEqual(r.pred[1])
    expect(r.continuous.every((v, i) => v === r.loss[i])).toBe(t.keep)
  })
it('07 두 번의 역전파', () => {
  for (let i = 0; i < 4; i++) {
    const r = pass(
      i % 2 ? ref.steps[0].slice(5) : [0.5, 0.1, 0.8, 0.2],
      i === 3 ? ref.steps[0].slice(1, 5) : [0, 0, 0, 0],
      0.1,
    )
    check([r.loss, ...r.grad, ...r.next], ref.steps[i], true)
  }
})
it('11 한 번의 갱신과 이미지 축', () => {
  for (const [x, lr, ...values] of ref.reviews) {
    const r = review(x, 10, 3, lr)
    check([r.loss, r.grad, r.next, r.end], values, true)
  }
  for (const [n, c, h, w, k, ...values] of ref.images) {
    const r = shapes(n, c, h, w, k)
    expect([...r.conv, ...r.pool, r.size]).toEqual(values)
  }
})
it('06 미분', () => {
  for (const [x, lr, n, ...expected] of ref.curve) {
    const row = square(x, lr, n)[n]
    check([row.x, row.y, row.g], expected, true)
  }
})

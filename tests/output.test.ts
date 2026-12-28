import { it, expect } from 'vitest'
import { fit, evaluate } from '../src/deep/output'
import refs from './output-reference.json'
for (const { problem, lr, epochs, loss, pred } of refs)
  it('출력층 ' + problem + ' ' + lr, async () => {
    const result = fit((await import(`../src/deep/output${problem}.json`)).default, problem, lr, epochs)
    const diff = Object.entries(loss).map(
      ([i, v]) => Math.abs(result.loss[+i - 1] - v!) / (v! < 1e-4 ? 0.005 : v!),
    )
    expect(Math.max(...diff)).toBeLessThanOrEqual(0.02)
    if (problem) expect(evaluate(result.rows, problem, 0.5).pred).toEqual(pred)
  })

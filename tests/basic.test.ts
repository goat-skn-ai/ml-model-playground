import { it, expect } from 'vitest'
import ref from './basic-reference.json'
import { gate, activate, softmax, averages } from '../src/deep/functions'
import { tensor, shapes } from '../src/deep/tensor'
const near = (a: number, b: number) => expect(Math.abs(a - b)).toBeLessThanOrEqual(1e-5)
it('계단 함수와 은닉층', () => {
  for (const { w, x, z, out } of ref.gates) {
    const r = gate(x, w)
    near(r.z, z)
    expect(r.out).toBe(out)
  }
  expect(gate([1, 1], [[0.1, 0.2, -0.3]]).out).toBe(0)
})
it('반복한 활성화 함수의 출력과 처음 입력의 기울기', () => {
  for (const [i, x, a, d, y, g] of ref.activation) {
    const r = activate(i, x, a, d).at(-1)!
    near(r.y, y)
    near(r.g, g)
  }
})
it('모든 모양과 연산, 축, 변환 결과', () => {
  for (const { i, j, k, op, result } of ref.arrays) {
    const r = tensor(shapes[i], shapes[j], op, k, shapes[k])
    expect(!!r.error, JSON.stringify({ i, j, k, op })).toBe(!result)
    if (!result) continue
    expect(r.out).toEqual(result[0])
    expect(r.cells).toHaveLength(result[1].length)
    r.cells.forEach(({ value }, i) => near(value, result[1][i]))
  }
})
it('이상치 추가 전후의 회귀 손실과 분류 손실', () => {
  for (const [n, d, ...values] of ref.costs) averages(n, d).forEach((v, i) => near(v, values[i]))
  for (const { z, k, p, loss } of ref.ce) {
    const a = softmax(z)
    a.forEach((v, i) => near(v, p[i]))
    near(-Math.log(a[k]), loss)
  }
  for (const [p, y, v] of ref.bce) near(-Math.log(y ? p : 1 - p), v)
})

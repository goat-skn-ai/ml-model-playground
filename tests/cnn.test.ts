import { expect, it } from 'vitest'
import { readFileSync } from 'node:fs'
import { createHash } from 'node:crypto'
import { gunzipSync } from 'node:zlib'
import { convolution } from '../src/deep/convolution'
import { trainFashion, parameters } from '../src/deep/fashion'
import lecture from '../src/deep/fashion-class.json'
import reference from './cnn-reference.json'
const raw = gunzipSync(readFileSync('public/images/deep/fashion/pixels.bin'))
it('12 · 세 그림과 두 기본 커널 및 임의 커널 20개를 PyTorch와 대조한다', () => {
  expect(reference.maps).toHaveLength(264)
  for (const [image, p, s, k, z, pool] of reference.maps as [
    number,
    number,
    number,
    number[],
    number[],
    number[],
  ][]) {
    const result = convolution(image, k, p, s)
    expect(result.z).toEqual(z)
    expect(result.pool).toEqual(pool)
  }
})
it('13 · 원본에서 뽑은 픽셀과 정답, 종류별 장수, 파라미터 수', () => {
  expect(createHash('sha256').update(raw).digest('hex')).toBe(reference.sha256)
  for (let i = 0; i < 2000; i += 500)
    for (let j = 0; j < 10; j++)
      expect(raw.subarray(1568000 + i, 1568500 + i).filter((v) => v === j)).toHaveLength(50)
  expect([4, 8, 16].map(parameters)).toEqual([13242, 26698, 55338])
})
it('13 · 수업 노트북의 에폭 표와 혼동 행렬', () => {
  expect(lecture.rows).toHaveLength(10)
  expect(lecture.rows.map((row) => row[3]).indexOf(Math.min(...lecture.rows.map((row) => row[3])))).toBe(
    6,
  )
  expect(lecture.matrix.map((row) => row.reduce((a, b) => a + b))).toEqual(Array(10).fill(1000))
  expect(lecture.matrix.reduce((s, row, i) => s + row[i], 0)).toBe(9225)
  expect(lecture.matrix[6][0]).toBe(90)
  expect(lecture.matrix[6][6]).toBe(776)
})
for (const ref of reference.runs) {
  const [size, k, lr, dropout, epochs] = ref.params
  it(
    '13 · PyTorch ' + ref.params.join('/'),
    () => {
      let checked = false
      const result = trainFashion(raw, { size, k, lr, dropout, epochs }, undefined, (loss, layers) => {
        expect(Math.abs(loss - ref.first)).toBeLessThanOrEqual(1e-4)
        if (size === 1000 && k === 8 && !dropout && lr === 0.003) {
          const grad = new Float32Array(
            Uint8Array.from(readFileSync('tests/fashion-gradient.bin')).buffer,
          )
          let index = 0,
            max = 0
          for (const l of layers) for (const v of l.g) max = Math.max(max, Math.abs(v - grad[index++]))
          expect(index).toBe(parameters(k))
          expect(index).toBe(grad.length)
          expect(max).toBeLessThanOrEqual(1e-4)
        }
        checked = true
      })
      expect(checked).toBe(true)
      expect(result.history).toHaveLength(epochs)
      expect(Math.abs(result.history[0][2] - ref.history[0][2])).toBeLessThanOrEqual(0.005)
      expect(Math.abs(result.history[epochs - 1][3] - ref.history[epochs - 1][3])).toBeLessThanOrEqual(
        0.03,
      )
      expect(result.best).toBe(
        1 + result.history.findIndex((row) => row[2] === Math.min(...result.history.map((r) => r[2]))),
      )
      expect(result.correct.reduce((a, b) => a + b) / 500).toBe(result.history[result.best - 1][3])
      expect(result.pred.filter((v, i) => v === raw[1569500 + i]).length / 500).toBe(result.testAcc)
    },
    60000,
  )
}

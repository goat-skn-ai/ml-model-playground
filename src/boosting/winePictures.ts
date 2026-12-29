import { figure, blue, green, orange, colors, edge, bg, ink, fmt, sign, type Pen } from './draw'
import { wines, first, second, prices, region1, region2 } from './wine'
import { sum, type Split } from './math'
import { between } from './book'
const link = (a: number, b: number) =>
  between(Number(a.toFixed(3)) + Number((b - a).toFixed(3)), Number(b.toFixed(3)))
const pic = (title: string, draw: (d: Pen) => number) => figure(title, draw, 'Wine 실제 자료')
function symbol(d: Pen, k: number, x: number, y: number, r = 6) {
  if (k === 0) d.circle(x, y, r, blue)
  else if (k === 1) d.rect(x - r, y - r, 2 * r, 2 * r, green)
  else
    d.add('path', {
      d: 'M' + x + ' ' + (y - r - 2) + 'l' + r + ' ' + (2 * r + 2) + 'h' + -2 * r + 'Z',
      fill: orange,
    })
}
export const scatter = () =>
  pic(
    '5번은 색이 가장 연한 품종 1입니다. 가로로 갈수록 알코올이 높고 위로 갈수록 색이 진합니다.',
    (d) => {
      const { w, txt, line, circle } = d
      const X = (v: number) => 42 + ((v - 12) * (w - 70)) / 2.2,
        Y = (v: number) => 322 - (v - 2) * 30
      for (let k = 0; k < 3; k++) {
        symbol(d, k, (w * (k + 0.5)) / 3 - 31, 14)
        txt((w * (k + 0.5)) / 3 + 10, 14, '품종 ' + k)
      }
      txt(5, 44, '색 진하기', ink, 600, 'start')
      for (const v of [2, 4, 6, 8, 10]) {
        txt(15, Y(v), v)
        line(30, Y(v), w - 6, Y(v))
      }
      for (const v of [12, 12.5, 13, 13.5, 14]) txt(X(v), 351, v)
      txt(w / 2, 377, '알코올')
      wines.forEach(([, a, c, k], i) => {
        const x = X(a),
          y = Y(c)
        symbol(d, k, x, y, k === 2 ? 14 : 10)
        if (i === 4) circle(x, y, 17, 'none', ink, 3)
        txt(x, y + (k === 2 ? 5 : 0), i + 1, 'var(--on-green)', 750)
      })
      return 394
    },
  )
export const errors = () =>
  pic(
    '5번의 정답 표시에서 시작 확률을 빼면 품종 1만 위로 향합니다.',
    ({ w, small, txt, line, rect, circle }) => {
      const span = small ? w : w / 2
      for (let j = 0; j < 2; j++) {
        const a = small ? 0 : j * span,
          b = small ? j * 242 : 0
        txt(a + span / 2, b + 16, j ? '남은 오차' : '시작 확률 · ○ 정답 표시', ink, 700)
        line(a + 10, b + 155, a + span - 10, b + 155)
        first.trees.forEach((t, k) => {
          const x = a + (span * (k + 0.5)) / 3,
            v = j ? t.errors[4] : 1 / 3
          rect(
            x - 18,
            b + 155 - Math.max(0, v) * (j ? 135 : 100),
            36,
            Math.abs(v) * (j ? 135 : 100),
            j ? (v < 0 ? orange : blue) : colors[k],
          )
          if (!j) circle(x, b + 155 - (k === 1 ? 100 : 0), 6, bg, ink, 2)
          if (!j) txt(k === 1 ? x + 19 : x, b + (k === 1 ? 55 : 176), k === 1 ? 1 : 0)
          txt(x, b + (j ? (k === 1 ? 46 : 216) : 105), j ? (k === 1 ? '+2/3' : '−1/3') : '1/3')
          txt(x, b + (j ? 242 : 214), '품종 ' + k)
        })
      }
      return small ? 504 : 262
    },
  )
export const cuts = (qs: Split[]) =>
  pic(
    '색 진하기 5.0에서만 양수와 음수가 갈라져 이득이 가장 큽니다.',
    ({ w, m, small, txt, line, rect, row }) => {
      let y = 0
      qs.forEach((q) => {
        const span = small ? w : w * 0.73
        txt(span * 0.25, y + 16, q.label + ' 미만', ink, 700)
        txt(span * 0.75, y + 16, '이상', ink, 700)
        const height = Math.max(
          ...q.sides.map((g, i) =>
            row(
              span * (0.25 + 0.5 * i),
              y + 67,
              span / 2 - 4,
              g.ids.map((j) => j + 1),
              (v) => v >= 4 && v <= 6,
              5,
            ),
          ),
        )
        line(span / 2, y + 5, span / 2, y + height + 30, edge, 2, '4 4')
        const x = small ? 0 : span + 15,
          b = small ? y + height + 35 : y + height / 2
        txt(x + 4, b, '이득 ' + fmt(q.gain), green, 700, 'start')
        rect(x + 4, b + 15, ((w - x - 10) * q.gain) / qs[0].gain, 10, green)
        y += height + (small ? 85 : 50)
      })
      return y
    },
  )
export const wineLeaf = (q: Split) =>
  pic('왼쪽에 모인 4, 5, 6번은 같은 잎 값을 받습니다.', ({ w, m, txt, arrow, row }) => {
    txt(m, 18, '색 진하기 < 5.0?', ink, 700)
    const h = Math.max(
      ...q.sides.map((g, i) => {
        const x = w * (0.25 + i * 0.5)
        arrow(m, 33, x, 61, i ? edge : green)
        txt(x, 78, i ? '아니요 · 오른쪽' : '예 · 왼쪽')
        return row(
          x,
          129,
          m - 6,
          g.ids.map((v) => v + 1),
          (v) => v >= 4 && v <= 6,
          5,
        )
      }),
    )
    q.sides.forEach((g, i) => {
      const x = w * (0.25 + i * 0.5)
      txt(x, h + 111, sign(g.g) + ' ÷ (' + fmt(g.w, 0) + ' + 1)')
      arrow(x, h + 127, x, h + 146)
      txt(x, h + 165, '잎 값 ' + sign(g.leaf), i ? orange : blue, 700)
    })
    return h + 185
  })
export const paths = (fresh = false) =>
  pic(
    fresh
      ? '177번은 두 라운드 모두 오른쪽으로 가며 품종 2의 확률이 가장 커집니다.'
      : '5번은 세 번 모두 왼쪽으로 가지만 품종에 따라 받는 잎 값이 다릅니다.',
    ({ w, small, txt, line, arrow, circle }) => {
      const span = small ? w : w / 3,
        height = fresh ? 277 : 229
      for (let k = 0; k < 3; k++) {
        const x = small ? w / 2 : span * (k + 0.5),
          y = small ? k * height : 0,
          c = colors[k]
        circle(x - 59, y + 23, 20, bg, ink, 3)
        txt(x - 59, y + 23, fresh ? '177' : '5', ink, 750)
        if (!fresh) txt(x - 29, y + 23, k === 1 ? '+' : '−', k === 1 ? blue : orange, 800)
        txt(x + 23, y + 23, '→ 품종 ' + k, c, 750)
        txt(x, y + 57, first.trees[k].best.label + ' 미만?')
        const shift = fresh ? 1 : -1
        for (const offset of fresh ? [-span / 4, span / 4] : [0]) {
          const center = x + offset,
            radius = fresh ? span / 7 : 55
          for (const i of [-1, 1]) {
            line(
              center,
              y + 70,
              center + i * radius,
              y + 94,
              i === shift ? c : edge,
              i === shift ? 3 : 1,
            )
            circle(center + i * radius, y + 94, 6, i === shift ? c : bg, c)
          }
          txt(
            center,
            y + 116,
            fresh ? (offset < 0 ? '1라운드' : '2라운드') + ' 오른쪽' : '예 · 왼쪽',
            c,
            700,
          )
        }
        if (fresh) {
          ;[first, second].forEach((t, j) =>
            txt(
              x,
              y + 139 + 30 * j,
              j + 1 + '라운드  ' + sign(t.trees[k].best.sides[1].leaf) + ' × 0.5',
            ),
          )
          txt(
            x,
            y + 200,
            sign(first.next[k]) +
              ' ' +
              sign(second.next[k] - first.next[k]) +
              link(first.next[k], second.next[k]) +
              fmt(second.next[k]),
          )
          txt(x, y + 234, '확률 ' + fmt(second.newProb[k]), c, 750)
        } else {
          txt(x, y + 141, sign(first.trees[k].best.sides[0].leaf) + ' × 0.5')
          arrow(x, y + 154, x, y + 173, c)
          txt(x, y + 192, '점수 ' + (k ? sign(first.scores[4][k]) : '−0.3125'), c, 750)
        }
      }
      return height * (small ? 3 : 1)
    },
  )
export const soft = () =>
  pic(
    '5번의 점수를 exp로 바꾸고 같은 합으로 나누면 세 확률의 합이 1이 됩니다.',
    ({ w, m, small, txt, arrow }) => {
      const e = first.scores[4].map(Math.exp)
      for (let k = 0; k < 3; k++) {
        const y = small ? k * 115 : 0,
          x = small ? m : (w * (k + 0.5)) / 3
        txt(x, y + 17, '품종 ' + k, colors[k], 750)
        const values = [k ? sign(first.scores[4][k]) : '−0.3125', fmt(e[k]), fmt(first.prob[4][k])]
        if (small) {
          values.forEach((v, i) => txt((w * (i + 0.5)) / 3, 76 + y, v))
          txt(w / 6, y + 46, '점수')
          txt(m, y + 46, 'exp')
          txt((w * 5) / 6, y + 46, '확률')
          arrow(w * 0.3, y + 76, w * 0.36, y + 76)
          arrow(w * 0.62, y + 76, w * 0.69, y + 76)
          txt(m, y + 100, '합 ' + fmt(sum(e)) + '로 나눔')
        } else {
          txt(x, 53, '점수 ' + values[0])
          arrow(x, 67, x, 89)
          txt(x, 107, 'exp 값 ' + values[1])
          txt(x, 140, '÷ ' + fmt(sum(e)))
          arrow(x, 153, x, 176)
          txt(x, 195, '확률 ' + values[2], colors[k], 700)
        }
      }
      return small ? 348 : 219
    },
  )
export const stack = () =>
  pic(
    '진한 첫 점수에 옅은 두 번째 조각이 이어집니다. 음수는 왼쪽, 양수는 오른쪽으로 쌓입니다.',
    ({ w, m, txt, line, rect }) => {
      first.scores[4].forEach((a, k) => {
        const b = second.scores[4][k],
          y = 37 + 76 * k,
          s = (m - 12) / 0.7
        txt(
          m,
          y - 20,
          '품종 ' +
            k +
            '   ' +
            (k ? sign(a) : '−0.3125') +
            ' ' +
            sign(b - a) +
            between(Number(k ? a.toFixed(3) : a) + Number((b - a).toFixed(3)), Number(b.toFixed(3))) +
            fmt(b),
          colors[k],
          700,
        )
        line(m, y - 5, m, y + 28)
        rect(m + Math.min(0, a * s), y, Math.abs(a * s), 23, colors[k])
        rect(m + Math.min(b, a) * s, y, Math.abs((b - a) * s), 23, colors[k], 0.5)
      })
      return 239
    },
  )
export const history = () =>
  pic('5번의 정답인 품종 1은 두 번 연속 확률이 오릅니다.', (d) => {
    const { w, txt, line } = d
    const rows = [[1 / 3, 1 / 3, 1 / 3], first.prob[4], second.prob[4]]
    const x = (i: number) => 90 + ((w - 134) * i) / 2
    rows.forEach((r, i) => txt(x(i), 19, ['시작', '1라운드', '2라운드'][i]))
    for (let k = 0; k < 3; k++) {
      const y = (i: number) => k * 99 + 113 - rows[i][k] * 78
      txt(27, k * 99 + 77, '품종 ' + k, colors[k], 700)
      rows.forEach((r, i) => {
        if (i) line(x(i - 1), y(i - 1), x(i), y(i), colors[k], 3)
        symbol(d, k, x(i), y(i))
        txt(x(i), y(i) - 20, fmt(r[k]))
      })
    }
    return 319
  })
export const regions = () =>
  figure(
    '점은 실제 집값입니다. 소득 5에서 갈라진 예측선이 두 번째에 한 번 더 움직입니다.',
    ({ w, small, txt, line, circle }) => {
      const span = small ? w : w / 3
      ;[prices.map(() => 3), region1.next, region2.next].forEach((r, i) => {
        const a = small ? 0 : span * i,
          b = small ? i * 208 : 0,
          X = (j: number) => a + 42 + ((span - 65) * j) / 5,
          Y = (v: number) => b + 166 - v * 24
        txt(a + span / 2, b + 15, ['평균', '첫 예측', '다음 예측'][i] + ' · 집값')
        for (const v of [1, 3, 5]) {
          txt(a + 13, Y(v), v)
          line(a + 30, Y(v), a + span - 5, Y(v))
        }
        const cut = X(3)
        line(X(0), Y(r[0]), cut, Y(r[0]), green, 3)
        line(cut, Y(r[0]), cut, Y(r[5]), green, 3)
        line(cut, Y(r[5]), X(5), Y(r[5]), green, 3)
        prices.forEach((p, j) => {
          circle(X(j), Y(p), 5, blue)
          txt(X(j), b + 166, j + 2)
        })
        txt(a + span / 2, b + 190, '소득')
      })
      return small ? 624 : 208
    },
  )

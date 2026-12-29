import { first, city, history, y } from './visits'
import { figure, green, edge, ink } from './draw'
const positive = (n: number) => !!y[n - 1]
export const order = () =>
  figure(
    '9번의 city 값은 앞선 Seoul 세 건만 사용합니다. 10번부터는 아직 보지 않습니다.',
    ({ w, m, small, txt, line, arrow, dot }) => {
      const prev = history[8].rows
      if (small) {
        city.forEach((c, i) => {
          const b = 37 + i * 63
          dot(40, b, i + 1, positive(i + 1), i === 8)
          txt(79, b, c, i > 8 ? edge : ink, 600, 'start')
          if (prev.includes(i)) {
            const x = 175 + prev.indexOf(i) * 32
            line(142, b, x, b, green, 2)
            const end = 526 + 15 * prev.indexOf(i)
            line(x, b, x, end, green, 2)
            arrow(x, end, 145, end)
          }
        })
        txt(w - 6, 670, '아직 보지 않음', ink, 600, 'end')
        return 758
      }
      const X = (i: number) => (w * (i + 0.5)) / 12
      prev.forEach((i, j) => {
        const b = 18 + j * 22
        line(X(i), 94, X(i), b, green, 2)
        line(X(i), b, X(8) + (1 - j) * 15, b, green, 2)
        arrow(X(8) + (1 - j) * 15, b, X(8) + (1 - j) * 15, 91)
      })
      city.forEach((c, i) => {
        dot(X(i), 135, i + 1, positive(i + 1), i === 8)
        txt(X(i), 175, c, i > 8 ? edge : ink)
      })
      line(w * 0.75, 83, w * 0.75, 215, edge, 2, '5 5')
      txt(w * 0.875, 206, '아직 보지 않음')
      return 226
    },
  )
export const split = () =>
  figure(
    '9번은 mobile 다섯 건 중 하나입니다. 그중 네 건이 구매했습니다.',
    ({ w, m, txt, row, arrow }) => {
      txt(m, 16, 'device가 mobile인가?', ink, 700)
      const h = first.first[0].groups.map((g, i) => {
        const x = w * (0.25 + i * 0.5)
        arrow(m, 32, x, 61, i ? edge : green)
        txt(x, 80, (i ? 'pc' : 'mobile') + ' · ' + g.rows.length + '회')
        return row(
          x,
          132,
          m - 5,
          g.rows.map((v) => v + 1),
          positive,
          9,
        )
      })
      return 104 + Math.max(...h)
    },
  )
export const symmetric = () =>
  figure(
    '양쪽 가지 모두 city 값이 같은 경계를 넘는지 묻습니다. 9번은 mobile이고 city 값이 경계를 넘어 가에 도착합니다.',
    ({ w, m, txt, row, arrow, rect }) => {
      txt(m, 17, 'device가 mobile인가?', ink, 700)
      rect(0, 84, w, 43, green, 0.13)
      for (const j of [0, 1]) {
        const x = w * (0.25 + 0.5 * j)
        arrow(m, 30, x, 52, j ? edge : green)
        txt(x, 68, j ? 'pc' : 'mobile')
        txt(x, 105, 'city 값 > 0.533?', green, 700)
      }
      const h = first.leaves.map((g, i) => {
        const x = (w * (i + 0.5)) / 4
        arrow(w * (0.25 + 0.5 * Math.floor(i / 2)), 129, x, 157, i ? edge : green)
        txt(x, 175, '가나다라'[i] + ' · ' + (i % 2 ? '이하' : '초과'))
        return row(
          x,
          229,
          w / 4 - 3,
          g.ids.map((j) => j + 1),
          positive,
          9,
        )
      })
      return 205 + Math.max(...h)
    },
  )

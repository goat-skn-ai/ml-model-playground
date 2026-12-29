import { age, y, bins, first } from './income'
import { figure, green, edge, ink, fmt } from './draw'
import { sum } from './math'
const positive = (a: number) => !!y[age.indexOf(a)]
export const ranges = () =>
  figure(
    '나이순으로 세 명씩 묶습니다. 점선 세 곳에서만 나누기를 시험합니다.',
    ({ w, m, small, txt, row, line }) => {
      bins[0].forEach(({ ids, cut }, j) => {
        const x = small ? m : (w * (j + 0.5)) / 4,
          b = small ? j * 121 : 0
        if (j) {
          if (small) {
            line(0, b - 5, m - 40, b - 5, edge, 2, '4 4')
            line(m + 40, b - 5, w, b - 5, edge, 2, '4 4')
          } else line((w * j) / 4, 30, (w * j) / 4, 126, edge, 2, '4 4')
          txt(small ? m : (w * j) / 4, small ? b - 5 : 15, cut + '세', green, 700)
        }
        row(
          x,
          b + 55,
          small ? w : w / 4,
          ids.map((i) => age[i]),
          positive,
          45,
        )
        const total = sum(ids.map((i) => first.errors[i]))
        txt(x, b + 92, '합 ' + (total > 0 ? '+' : '') + fmt(total, 1))
      })
      return small ? 472 : 127
    },
  )
export const gain = () =>
  figure(
    '가운데 경계의 이득이 가장 커서 40세 이하와 초과로 여섯 명씩 나눕니다.',
    ({ w, m, txt, line, arrow, rect, row }) => {
      line(5, 132, w - 5, 132)
      first.all.slice(0, 3).forEach((q, i) => {
        const x = (w * (i + 0.5)) / 3,
          h = q.gain * 70
        rect(x - 21, 132 - h, 42, h, green, i === 1 ? 1 : 0.5)
        txt(x, 114 - h, fmt(q.gain, 2), green, 700)
        txt(x, 152, q.label.replace('나이 ', ''))
      })
      txt(m, 181, '40세 이하인가?', ink, 700)
      const heights = first.all[1].sides.map((g, i) => {
        const x = w * (0.25 + i * 0.5)
        arrow(m, 192, x, 218, i ? green : edge)
        txt(x, 234, i ? '초과' : '이하')
        return row(
          x,
          286,
          m - 5,
          g.ids.map((j) => age[j]),
          positive,
          45,
        )
      })
      return 260 + Math.max(...heights)
    },
  )
export const tree = () =>
  figure(
    '45세는 40세를 넘고 60시간 일하므로 오른쪽을 두 번 지나 잎 다에 도착합니다.',
    ({ w, m, txt, line, row, arrow }) => {
      txt(m, 18, '나이 40세 이하?', ink, 700)
      first.winners.forEach((q, j) => {
        const x = w * (0.18 + 0.49 * j)
        arrow(m, 32, x, 58, j ? green : edge)
        txt(x, 76, (j ? '초과' : '이하') + ' · 이득 ' + fmt(q.gain, 2), j ? green : ink, 700)
      })
      txt(w * 0.67, 112, '근무 32.5시간 이하?', green, 700)
      const heights = first.leaves.map((g, j) => {
        const x = (w * (j + 0.5)) / 3
        arrow(j ? w * 0.67 : w * 0.18, j ? 125 : 94, x, 157, j === 2 ? green : edge)
        txt(x, 175, ['가', '나 · 이하', '다 · 초과'][j])
        return row(
          x,
          230,
          w / 3 - 3,
          g.ids.map((i) => age[i]),
          positive,
          45,
        )
      })
      return 204 + Math.max(...heights)
    },
  )

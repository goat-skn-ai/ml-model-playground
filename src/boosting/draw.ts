import { defineComponent, h, type VNode } from 'vue'
import { measure } from '../deep/measure'
import { sigmoid } from './math'
export const blue = 'var(--link)',
  orange = 'var(--caution)',
  green = 'var(--green)',
  edge = 'var(--edge)',
  ink = 'var(--ink)',
  bg = 'var(--bg)'
export const colors = [blue, green, orange]
export const fmt = (v: number, d = 3) => v.toFixed(d).replace('-', '−')
export const sign = (v: number) =>
  (v > 0 ? '+' : '') + fmt(v, Math.abs(v - Math.round(v)) < 1e-10 ? 0 : 3)
function drawing(w: number) {
  const nodes: VNode[] = []
  const add = (tag: string, attrs: Record<string, unknown>, text?: string) => {
    nodes.push(h(tag, attrs, text))
  }
  function txt(x: number, y: number, s: string | number, fill = ink, weight = 550, anchor = 'middle') {
    add(
      'text',
      { x, y: y + 5, fill, 'text-anchor': anchor, 'font-weight': weight },
      String(s).replace(/-(?=\d)/g, '−'),
    )
  }
  function line(x: number, y: number, u: number, v: number, stroke = edge, width = 1.6, dash = '') {
    add('line', { x1: x, y1: y, x2: u, y2: v, stroke, 'stroke-width': width, 'stroke-dasharray': dash })
  }
  function arrow(x: number, y: number, u: number, v: number, c = green) {
    line(x, y, u, v, c, 2)
    const a = Math.atan2(v - y, u - x)
    for (const d of [-0.55, 0.55]) line(u, v, u - 8 * Math.cos(a + d), v - 8 * Math.sin(a + d), c, 2)
  }
  function rect(x: number, y: number, width: number, height: number, fill: string, opacity = 1) {
    add('rect', { x, y, width, height, fill, opacity, rx: 3 })
  }
  function circle(x: number, y: number, r: number, fill: string, stroke = fill, width = 1) {
    add('circle', { cx: x, cy: y, r, fill, stroke, 'stroke-width': width })
  }
  function dot(x: number, y: number, id: number, positive: boolean, focus = false) {
    const c = positive ? blue : orange
    circle(x, y, 16, bg, c, 1.6)
    if (focus) circle(x, y, 20, 'none', ink, 3)
    txt(x, y, id, c, 700)
    txt(x, y - 28, positive ? '+' : '−', c, 800)
  }
  function row(
    x: number,
    y: number,
    width: number,
    ids: number[],
    positive: (id: number) => boolean,
    focus: number,
  ) {
    const cols = Math.min(ids.length, Math.max(1, Math.floor(width / 43)))
    ids.forEach((id, i) => {
      const count = Math.min(cols, ids.length - Math.floor(i / cols) * cols)
      dot(
        x + ((i % cols) - (count - 1) / 2) * Math.min(50, width / count),
        y + Math.floor(i / cols) * 63,
        id,
        positive(id),
        id === focus,
      )
    })
    return Math.ceil(ids.length / cols) * 63
  }
  return { nodes, w, m: w / 2, small: w < 600, txt, line, arrow, rect, circle, dot, row, add }
}
export type Pen = ReturnType<typeof drawing>
export function figure(title: string, paint: (pen: Pen) => number, source = '이해하기 쉽게 만든 자료') {
  const Graph = defineComponent({
    setup() {
      const { plot, width, font } = measure()
      return () => {
        const pen = drawing(width.value)
        const height = paint(pen)
        return h(
          'svg',
          {
            ref: plot,
            width: '100%',
            height,
            'font-size': Math.max(14, Math.min(16, font.value)),
            role: 'img',
            'aria-label': title,
          },
          pen.nodes,
        )
      }
    },
  })
  return h('figure', [h(Graph), h('figcaption', title + ' · ' + source)])
}
export function scoring(who: string, path: string, leaf: string, values: number[], caption: string) {
  return figure(caption, ({ w, m, small, txt, line, rect, arrow, circle }) => {
    const target = values[0] > 0 ? blue : orange
    if (values[0] > 0) {
      circle(m - 119, 26, 19, bg, ink, 3)
      txt(m - 119, 26, parseInt(who), target, 700)
      txt(m - 91, 26, '+', target, 800)
    } else txt(m - 119, 26, who, ink, 700)
    txt(m + 34, 26, '→ ' + path, ink, 700)
    const parts = values.map((v) => v * 0.5),
      total = parts.reduce((a, b) => a + b)
    values.forEach((v, i) => {
      const x = values.length === 1 ? m : w * (0.25 + i * 0.5)
      txt(x, 65, i + 1 + '번 트리 · 잎 ' + leaf, target, 700)
      txt(x, 90, sign(v) + ' × 0.5')
      arrow(x, 102, x, 112, target)
      txt(x, 126, sign(parts[i]), target, 750)
    })
    const span = small ? w : w / 2,
      base = values[0] > 0 ? 288 : 181
    const x = span * 0.36
    txt(span / 2, 158, '누적 점수', ink, 700)
    line(x - 26, base, span * 0.87, base)
    txt(x - 40, base, 0)
    let y = base
    parts.forEach((v, i) => {
      const next = y - (v / Math.abs(total)) * 106
      rect(x - 25, Math.min(next, y), 50, Math.abs(next - y) - 1, target, i ? 0.5 : 1)
      txt(x + 38, (next + y) / 2, sign(v), target, 700, 'start')
      y = next
    })
    txt(x - 38, y, sign(total), ink, 700, 'end')
    const top = small ? 327 : 158,
      left = small ? 0 : span
    txt(left + span / 2, top, '확률', ink, 700)
    const probs = [0.5, ...parts.map((v, i) => sigmoid(i ? total : v))]
    const xx = (i: number) => left + 45 + (i * (span - 92)) / (probs.length - 1)
    const yy = (v: number) => top + 99 - (v - 0.5) * 175
    line(left + 8, yy(0.5), left + span - 8, yy(0.5), edge, 1.5, '5 4')
    probs.forEach((v, i) => {
      if (i) line(xx(i - 1), yy(probs[i - 1]), xx(i), yy(v), target, 3)
      circle(xx(i), yy(v), 5, bg, target, 3)
      txt(xx(i), yy(v) + (total < 0 && i ? 17 : -18), i ? fmt(v) : '0.5', target, 700)
      txt(xx(i), top + 198, i ? i + '번 트리 뒤' : '시작')
    })
    if (total < 0) txt(left + span - 8, yy(0.5) - 14, '판정 기준 0.5', ink, 550, 'end')
    return top + 219
  })
}

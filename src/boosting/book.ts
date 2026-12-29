import Overflow from './Overflow.vue'
import { h, defineComponent, type VNodeChild } from 'vue'
import Chart from './Chart.vue'
import { examples } from './registry'
import type { Split, Group } from './math'
import './reading.css'
export const n = (v: number, d = 4) =>
  String((Math.sign(v) * Math.round((Math.abs(v) + Number.EPSILON) * 10 ** d)) / 10 ** d)
export const between = (a: number, b: number) => (Math.abs(a - b) < 1e-12 ? ' = ' : ' ≈ ')
export function relation(v: number, d = 5) {
  return between(v, Number(n(v, d)))
}
// 분수는 그대로 읽고, 근삿값은 화면에 표시한 자릿수로 계산한다.
const shown = (v: number) => (rounded(v) ? Number(n(v, 5)) : v)
export const clean = (s: string) => s.replace(/-(?=\d)/g, '−')
export function fixed(v: number, d: number) {
  return clean(Number(n(v, d)).toFixed(d))
}
export function exact(v: number, d = 5) {
  if (relation(v, d) === ' = ') return n(v, d)
  if (Math.abs(v * 3 - Math.round(v * 3)) < 1e-10) return Math.round(v * 3) + '/3'
  return n(v, d)
}
export const signed = (v: number) => (v < 0 || exact(v).includes('/') ? '(' + exact(v) + ')' : exact(v))
export const rounded = (v: number) => relation(v).includes('≈') && !exact(v).includes('/')
export function score(before: number, value: number) {
  const after = before + 0.5 * value
  return (
    exact(before) +
    ' + 0.5 × ' +
    (value < 0 ? signed(value) : exact(value)) +
    between(shown(before) + 0.5 * shown(value), Number(n(after, 5))) +
    n(after, 5)
  )
}
export function addition(values: number[], total: number) {
  const counts = new Map<number, number>()
  for (const v of values) counts.set(v, (counts.get(v) ?? 0) + 1)
  const terms = Array.from(counts, ([v, count]) => ({ v, count }))
    .sort((a, b) => b.v - a.v)
    .map(
      ({ v, count }, i) =>
        (i ? (v < 0 ? ' − ' : ' + ') : v < 0 ? '−' : '') +
        (count > 1 ? count + ' × ' : '') +
        exact(Math.abs(v)),
    )
  const symbol = values.some(rounded) ? ' ≈ ' : ' = '
  return (
    symbol +
    (terms.join('') || '0') +
    (values.length > 1
      ? between(
          values.reduce((s, v) => s + shown(v), 0),
          shown(total),
        ) + exact(total)
      : '')
  )
}
export const p = (text: string) => h('p', text)
export const sub = (text: string) => h('h3', text)
export const note = (text: string) => h('p', { class: 'note' }, text)
export const eq = (...lines: string[]) =>
  h(
    'div',
    { class: 'formula' },
    lines.map((l) =>
      h(
        'div',
        clean(l)
          .split(/ (?=[=≈] )/)
          .map((v, i) => h('span', (i ? ' ' : '') + v)),
      ),
    ),
  )
export const more = (body: VNodeChild, title = '나머지 후보의 계산 보기') =>
  h('details', [h('summary', title), body])
export function table(headers: string[], rows: (string | number)[][], focus = -1, words = false) {
  return [
    h(Overflow, { hint: '옆으로 밀어 나머지 열을 확인하세요.' }, () =>
      h('table', { class: words ? 'word-table' : '' }, [
        h('thead', [
          h(
            'tr',
            headers.map((t) => h('th', t)),
          ),
        ]),
        h(
          'tbody',
          rows.map((row, i) =>
            h(
              'tr',
              { class: i === focus ? 'focus' : '' },
              row.map((v, j) => h(j ? 'td' : 'th', clean(String(v)))),
            ),
          ),
        ),
      ]),
    ),
  ]
}
export function chart(
  labels: string[],
  values: number[],
  title: string,
  focus?: number,
  source = '이해하기 쉽게 만든 자료',
  lines?: number[][],
  trees = false,
) {
  return h('figure', [
    h(Chart, { labels, values, title, focus, lines, trees }),
    h('figcaption', title + ' · ' + source),
  ])
}
export function code({ source, out }: { source: string[]; out: string[] }) {
  const block = (lines: string[]) =>
    h(Overflow, { hint: '옆으로 밀어 나머지를 확인하세요.' }, () =>
      h('pre', [h('code', lines.join('\n'))]),
    )
  return [block(source), out.length ? [h('b', '출력'), block(out)] : null]
}
export function params(rows: string[][]) {
  return [
    p(
      '학습 전에 정하는 값을 하이퍼파라미터라고 합니다. 다른 조건이 같을 때의 경향입니다. 너무 세밀하게 나누면 학습 자료만 잘 맞히는 과대적합이 생길 수 있습니다. 기본값은 노트북에 적힌 경우만 표시합니다.',
    ),
    ...rows.map(([key, desc, values]) => [sub(key), p(desc), eq(values)]),
  ]
}
export const rounds =
  '라운드 수입니다. 늘리면 더 많이 고칠 수 있지만 학습 시간이 길어지고 과대적합될 수 있습니다. 너무 적으면 덜 배웁니다.'
export const learning =
  '잎 값에 곱하는 학습률입니다. 작으면 조금씩 고쳐 더 많은 라운드가 필요할 수 있습니다. 크면 한 번에 너무 많이 바뀔 수 있습니다.'
export const depth =
  '한 경로에서 질문할 수 있는 최대 횟수입니다. 깊으면 세밀한 규칙을 배우지만 몇 행에만 맞출 수 있습니다. 얕으면 복잡한 차이를 놓칠 수 있습니다.'
export const exp =
  'exp(x)는 자연상수 e(약 2.718)를 x제곱하는 계산입니다. 계산기에서 eˣ 키를 씁니다. 음수를 넣어도 결과는 양수입니다.'
export const rounding =
  '=는 정확한 값, ≈는 가까운 값입니다. 아래 계산은 반올림 전 값을 이어 씁니다. 표시된 수로 다시 계산하면 끝자리가 달라질 수 있습니다.'
export function book(name: string, render: () => VNodeChild[][]) {
  return defineComponent({
    name,
    setup() {
      const i = examples.findIndex((e) => e.name === name),
        item = examples[i]
      const headings = [
        '달라진 점',
        '작은 예',
        '하이퍼파라미터',
        '파이썬 코드',
        '수업 노트북에 저장된 실행 결과',
        '결과를 읽는 법',
      ]
      return () => [
        h('p', { class: 'source' }, '이 페이지는 설명과 예시로 보는 페이지입니다'),
        p(item.intro),
        ...render().map((body, j) =>
          h('section', { id: ['changes', 'walk', 'params', 'python', 'saved', 'review'][j] }, [
            h('h2', [h('span', { class: 'num' }, '0' + (j + 1)), headings[j]]),
            ...(j === 5
              ? [
                  p(
                    '6,000행만 뽑아 학습용과 평가용으로 한 번 나눈 결과입니다. 다른 자료나 분할에서도 어느 라이브러리가 더 좋을지는 이 결과만으로 판단할 수 없습니다.',
                  ),
                ]
              : []),
            ...body,
          ]),
        ),
        h('div', { class: 'end' }, [
          i > 0 ? h('a', { href: examples[i - 1].href }, '← ' + examples[i - 1].name) : null,
          h('a', { href: '#/' }, '모델 목록'),
          examples[i + 1] ? h('a', { href: examples[i + 1].href }, examples[i + 1].name + ' →') : null,
        ]),
      ]
    },
  })
}
export const ids = (g: Group, names: number[]) => g.ids.map((i) => names[i]).join(', ')
export const denom = (g: Group) => (g.reg ? '(' + exact(g.w) + ' + ' + g.reg + ')' : exact(g.w))
export function compare(list: Split[], names: number[], detail: number[], weight: string) {
  function calc(q: Split) {
    const part = (g: Group, j: number) =>
      eq(
        ['왼쪽', '오른쪽', '나누기 전'][j] + ' · ' + ids(g, names),
        '남은 오차의 합' + addition(g.errors, g.g),
        weight + addition(g.weights, g.w),
        '그룹의 값' +
          (rounded(g.g) || rounded(g.w) ? ' ≈ ' : ' = ') +
          signed(g.g) +
          '² ÷ ' +
          denom(g) +
          relation(g.value, 4) +
          n(g.value),
      )
    const approx = [...q.sides, q.parent].some((g) => relation(g.value, 4).includes('≈'))
    return [
      sub(q.label),
      h('div', { class: 'sides' }, q.sides.map(part)),
      h('div', { class: 'total' }, [
        part(q.parent, 2),
        eq(
          '이득' +
            (approx ? ' ≈ ' : ' = ') +
            q.sides.map((g) => n(g.value)).join(' + ') +
            ' − ' +
            n(q.parent.value) +
            between(
              q.sides.reduce((s, g) => s + Number(n(g.value)), 0) - Number(n(q.parent.value)),
              Number(n(q.gain, 3)),
            ) +
            fixed(q.gain, 3),
        ),
      ]),
    ]
  }
  const rest = list.filter((_, i) => !detail.includes(i))
  return [
    detail.map((i) => calc(list[i])),
    rest.length ? more(rest.map(calc)) : null,
    table(
      ['경계', '왼쪽 값', '오른쪽 값', '이득'],
      list.map((q) => [q.label, ...q.sides.map((s) => fixed(s.value, 4)), fixed(q.gain, 3)]),
      detail[0],
    ),
  ]
}

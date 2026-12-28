<script setup lang="ts">
import { factor, minus } from './settings'
import { vPlot } from './measure'
import { computed, ref } from 'vue'
import Lesson from './Lesson.vue'
import Slide from './Slide.vue'
import { options, range } from './options'
import { gate, sum, presets, hidden } from './functions'
const gates = ['AND', 'OR', 'NAND', 'XOR'],
  truth = ['0001', '0111', '1110', '0110']
const keys = range(0, 8).map((i) => 'w' + i),
  values = range(-2, 2, 0.1)
const defaults = () =>
  Object.fromEntries(keys.map((k, i) => [k, (c.hidden ? hidden.flat() : presets[c.gate])[i] ?? 0]))
const init = new URLSearchParams(location.hash.split('?')[1])
const start =
  Number(init.get('hidden')) === 1 ? hidden.flat() : (presets[Number(init.get('gate'))] ?? presets[0])
const { c, link } = options<string>(
  { gate: 0, hidden: 0, ...Object.fromEntries(keys.map((k, i) => [k, start[i] ?? 0])) },
  { gate: range(0, 3), hidden: [0, 1], ...Object.fromEntries(keys.map((k) => [k, values])) },
)
const neuron = ref(0)
function setup() {
  neuron.value = 0
  Object.assign(c, defaults())
}
const weights = computed(() =>
  range(0, c.hidden ? 2 : 0).map((i) => keys.slice(i * 3, i * 3 + 3).map((k) => c[k])),
)
const rows = computed(() =>
  [
    [0, 0],
    [0, 1],
    [1, 0],
    [1, 1],
  ].map((input, i) => ({ input, answer: +truth[c.gate][i], ...gate(input, weights.value) })),
)
const wrong = computed(() => rows.value.filter((r) => r.out !== r.answer))
const lines = computed(() => weights.value.slice(0, c.hidden ? 2 : 1))
const square = [
  [-0.2, -0.2],
  [1.2, -0.2],
  [1.2, 1.2],
  [-0.2, 1.2],
]
function clip(poly: number[][], w: number[], positive: boolean) {
  return poly.flatMap((p, i) => {
    const q = poly[(i + 1) % poly.length],
      a = sum(p, w),
      b = sum(q, w)
    const inside = a > 0,
      nextInside = b > 0
    const points = inside === positive ? [p] : []
    if (inside !== nextInside) points.push(p.map((v, j) => v + ((q[j] - v) * a) / (a - b)))
    return points
  })
}
const regions = computed(() =>
  c.hidden
    ? [
        [0, 0],
        [0, 1],
        [1, 0],
        [1, 1],
      ]
        .filter((h) => sum(h, weights.value[2]) > 0)
        .map((h) => lines.value.reduce((poly, w, i) => clip(poly, w, !!h[i]), square))
    : [clip(square, lines.value[0], true)],
)
const point = ([x, y]: number[]) => [75 + 150 * x, 205 - 150 * y]
function boundary([a, b, d]: number[]) {
  if (!a && !b) return ''
  return [-0.2, 1.2].map((t) => point(b ? [t, (-d - a * t) / b] : [-d / a, t])).join(' ')
}
const source = computed(
  () => `import numpy as np
weights = np.array(${JSON.stringify(weights.value)})
answers = ${JSON.stringify(rows.value.map((r) => r.answer))}
for X, answer in zip([(0,0), (0,1), (1,0), (1,1)], answers):
    h = [int(round(float(np.dot(w[:2], X) + w[2]), 10) > 0) for w in weights[:-1]]
    W, b = weights[-1, :2], weights[-1, 2]
    z = round(float(np.dot(W, h or X) + b), 10) or 0
    print(X, h, z, int(z > 0), answer, int(z > 0) == answer)`,
)
function onreset() {
  c.gate = c.hidden = 0
  setup()
}
</script>
<template>
  <Lesson
    numpy
    :flow="['입력 × 가중치', '합 + 편향', '계단 함수', '출력']"
    :link="link"
    :source="source"
    @reset="onreset"
  >
    <template #intro
      ><p>
        퍼셉트론은 여러 입력으로 0이나 1을 내는 뉴런입니다. 입력마다 가중치를 곱해 더한 가중합에 편향을
        더하면 z가 됩니다.
      </p>
      <p>
        활성화 함수로 계단 함수를 쓰면 z가 0보다 클 때만 1이 나옵니다. 입력층과 출력층 사이에 은닉층을
        넣으면 두 뉴런의 판단을 조합할 수 있습니다.
      </p></template
    >
    <template #controls
      ><label
        >논리 게이트<select v-model.number="c.gate" @change="setup">
          <option v-for="(g, i) in gates" :value="i">{{ g }}</option>
        </select></label
      >
      <label
        ><input type="checkbox" :true-value="1" :false-value="0" v-model="c.hidden" @change="setup" />
        은닉층 넣기</label
      >
      <label v-if="c.hidden"
        >뉴런<select v-model.number="neuron">
          <option v-for="(s, i) in ['은닉 첫째', '은닉 둘째', '출력']" :value="i">{{ s }}</option>
        </select></label
      >
      <Slide
        v-for="(l, i) in ['가중치 w1', '가중치 w2', '편향 b']"
        :label="l"
        v-model="c[keys[neuron * 3 + i]]"
        :min="-2"
        :max="2"
    /></template>
    <b>{{ gates[c.gate] }} · 4개 중 {{ 4 - wrong.length }}개 맞음</b>
    <p>
      {{
        [
          '두 입력이 모두 1일 때만 정답이 1입니다.',
          '한 입력이라도 1이면 정답이 1입니다.',
          '두 입력이 모두 1일 때만 정답이 0입니다.',
          '두 입력이 다를 때만 정답이 1입니다.',
        ][c.gate]
      }}
    </p>
    <p class="notice">
      {{
        !c.hidden && c.gate === 3
          ? 'XOR는 대각선의 두 점끼리 정답이 같습니다. 직선 하나로는 최대 3개까지 맞힙니다. '
          : ''
      }}{{
        wrong.length
          ? '틀린 입력과 출력층의 z는 다음과 같습니다. ' +
            wrong.map((r) => '(' + r.input.join(', ') + ') → ' + minus(r.z)).join(' · ')
          : '네 입력의 출력이 모두 정답과 같습니다.'
      }}
    </p>
    <figure class="graph" style="max-width: 360px; margin: auto">
      <svg v-plot viewBox="0 0 300 270" role="img" aria-label="네 점과 결정 경계">
        <clipPath id="box"><rect x="45" y="25" width="210" height="210" /></clipPath>
        <rect x="45" y="25" width="210" height="210" fill="var(--area)" stroke="var(--line)" />
        <polygon
          v-for="poly in regions.filter((p) => p.length)"
          :points="poly.map(point).join(' ')"
          fill="var(--green)"
          opacity=".23"
        />
        <polyline
          v-for="(w, i) in lines"
          :points="boundary(w)"
          clip-path="url(#box)"
          stroke="var(--ink)"
          :stroke-dasharray="i ? '5 4' : ''"
          stroke-width="2"
        />
        <g v-for="r in rows" :transform="'translate(' + point(r.input) + ')'">
          <circle
            r="14"
            fill="var(--bg)"
            :stroke="r.answer === r.out ? 'var(--green)' : 'var(--c1)'"
            :stroke-dasharray="r.answer === r.out ? undefined : '4 3'"
            stroke-width="2.5"
          />
          <text
            v-if="r.answer !== r.out"
            x="13"
            y="-10"
            font-size="1.5em"
            fill="var(--c1)"
            font-weight="bold"
          >
            ×
          </text>
          <text text-anchor="middle" y="6">{{ r.out }}</text>
        </g>
        <text x="70" y="256">0</text>
        <text x="220" y="256">1</text>
        <text x="145" y="256">x1</text>
        <text x="22" y="61">1</text>
        <text x="22" y="211">0</text>
        <text x="12" y="135">x2</text>
      </svg>
      <small
        >원 안은 출력, 음영은 출력 1인 영역입니다. 틀린 점에는 주황 점선과 ×를 표시합니다.
        {{
          c.hidden
            ? '실선과 점선은 각각 첫째와 둘째 은닉 뉴런의 결정 경계입니다.'
            : '직선은 z = 0인 결정 경계입니다.'
        }}</small
      >
      <p v-for="(w, i) in lines">
        {{ c.hidden ? ['은닉 첫째 · ', '은닉 둘째 · '][i] : ''
        }}{{
          !w[0] && !w[1]
            ? '가중치가 모두 0이라 직선이 없습니다.'
            : !w[1]
              ? '세로선 x1 = ' + minus(+(-w[2] / w[0]).toFixed(3))
              : 'z = ' + factor(w[0]) + ' × x1 + ' + factor(w[1]) + ' × x2 + ' + factor(w[2])
        }}
      </p>
    </figure>
    <table>
      <caption>
        진리표 · 출력층의 z와 판정
      </caption>
      <thead>
        <tr>
          <th>입력</th>
          <th v-if="c.hidden">은닉 출력</th>
          <th>z</th>
          <th>출력</th>
          <th>정답</th>
          <th>맞음</th>
        </tr>
      </thead>
      <tbody>
        <tr v-for="r in rows">
          <td>{{ r.input.join(', ') }}</td>
          <td v-if="c.hidden">{{ r.h.join(', ') }}</td>
          <td>{{ minus(r.z) }}</td>
          <td>{{ r.out }}</td>
          <td>{{ r.answer }}</td>
          <td>{{ r.answer === r.out ? '○' : '×' }}</td>
        </tr>
      </tbody>
    </table>
    <template #more
      ><h3>데이터로 가중치와 편향을 찾으면?</h3>
      <p>
        수업 노트북에 저장된 실행 결과입니다. XORNet(2 → 4 → 1)은 네 입력을 모두 맞혔습니다. 예측과
        정답의 차이를 나타내는 손실이 100에폭에 0.5131, 1,000에폭에 0.0030, 5,000에폭에 0.0001이었습니다.
      </p>
      <p>
        전체 데이터를 한 번 쓰면 1에폭입니다. 학습률은 한 번에 값을 얼마나 바꿀지 조절합니다.
        <a href="#/deep-learning/backpropagation">07에서 직접 학습합니다.</a>
      </p></template
    >
  </Lesson>
</template>

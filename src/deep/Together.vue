<script setup lang="ts">
import { computed, ref } from 'vue'
import Chart from './Chart.vue'
import { format as f } from './settings'
import type { Trace } from './train'
const p = defineProps<{ trace: Trace; groups: Trace[][] }>()
const lesson = ref(0),
  group = computed(() => p.groups[lesson.value])
const scalar = computed(() => p.trace.path[0].length === 1)
const rules = [
  ['SGD', '현재 기울기만 씁니다. 가파른 곳에서는 지나칠 수 있습니다.', 'g'],
  [
    'Momentum',
    '이전 방향을 기억해 속도를 냅니다. 관성 때문에 지나칠 수 있습니다.',
    'v ← 0.9v + g, 보폭에 쓸 값은 v',
  ],
  ['Adagrad', '기울기 제곱이 쌓여 보폭이 너무 작아질 수 있습니다.', 's ← s + g², g / (√s + 10⁻¹⁰)'],
  [
    'RMSProp',
    '최근 기울기 제곱에 비중을 둡니다. 이동 평균의 비율에 영향을 받습니다.',
    's ← 0.9s + 0.1g², g / (√s + 10⁻⁸)',
  ],
  [
    'Adam',
    '방향과 크기를 함께 기억합니다. 학습률은 여전히 조절해야 합니다.',
    'm ← 0.9m + 0.1g, s ← 0.999s + 0.001g², (m / (1 − 0.9ᵗ)) / (√(s / (1 − 0.999ᵗ)) + 10⁻⁸)',
  ],
]
</script>
<template>
  <section class="wide">
    <h2>다섯 방법 함께 보기</h2>
    <div class="controls-row">
      <button
        v-for="(l, i) in ['모두 지금 학습률로', '수업에서 쓴 학습률로']"
        :key="i"
        :aria-pressed="lesson === i"
        @click="lesson = i"
      >
        {{ l }}
      </button>
    </div>
    <p v-if="!scalar">회귀 문제에서 수업 노트북은 SGD와 Adam만 비교했습니다.</p>
    <Chart
      title="방법별 손실"
      log
      :series="group.map((t) => t.losses)"
      :labels="group.map((t) => t.method)"
    />
    <p>방법마다 알맞은 학습률이 다릅니다. 이 결과를 성능 순위로 읽지 않습니다.</p>
    <table class="methods">
      <thead>
        <tr>
          <th>방법</th>
          <th>학습률</th>
          <th>{{ scalar ? '마지막 w' : '가중치와 편향' }}</th>
          <th>마지막 손실</th>
        </tr>
      </thead>
      <tbody>
        <tr v-for="t in group" :key="t.method">
          <th>{{ t.method }}</th>
          <td>{{ t.lr.toFixed(2) }}</td>
          <td>
            <span v-for="(v, i) in t.path.at(-1)" :key="i">{{ f(v) }}</span>
          </td>
          <td>{{ f(t.losses.at(-1)!) }}</td>
        </tr>
      </tbody>
    </table>
    <details>
      <summary>무엇을 기억하고 어떻게 갱신할까요?</summary>
      <p v-if="scalar">파라미터가 w 하나라 파라미터마다 보폭이 달라지는 모습은 볼 수 없습니다.</p>
      <p>
        t번째 기울기를 g라고 합니다. 기억할 값은 0에서 시작합니다. 아래 식의 마지막 값에 학습률을 곱해
        현재 파라미터에서 뺍니다.
      </p>
      <dl>
        <template v-for="[m, d, rule] in rules" :key="m"
          ><dt>{{ m }}</dt>
          <dd>{{ d }}<br />{{ rule }}</dd></template
        >
      </dl>
    </details>
  </section>
</template>

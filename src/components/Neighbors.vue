<script setup lang="ts">
import { computed } from 'vue'
import { data, feature } from '../domain/data'
import { fmt, quantity, type Config, type Learned } from '../domain/model'
import Plot from './Plot.vue'
const props = defineProps<{ t: Learned; c: Config; cv: boolean }>()
const index = defineModel<number>('probe', { default: 0 })
const sample = computed(() => props.t.probes![index.value] ?? props.t.probes![0])
const ds = computed(() => data[props.c.dataset])
const answer = (n: number) => ds.value.labels[n] ?? quantity(props.c.dataset, n)
</script>
<template>
  <h3>어느 이웃을 참고했을까요?</h3>
  <p>KNN은 학습으로 정하는 계수가 없습니다. 학습 데이터 {{ t.rows }}행을 그대로 기억합니다.</p>
  <p v-if="cv" class="note">이웃과 그림은 테스트를 뺀 80% 전체로 다시 학습한 결과입니다.</p>
  <p class="note" v-if="!t.curve && !t.grid">
    테스트를 제외한 첫 세 행을 예시로 씁니다. 학습에 쓴 행이라면 자기 자신도 이웃에 포함됩니다.
  </p>
  <div class="options">
    <button v-for="(s, i) in t.probes" :key="i" :aria-pressed="index === i" @click="index = i">
      {{ s.point.length <= 2 ? s.point.join(', ') + (t.curve ? 'mm' : '') : '예시 ' + (i + 1) }}
    </button>
  </div>
  <p>
    선택한 입력의 예측은 <strong>{{ answer(sample.prediction) }}</strong>입니다.
    {{
      ds.labels.length ? '이웃의 정답별 표 수를 확인합니다.' : '가까운 이웃의 정답을 평균 낸 값입니다.'
    }}
  </p>
  <p v-if="ds.labels.length">
    {{
      ds.labels
        .map((name, i) => name + ' ' + sample.neighbors.filter((n) => n[2] === i).length + '표')
        .join(' · ')
    }}
  </p>
  <template v-if="t.grid">
    <p>
      원은 {{ ds.labels[0] }}, 삼각형은 {{ ds.labels[1] }}입니다. 배경색이 바뀌는 곳이 두 예측의
      경계입니다. 십자 표시는 새 점, 테두리는 이웃입니다.
    </p>
    <Plot
      :points="t.points!"
      :selected="sample.point"
      :neighbors="sample.neighbors"
      :grid="t.grid"
      :x="ds.columns[0]"
      :y="ds.columns[1]"
      title="학습한 점과 새 점 · 격자에서 계산한 결정 경계"
    />
  </template>
  <p class="note">
    행 번호는 원본 순서입니다. 거리는 {{ c.scale ? '표준화한 값' : '입력값' }}으로 계산하고 표에는 원래
    값을 표시합니다.
  </p>
  <div class="scroll" tabindex="0">
    <table>
      <thead>
        <tr>
          <th>행</th>
          <th>거리</th>
          <th>정답</th>
          <th v-for="key in t.features" :key="key">
            {{ feature(c.dataset, key) }}<small>{{ key }}</small>
          </th>
        </tr>
      </thead>
      <tbody>
        <tr>
          <th>선택한 입력</th>
          <td>—</td>
          <td>—</td>
          <td v-for="(v, i) in sample.point" :key="i">{{ +v.toFixed(4) }}</td>
        </tr>
        <tr v-for="n in sample.neighbors" :key="n[0]">
          <th>{{ n[0] }}</th>
          <td>{{ fmt(n[1]) }}</td>
          <td>{{ answer(n[2]) }}</td>
          <td v-for="(v, i) in n.slice(3)" :key="i">{{ +v.toFixed(4) }}</td>
        </tr>
      </tbody>
    </table>
  </div>
  <template v-if="t.outside"
    ><h3>날개가 가장 긴 펭귄보다 날개가 더 길다면?</h3>
    <p>
      학습한 펭귄의 날개 길이는 최대 {{ Math.max(...t.points!.map((p) => p[0])) }}mm입니다. 이보다 길면
      끝쪽 이웃들의 평균으로 예측합니다.
    </p>
    <table>
      <thead>
        <tr>
          <th>날개 길이</th>
          <th>예측 몸무게</th>
        </tr>
      </thead>
      <tbody>
        <tr v-for="(v, i) in t.outside" :key="i">
          <th>{{ t.probes![i + 1].point[0] }}mm</th>
          <td>{{ quantity(c.dataset, v) }}</td>
        </tr>
      </tbody>
    </table></template
  >
</template>

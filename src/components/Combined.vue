<script setup lang="ts">
import { computed, ref, watch } from 'vue'
import { data, feature, cell } from '../domain/data'
import { type Config, type Result, type Member, fmt, memberNames } from '../domain/model'
import Glossary from './Glossary.vue'
import Lines from './Lines.vue'
const p = defineProps<{ r: Result; c: Config; cv: boolean; label: string }>()
const t = computed(() => p.r.tree)
const name = (key: string) => (key === 'single' ? '결정트리 한 그루' : memberNames[key as Member])
const labels = computed(() => data[p.c.dataset].labels)
const hard = computed(() => p.c.voting === 'hard')
const groups = computed(() => {
  const all = t.value.votes ?? []
  return [
    { title: '의견이 갈린 행', rows: all.filter((v) => new Set(v.predictions).size > 1) },
    { title: 'Hard와 Soft의 답이 다른 행', rows: all.filter((v) => v.soft !== v.hard) },
    { title: '모든 행', rows: all },
  ]
})
const scope = ref(0),
  pos = ref(0)
watch(
  groups,
  (g) => {
    scope.value = g[0].rows.length ? 0 : 2
    pos.value = 0
  },
  { immediate: true },
)
function chooseScope(index: number) {
  scope.value = index
  pos.value = 0
}
const rows = computed(() => groups.value[scope.value].rows)
const row = computed(() => rows.value[pos.value])
const chosen = computed(() => (hard.value ? row.value.hard : row.value.soft))
const winner = computed(() => labels.value[chosen.value])
function probabilities(values: number[]) {
  let digits = 3
  while (digits < 20 && new Set(values.map((v) => v.toFixed(digits))).size < new Set(values).size)
    digits++
  return values.map((v) => v.toFixed(digits))
}
</script>
<template>
  <template v-if="row">
    <h3>한 행의 예측이 어떻게 합쳐질까요?</h3>
    <p v-if="cv" class="note">각 행을 검증에 쓴 겹에서 나온 예측입니다.</p>
    <div class="options">
      <button
        v-for="(g, i) in groups"
        :key="i"
        :disabled="!g.rows.length"
        :aria-pressed="scope === i"
        @click="chooseScope(i)"
      >
        {{ g.title }} {{ g.rows.length }}개
      </button>
    </div>
    <div class="line row-navigation">
      <button :disabled="pos === 0" @click="pos--">이전 행</button
      ><span>{{ pos + 1 }} / {{ rows.length }}</span
      ><button :disabled="pos === rows.length - 1" @click="pos++">다음 행</button>
    </div>
    <details>
      <summary>원본 {{ row.index + 1 }}번째 행의 입력값</summary>
      <p v-for="(v, key) in row.inputs" :key="key">
        {{ feature(c.dataset, String(key)) }} ·
        {{ cell(c.dataset, data[c.dataset].keys.indexOf(String(key)), v) }}
      </p>
    </details>
    <table class="votes">
      <thead>
        <tr>
          <th scope="col">모델</th>
          <th scope="col" v-for="label in labels" :key="label">{{ label }}</th>
        </tr>
      </thead>
      <tbody>
        <tr v-for="(s, i) in t.comparisons" :key="s.name">
          <th scope="row">{{ name(s.name) }}</th>
          <td v-for="(prob, j) in probabilities(row.probabilities[i])" :key="j">
            <template v-if="hard">{{ row.predictions[i] === j ? '1표' : '' }}</template>
            <template v-else
              >{{ prob
              }}<span class="bar" aria-hidden="true"
                ><span :style="{ width: row.probabilities[i][j] * 100 + '%' }"></span></span
            ></template>
          </td>
        </tr>
      </tbody>
      <tfoot>
        <tr>
          <th scope="row">{{ hard ? '표 수' : '평균' }}</th>
          <td v-for="(total, j) in row.total" :key="j" :class="{ chosen: chosen === j }">
            {{ hard ? total + '표' : probabilities(row.total)[j] }}
            <span v-if="!hard" class="bar" aria-hidden="true"
              ><span :style="{ width: total * 100 + '%' }"></span
            ></span>
            <span v-if="chosen === j" class="prediction">최종 예측</span>
          </td>
        </tr>
      </tfoot>
    </table>
    <p>
      최종 예측 <b>{{ winner }}</b> · 실제 정답 <b>{{ labels[row.actual] }}</b> ·
      <b>{{ chosen === row.actual ? '맞음' : '틀림' }}</b>
    </p>
    <p v-if="row.tie" class="note">
      {{ hard ? '표 수가 같아' : '평균 확률이 똑같아' }} 동점인 종류 중 번호가 가장 작은
      {{ winner.split('(')[0] }}({{ chosen }})을 골랐습니다.
    </p>
    <p v-if="row.soft !== row.hard">
      {{ hard ? 'Soft로 확률을 평균 내면' : 'Hard로 표를 세면' }} 답이 달라집니다. 예측은
      {{ labels[hard ? row.soft : row.hard] }}입니다.
    </p>
  </template>
  <template v-else-if="t.stages">
    <h3>트리를 더할수록 점수가 어떻게 변할까요?</h3>
    <p v-if="t.stages[0].length === 1">트리가 한 그루라 점수의 변화를 선으로 이을 수 없습니다.</p>
    <template v-else>
      <p v-if="cv">각 트리 수에서 겹별 정확도를 평균 냈습니다.</p>
      <p v-if="label === '테스트'" class="warning">
        이 곡선을 보고 설정을 고르면 테스트 점수는 참고로만 봅니다.
      </p>
      <Lines :series="t.stages" :labels="['학습', label]" title="트리 수에 따른 정확도" />
    </template>
    <h3>뽑히지 않은 행으로 채점한 <Glossary term="OOB" /> 정확도</h3>
    <p>
      <b v-if="t.missing">채점 가능한 {{ t.rows - t.missing! }}행의 정확도 {{ fmt(t.covered!) }}</b>
      <b v-else>OOB 정확도(oob_score_) {{ fmt(t.oob!) }} · 학습 {{ t.rows }}행</b>
    </p>
    <p>학습 행마다 그 행을 뽑지 않은 트리로만 채점합니다. 테스트 점수가 아닙니다.</p>
    <p v-if="cv">테스트를 제외한 80%로 다시 학습해 구했습니다.</p>
    <p v-if="t.missing" class="warning">
      학습 {{ t.rows }}행 중 {{ t.missing }}행은 모든 트리에 뽑혀 채점할 트리가 없습니다. scikit-learn은
      이 행도 0번 종류({{ labels[0] }})로 답한 것으로 세어 전체 정확도(oob_score_)가
      {{ fmt(t.oob!) }}입니다. 트리 수를 늘려 보세요.
    </p>
    <p class="note">OOB는 기본 분류 기준으로 계산하므로 바꾼 기준값이 반영되지 않습니다.</p>
  </template>
</template>
<style scoped>
.row-navigation {
  margin-top: 1rem;
}
.votes {
  table-layout: fixed;
  font-variant-numeric: tabular-nums;
}
.votes :is(th, td) {
  white-space: normal;
  text-align: center;
  overflow-wrap: anywhere;
}
.votes th:first-child {
  text-align: left;
}
.votes tfoot {
  background: var(--area);
}
.votes tfoot td {
  vertical-align: top;
}
.votes .chosen {
  font-weight: 700;
  background: color-mix(in srgb, var(--green) 16%, var(--bg));
}
.prediction {
  display: block;
  color: var(--green);
}
.bar,
.bar span {
  display: block;
  border-radius: 3px;
  height: 5px;
}
.bar {
  margin-top: 0.35rem;
  background: var(--line);
}
.bar span {
  background: var(--green);
}
@media (max-width: 550px) {
  th,
  td {
    padding: 0.6rem 0.2rem;
    font-size: var(--chart);
  }
}
</style>

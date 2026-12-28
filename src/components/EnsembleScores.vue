<script setup lang="ts">
import { closeCounts } from '../domain/paired'
import { computed } from 'vue'
import { data } from '../domain/data'
import { type Config, type Result, type Member, memberNames, fmt, models } from '../domain/model'
const p = defineProps<{ r: Result; c: Config; cv: boolean; label: string }>()
const t = computed(() => p.r.tree)
const name = (key: string) => (key === 'single' ? '결정트리 한 그루' : memberNames[key as Member])
const best = computed(() => {
  const scores = t.value.comparisons!
  const high = Math.max(...scores.map((s) => s.score))
  return scores.filter((s) => Math.abs(s.score - high) < 1e-12)
})
// 공동 1위의 두 방향 건수가 모두 같을 때만 설명을 한 번으로 묶는다.
const sameCounts = computed(
  () =>
    best.value.length > 1 &&
    best.value.every(
      (s) =>
        s.ensembleOnly === best.value[0].ensembleOnly &&
        s.individualOnly === best.value[0].individualOnly,
    ),
)
const count = computed(() => p.r.matrix.flat().reduce((a, b) => a + b, 0))
const unit = computed(() => data[p.c.dataset].unit)
const model = computed(() => models[p.c.model].name)
</script>
<template>
  <section class="ensemble-scores">
    <h3>{{ t.votes ? '개별 모델과 비교하면 어떨까요?' : '결정트리 한 그루와 비교하면 어떨까요?' }}</h3>
    <p v-if="!t.votes">같은 깊이 제한으로 학습 행 전체를 한 번씩 사용한 결정트리와 비교합니다.</p>
    <div class="scroll" tabindex="0">
      <table>
        <thead>
          <tr>
            <th>모델</th>
            <th>학습 정확도</th>
            <th>{{ label }} 정확도</th>
          </tr>
        </thead>
        <tbody>
          <tr v-for="s in t.comparisons" :key="s.name">
            <th>{{ name(s.name) }}</th>
            <td>{{ fmt(s.train) }}</td>
            <td>{{ fmt(s.score) }}</td>
          </tr>
          <tr>
            <th>
              {{ models[c.model].name }} {{ t.votes ? (c.voting === 'hard' ? '(Hard)' : '(Soft)') : '' }}
            </th>
            <td>{{ fmt(r.train.accuracy) }}</td>
            <td>{{ fmt(r.score.accuracy) }}</td>
          </tr>
        </tbody>
      </table>
    </div>

    <p v-if="t.votes">
      개별 점수가 가장 높은 모델은 {{ best.map((s) => name(s.name)).join(', ') }}입니다.
    </p>
    <p v-for="s in sameCounts ? best.slice(0, 1) : best" :key="s.name">
      <template v-if="sameCounts">각 모델과 따로 비교한 결과가 같습니다.</template>
      {{ cv ? '모든 겹을 합친 검증' : label }} {{ count }}{{ unit }} 중 {{ model }}만 맞힌 것은
      {{ s.ensembleOnly }}{{ unit }}, {{ sameCounts ? '상대 모델' : name(s.name) }}만 맞힌 것은
      {{ s.individualOnly }}{{ unit }}입니다.
      <template v-if="s.ensembleOnly === s.individualOnly"
        >맞힌 수가 같습니다.
        <template v-if="t.votes"
          >Voting은 특정 모델 하나를 고르지 않고 행마다 예측을 합쳤습니다.</template
        ></template
      >
      <template v-else-if="closeCounts(s.ensembleOnly, s.individualOnly)">이만한 차이로는 어느 쪽이 낫다고 말하기 어렵습니다.</template>
      <template v-else
        >{{ model }}의 {{ label }} 정확도가 {{ r.score.accuracy > s.score ? '높습니다.' : '낮습니다.' }}
        <template v-if="label === '검증'"
          >교차검증에서도 같은 결과가 나오는지 확인해 보세요.</template
        ></template
      >
    </p>
  </section>
</template>
<style scoped>
@media (max-width: 550px) {
  th,
  td {
    white-space: normal;
    padding: 6px 3px;
  }
}
</style>

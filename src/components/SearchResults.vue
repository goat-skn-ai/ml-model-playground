<script setup lang="ts">
import { computed, ref } from 'vue'
import { fmt } from '../domain/model'
import { display, explain, fields, plan, param, type Finding, type Row } from '../domain/search'
import { regression } from '../domain/data'
const p = defineProps<{ finding: Finding; ready: boolean }>()
defineEmits(['apply'])
const s = computed(() => p.finding.request),
  o = computed(() => p.finding.outcome)
const best = computed(() => o.value.rows[o.value.best])
const columns = computed(() =>
  fields(s.value.base, s.value.folds).map((f) => ({
    ...f,
    title: f.name + '(' + param(f.key, s.value.base) + ')',
  })),
)
function value(row: Row, key: string) {
  return Object.hasOwn(row.params, key) ? display(row.params[key], key) : '해당 없음'
}
const comparison = computed(() =>
  columns.value.map(({ key, title }) => {
    const c = s.value.base
    const before =
      key === 'gamma' && c.kernel === 'linear'
        ? '해당 없음'
        : display(c[key] as string | number | null, key)
    return { title, before, after: value(best.value, key) }
  }),
)
const describe = (which: 'before' | 'after') =>
  comparison.value
    .filter((r) => r[which] !== '해당 없음')
    .map((r) => r.title + ' ' + r[which])
    .join(' · ')
const changes = computed(() =>
  comparison.value
    .filter((r) => r.before !== r.after)
    .map((r) => r.title + ' ' + r.before + ' → ' + r.after)
    .join(' · '),
)
const active = computed(() =>
  columns.value.filter((f) => f.key !== 'gamma' || s.value.choices.kernel.includes('rbf')),
)
const varying = computed(() => active.value.filter((f) => s.value.choices[f.key].length > 1))
const fixed = computed(() => {
  const { choices, base } = s.value
  const items = active.value
    .filter((f) => choices[f.key].length === 1)
    .map(
      (f) => f.title + ' ' + display(choices[f.key][0], f.key) + (f.key === 'gamma' ? ' (rbf만)' : ''),
    )
  if (choices.k) items.push('표준화(scale) ' + (base.scale ? '켬' : '끔'))
  if (base.model === 'logistic') items.push('최대 반복 횟수(max_iter) ' + base.max_iter)
  return items.join(' · ')
})
const all = ref(false)
const ranked = computed(() => [...o.value.rows].sort((a, b) => a.rank - b.rank))
const extent = computed(() => ranked.value.map((r) => r.mean))
function position(row: Row) {
  const lo = Math.min(...extent.value),
    hi = Math.max(...extent.value)
  return hi === lo ? 50 : (100 * (row.mean - lo)) / (hi - lo)
}
</script>
<template>
  <h3>가장 좋은 조합(best_params_)</h3>
  <p>{{ describe('after') }}</p>
  <p>
    평균 검증 점수(best_score_) · {{ regression(s.base.dataset) ? 'R²' : '정확도' }}
    <b>{{ fmt(best.mean) }}</b>
  </p>
  <p v-if="o.failed" class="warning">
    학습 {{ plan(s).fits }}번 중 {{ o.failed }}번이 최대 반복 횟수에 닿았습니다.
  </p>
  <h3>찾기 전 설정과 비교</h3>
  <p>{{ describe('before') }}</p>
  <p>{{ changes ? '바뀐 설정 · ' + changes : '바뀐 설정이 없습니다.' }}</p>
  <p>두 설정을 같은 {{ s.folds }}겹으로 비교했습니다.</p>
  <div class="scroll" tabindex="0">
    <table>
      <thead>
        <tr>
          <th>검증 점수</th>
          <th>찾기 전</th>
          <th>가장 좋은 조합</th>
        </tr>
      </thead>
      <tbody>
        <tr>
          <th>평균</th>
          <td>{{ fmt(o.before.mean) }}</td>
          <td>{{ fmt(best.mean) }}</td>
        </tr>
        <tr>
          <th>표준편차</th>
          <td>{{ fmt(o.before.sd) }}</td>
          <td>{{ fmt(best.sd) }}</td>
        </tr>
        <tr v-for="(v, i) in best.scores" :key="i">
          <th>{{ i + 1 }}겹</th>
          <td>{{ fmt(o.before.scores[i]) }}</td>
          <td>{{ fmt(v) }}</td>
        </tr>
      </tbody>
    </table>
  </div>
  <h3>결과 읽는 법</h3>
  <p v-for="line in explain(finding)" :key="line">{{ line }}</p>
  <button class="primary" :disabled="!ready" @click="$emit('apply')">이 조합으로 실행하기</button>
  <h3>조합별 검증 점수</h3>
  <p v-if="fixed">고정한 값 · {{ fixed }}</p>
  <p>
    {{ s.random ? 'RandomizedSearchCV' : 'GridSearchCV' }} · 전체 {{ plan(s).total }}개 중
    {{ ranked.length }}개를 확인했습니다.
  </p>
  <p class="note">
    점은 확인한 평균의 최솟값부터 최댓값 사이의 위치입니다. 순위는 소수점 아홉째 자리까지 비교합니다.
  </p>
  <div class="scroll" tabindex="0">
    <table
      class="ranking"
      :class="{
        bagging: s.base.model === 'bagging' || s.base.model === 'svr',
        svr: s.base.model === 'svr',
      }"
    >
      <thead>
        <tr>
          <th>순위</th>
          <th class="parameter" v-for="f in varying" :key="f.key">
            {{ f.name
            }}<small v-if="s.base.model === 'svr'">regressor__<wbr />svr__<wbr />{{ f.key }}</small>
            <small v-else>{{ param(f.key, s.base) }}</small>
          </th>
          <th>평균</th>
          <th>표준편차</th>
          <th>위치</th>
        </tr>
      </thead>
      <tbody>
        <tr v-for="(r, i) in ranked.slice(0, all ? undefined : 10)" :key="i">
          <td data-label="순위">{{ r.rank }}</td>
          <td class="parameter" :data-label="f.name" v-for="f in varying" :key="f.key">
            {{ value(r, f.key) }}
          </td>
          <td data-label="평균">{{ fmt(r.mean) }}</td>
          <td data-label="표준편차">{{ fmt(r.sd) }}</td>
          <td>
            <svg width="62" height="16" aria-hidden="true">
              <path d="M5 8H57" stroke="var(--edge)" />
              <circle :cx="5 + position(r) * 0.52" cy="8" r="5" fill="var(--c0)" />
            </svg>
          </td>
        </tr>
      </tbody>
    </table>
  </div>
  <button v-if="ranked.length > 10" class="link" @click="all = !all">
    {{ all ? '접기' : '나머지 ' + (ranked.length - 10) + '개 펼치기' }}
  </button>
</template>
<style scoped>
.ranking .parameter {
  text-align: left;
}
.ranking td,
.ranking th {
  white-space: nowrap;
  padding-inline: 0.5rem;
}
@media (min-width: 581px) {
  .ranking.svr th.parameter {
    white-space: normal;
    overflow-wrap: anywhere;
  }
  .ranking.svr :is(th, td) {
    padding-inline: 0.2rem;
  }
}
@media (max-width: 580px) {
  .bagging thead {
    position: absolute;
    width: 1px;
    height: 1px;
    overflow: hidden;
    clip-path: inset(50%);
  }
  .bagging,
  .bagging tbody {
    display: block;
  }
  .bagging tr {
    display: flex;
    flex-wrap: wrap;
    justify-content: space-between;
    border-bottom: 1px solid var(--line);
  }
  .bagging td {
    border: 0;
    text-align: left;
  }
  .bagging td:first-child {
    font-weight: 700;
  }
  .bagging tr::after {
    content: '';
    order: 1;
    flex-basis: 100%;
  }
  .bagging td:nth-last-child(-n + 3) {
    order: 2;
  }
  .bagging td[data-label]::before {
    content: attr(data-label) ' ';
    color: var(--sub);
  }

  .ranking td,
  .ranking th {
    padding: 0.45rem 0.35rem;
    font-size: var(--chart);
  }
}
</style>

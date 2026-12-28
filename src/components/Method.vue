<script setup lang="ts">
import { computed } from 'vue'
import { data, regression } from '../domain/data'
import { methods, partition, isCV, type Config } from '../domain/model'
import { methodNotes, reading } from '../domain/copy'
import Glossary from './Glossary.vue'
import Figure from './Figure.vue'
const c = defineModel<Config>({ required: true })
const ds = computed(() => data[c.value.dataset])
const split = computed(() =>
  partition(ds.value.size, regression(c.value.dataset) ? '회귀' : '분류', c.value.method, c.value.folds),
)
const maximum = computed(() => Math.min(10, ...ds.value.pool))
const chunks = computed(() => {
  const s = split.value
  return [...(s.folds.length ? s.folds : [s.train, ...(s.valid ? [s.valid] : [])]), s.test].map(
    (n, i, a) => {
      const offset = a.slice(0, i).reduce((x, y) => x + y, 0)
      const kind = i === a.length - 1 ? 1 : (s.folds.length ? i === 0 : i === 1) ? 2 : 0
      return {
        n,
        kind,
        label: s.folds.length && kind !== 1 ? i + 1 + '겹' : ['학습', '테스트', '검증'][kind],
        x: (offset * 720) / ds.value.size,
        width: (n * 720) / ds.value.size,
      }
    },
  )
})
</script>
<template>
  <section id="method">
    <div class="line">
      <h2><span class="num">03</span>학습과 평가 방법</h2>
      <div class="inline">
        <select v-model="c.method" aria-label="평가 방법">
          <option
            v-for="(label, id) in methods"
            :key="id"
            :hidden="id === 'stratified' && regression(c.dataset)"
            :value="id"
            :disabled="
              (id === 'stratified' && regression(c.dataset)) ||
              (!split.validationAllowed && id === 'validation')
            "
          >
            {{ label }}
          </option>
        </select>
        <select v-if="isCV(c.method)" v-model.number="c.folds" aria-label="겹 수">
          <option v-for="k in 8" :key="k" :disabled="k + 2 > maximum" :value="k + 2">
            {{ k + 2 }}겹
          </option>
        </select>
      </div>
    </div>
    <p>
      {{
        regression(c.dataset) && c.method === 'kfold'
          ? methodNotes.kfold.split(' 정답 비율')[0]
          : methodNotes[c.method]
      }}
    </p>
    <p v-if="maximum < 10 && isCV(c.method)">
      가장 적은 종류가 {{ maximum }}개라 {{ maximum }}겹까지만 나눌 수 있습니다.
    </p>
    <p v-if="split.small" class="warning">
      100행 미만이라 검증에 남는 행이 너무 적어 세 묶음으로 나눌 수 없습니다. 테스트
      {{ split.test }}행에서
      <template v-if="regression(c.dataset)"
        >한 행의 절대 오차가 {{ split.test }}g 커지면 MAE가 1g 커집니다.</template
      ><template v-else>한 행이 정확도를 {{ split.impact.toFixed(2) }}%p 바꿉니다.</template>
    </p>
    <Figure
      :title="
        isCV(c.method)
          ? '1겹을 검증에 쓰고 나머지 겹으로 학습 · 학습 ' +
            split.train +
            '행, 검증 ' +
            split.valid +
            '행, 테스트 ' +
            split.test +
            '행'
          : '전체 ' + ds.size + '행을 나눈 모습'
      "
    >
      <div class="partition">
        <svg
          viewBox="0 0 720 96"
          role="img"
          :aria-label="chunks.map((p) => p.label + ' ' + p.n + '행').join(', ')"
          :class="{ many: split.folds.length > 0 }"
        >
          <g v-for="p in chunks" :key="p.x" :transform="'translate(' + p.x + ' 0)'">
            <rect y="37" height="18" :width="p.width - 2" :fill="'var(--c' + p.kind + ')'" />
            <text :x="p.width / 2" y="25" text-anchor="middle">{{ p.label }}</text>
            <text :x="p.width / 2" y="81" text-anchor="middle">{{ p.n }}행</text>
          </g>
        </svg>
        <div class="small-bars">
          <div v-for="p in chunks" :key="p.x">
            <b>{{ p.label }}</b>
            <svg viewBox="0 0 100 12" role="img" :aria-label="p.label + ' ' + p.n + '행'">
              <rect width="100" height="12" fill="var(--area)" />
              <rect height="12" :width="p.width / 7.2" :fill="'var(--c' + p.kind + ')'" />
            </svg>
            <span>{{ p.n }}행</span>
          </div>
        </div>
      </div></Figure
    >
    <p class="note">
      {{
        regression(c.dataset)
          ? '난수 42로 전체의 20%를 테스트로 남깁니다. 회귀는 종류별 비율을 맞추지 않습니다.'
          : reading.split
      }}
      <template v-if="c.method === 'validation'">{{ reading.validation }}</template>
    </p>
    <div class="terms">
      <Glossary v-for="t in ['학습', '검증', '테스트', '교차검증', '겹'] as const" :key="t" :term="t" />
    </div>
  </section>
</template>

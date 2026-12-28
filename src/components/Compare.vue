<script setup lang="ts">
import Plot from './Plot.vue'
import { computed } from 'vue'
import { metrics, where } from '../domain/interpret'
import { compare, settingsRows, measurement, comparisonSummary } from '../domain/compare'
import { type Run, isCV, fmt, coefficient, quantity } from '../domain/model'
import { data, feature } from '../domain/data'
import { question } from '../domain/plots'
const props = defineProps<{ previous: Run; current: Run; probe: number }>()
const report = computed(() => compare(props.previous, props.current))
const runs = computed(() => [props.previous, props.current])
const settings = computed(() => settingsRows(props.previous.config, props.current.config))
const changed = computed(() => settings.value.filter((row) => row.a !== row.b))
const polynomial = computed(() => props.current.config.model === 'poly')
const learned = computed(() => {
  if (report.value.kind === 'settings') return []
  const rows = (name: string, fn: (run: Run) => number | string) => ({
    name,
    values: runs.value.map(fn),
  })
  const t = props.current.result.tree
  const d = props.current.config.dataset
  const size = rows('그림의 학습 행 수', (r) => r.result.tree.rows)
  if (t.comparisons)
    return [
      rows('학습 행 수', (r) => r.result.tree.rows),
      ...(t.oob !== undefined
        ? [
            rows('채점 가능한 행의 OOB 정확도', (r) => fmt(r.result.tree.covered!)),
            rows('OOB에서 빠진 행 수', (r) => r.result.tree.missing!),
          ]
        : []),
    ]
  if (t.probes) {
    const sample = (r: Run) => r.result.tree.probes![props.probe] ?? r.result.tree.probes![0]
    return [
      size,
      rows(
        '선택한 입력의 예측',
        (r) => data[d].labels[sample(r).prediction] ?? quantity(d, sample(r).prediction),
      ),
      rows('가까운 순서의 행 번호', (r) =>
        sample(r)
          .neighbors.map((n) => n[0])
          .join(', '),
      ),
    ]
  }
  if (t.supportCount !== undefined)
    return [
      size,
      rows('서포트 벡터 수', (r) => r.result.tree.supportCount!),
      rows('허용 오차 (위아래)', (r) => quantity(d, r.result.tree.tube!)),
    ]
  if (t.support)
    return [
      size,
      ...data[d].labels.map((label, i) =>
        rows(label + ' 서포트 벡터 수', (r) => r.result.tree.support![i]),
      ),
    ]
  if (t.weights)
    return [
      size,
      rows('최대 실제 반복 횟수', (r) => Math.max(...r.result.tree.iterations!)),
      ...t.weights.flatMap((_, j) => {
        const name = t.weights!.length === 1 ? '' : data[d].labels[j] + ' '
        return [
          rows(name + '절편', (r) => coefficient(r.result.tree.biases![j])),
          ...t.features.map((key) =>
            rows(name + feature(d, key) + ' 계수', (r) => {
              const m = r.result.tree,
                i = m.features.indexOf(key)
              return i < 0 ? '사용 안 함' : coefficient(m.weights![j][i])
            }),
          ),
        ]
      }),
    ]
  if (t.intercept !== undefined)
    return [
      ...(polynomial.value ? [rows('만든 열 수', (r) => r.result.tree.features.length)] : [size]),
      rows('절편', (r) => coefficient(r.result.tree.intercept!)),
      ...[...new Set(runs.value.flatMap((r) => r.result.tree.features))].map((key) =>
        rows(feature(d, key) + ' 계수', (r) => {
          const m = r.result.tree,
            i = m.features.indexOf(key)
          return i < 0 ? '사용 안 함' : coefficient(m.importance[i])
        }),
      ),
    ]
  return [
    rows('그림의 학습 행 수', (run) => run.result.tree.rows),
    ...(t.nodes.length
      ? [
          rows('첫 질문', (run) => question(run.config.dataset, run.result.tree)),
          rows('실제 깊이', (run) => run.result.tree.depth),
          rows('잎 수', (run) => run.result.tree.leaves),
        ]
      : t.oob !== undefined
        ? [rows('OOB 점수', (r) => fmt(r.result.tree.oob!))]
        : []),
    ...props.current.result.tree.features.map((name) =>
      rows(feature(props.current.config.dataset, name) + ' 중요도', (run) => {
        const tree = run.result.tree
        const i = tree.features.indexOf(name)
        return i === -1 ? '해당 없음' : coefficient(tree.importance[i])
      }),
    ),
  ]
})
const coefficients = computed(() => (polynomial.value ? learned.value.slice(2) : []))
const mainRows = computed(() => (polynomial.value ? learned.value.slice(0, 2) : learned.value))
const same = (r: (typeof learned.value)[number]) =>
  r.name !== '선택한 입력의 예측' && r.values[0] === r.values[1]
const unchanged = computed(() => (polynomial.value ? [] : mainRows.value.filter(same)))
const different = computed(() =>
  mainRows.value
    .filter((r) => polynomial.value || !same(r))
    .sort((a, b) => Number(b.name === '선택한 입력의 예측') - Number(a.name === '선택한 입력의 예측')),
)
const zeros = computed(() => unchanged.value.filter((row) => row.values[0] === '0.0000').length)
</script>
<template>
  <h3>바꾸기 전과 후</h3>
  <p>{{ comparisonSummary(previous, current) }}</p>
  <div v-if="changed.length" class="scroll" tabindex="0">
    <table class="changes">
      <thead>
        <tr>
          <th>바뀐 설정</th>
          <th>
            {{
              changed.some((x) => x.key === 'columns') &&
              previous.config.dataset === current.config.dataset
                ? '전 · 빠진 열'
                : '전'
            }}
          </th>
          <th>
            {{
              changed.some((x) => x.key === 'columns') &&
              previous.config.dataset === current.config.dataset
                ? '후 · 더한 열'
                : '후'
            }}
          </th>
        </tr>
      </thead>
      <tbody>
        <tr v-for="row in changed" :key="row.name">
          <th>{{ row.name }}</th>
          <td>{{ row.a }}</td>
          <td>
            <strong>{{ row.b }}</strong>
          </td>
        </tr>
      </tbody>
    </table>
  </div>
  <details>
    <summary>그대로인 설정</summary>
    <p v-for="row in settings.filter((r) => r.a === r.b)" :key="row.name">
      {{ row.name }} · {{ row.a }}
    </p>
  </details>
  <template v-if="report.kind !== 'settings'">
    <div class="scroll" tabindex="0">
      <table :class="{ 'wide-values': current.config.dataset === 'penguins' }">
        <caption>
          {{
            data[current.config.dataset].name
          }}
          · 실행 점수
        </caption>
        <thead>
          <tr>
            <th>지표</th>
            <th v-for="(run, i) in runs" :key="run.id">
              {{ i === 0 ? '전' : '후' }}
              <template v-if="report.kind === 'side'">
                <small>{{ measurement(run.config) }}</small>
                <small>{{ where(run.config) }} 점수</small>
              </template>
            </th>
            <th v-if="report.kind === 'scores'">차이</th>
          </tr>
        </thead>
        <tbody>
          <tr v-for="row in report.rows" :key="row.name">
            <th>{{ row.name }}</th>
            <td>{{ fmt(row.before) }}</td>
            <td>{{ fmt(row.after) }}</td>
            <td v-if="'difference' in row">
              {{ row.difference > 0 ? '+' : '' }}{{ fmt(row.difference) }}
            </td>
          </tr>
          <template v-if="runs.some((a) => isCV(a.config.method))"
            ><tr
              v-for="metric in metrics(current.config, current.result, true).filter(
                (m) => previous.result.score[m.k] != null,
              )"
              :key="metric.k"
            >
              <th>{{ metric.name }} 표준편차</th>
              <td v-for="a in runs" :key="a.id">
                {{ isCV(a.config.method) ? fmt(a.result.sd[metric.k]!) : '해당 없음' }}
              </td>
              <td v-if="report.kind === 'scores'"></td></tr
          ></template>
          <tr>
            <th>채점할 때 학습한 행 수</th>
            <td v-for="a in runs" :key="a.id">
              {{ [...new Set(a.result.folds.map((f) => f.train))].join(' 또는 ') }}
            </td>
            <td v-if="report.kind === 'scores'"></td>
          </tr>
        </tbody>
      </table>
    </div>
    <template
      v-if="current.config.model === 'svr' && previous.result.tree.curve && current.result.tree.curve"
    >
      <p>
        파선은 바꾸기 전, 실선은 바꾼 뒤의 예측선입니다.
        <template v-if="current.result.tree.features.length > 1"
          >그림은 입력 한 열만으로 따로 학습한 결과입니다.</template
        >
      </p>
      <Plot
        title="설정에 따른 예측선 변화"
        :points="[]"
        :previous="previous.result.tree.curve"
        :line="current.result.tree.curve"
        :x="data[current.config.dataset].columns[current.result.tree.axis!]"
        :y="data[current.config.dataset].columns.at(-1)!"
      />
    </template>
    <h3>{{ current.result.tree.probes ? '선택한 입력의 이웃과 예측' : '학습한 값' }}</h3>
    <p v-if="current.result.tree.probes">
      위에서 고른 같은 입력을 비교합니다. KNN은 계수 없이 학습 데이터를 그대로 기억합니다.
    </p>
    <p v-if="!different.length">바뀐 값이 없습니다.</p>
    <template v-for="(list, i) in [different, unchanged, coefficients]" :key="i">
      <component v-if="list.length" :is="i ? 'details' : 'div'"
        ><summary v-if="i === 2">계수 {{ list.length }}개 비교</summary>
        <summary v-else-if="i">
          그대로인 값 {{ list.length }}개<template v-if="zeros"> · 모두 0인 항목 {{ zeros }}개</template>
        </summary>
        <div class="scroll" tabindex="0">
          <table>
            <thead>
              <tr>
                <th>항목</th>
                <th>전</th>
                <th>후</th>
              </tr>
            </thead>
            <tbody>
              <tr v-for="row in list" :key="row.name">
                <th>{{ row.name }}</th>
                <td v-for="(v, j) in row.values" :key="j" :class="{ wrapCell: String(v).length > 25 }">
                  {{ v }}
                </td>
              </tr>
            </tbody>
          </table>
        </div>
      </component></template
    ></template
  >
</template>

<script setup lang="ts">
import { computed } from 'vue'
import EnsembleScores from './EnsembleScores.vue'
import Combined from './Combined.vue'
import Ensemble from './Ensemble.vue'
import Logistic from './Logistic.vue'
import Svc from './Svc.vue'
import Regression from './Regression.vue'
import Neighbors from './Neighbors.vue'
import Linear from './Linear.vue'
import Plot from './Plot.vue'
import { models, quantity } from '../domain/model'
import { regressionBaseline } from '../domain/interpret'
import { data, positive } from '../domain/data'
import { fmt, isCV, type Config, type Result } from '../domain/model'
import { baseline, gap, gapText, metrics, where } from '../domain/interpret'
import { reading } from '../domain/copy'
import Folds from './Folds.vue'
import Tree from './Tree.vue'
import Glossary from './Glossary.vue'
import Figure from './Figure.vue'
const props = defineProps<{ c: Config; r: Result; final?: boolean }>()
const probe = defineModel<number>('probe', { default: 0 })
const views = {
  tree: Tree,
  regtree: Tree,
  neighbors: Neighbors,
  linear: Linear,
  poly: Linear,
  forest: Ensemble,
  boost: Ensemble,
  logistic: Logistic,
  svr: null,
  svc: Svc,
}
const labels = computed(() =>
  positive(props.c.dataset) ? ds.value.labels : [...ds.value.labels].reverse(),
)
const ds = computed(() => data[props.c.dataset])
const cv = computed(() => !props.final && isCV(props.c.method))
const label = computed(() => where(props.c, props.final))
const measures = computed(() => metrics(props.c, props.r, cv.value))
</script>
<template>
  <div :data-testid="final ? 'final-result' : 'result'">
    <p v-if="r.tree.failed?.length" class="warning">
      반복 상한에 도달해 {{ r.tree.failed.length }}번의 학습에서 계수가 수렴하지 않았습니다. 반복 횟수를
      늘려 다시 확인합니다.
    </p>
    <template v-if="r.pairs"
      ><h3>평균으로 예측했을 때보다 오차가 작을까요?</h3>
      <p>{{ regressionBaseline(c, r) }}</p>
      <p class="note">R²는 높을수록, MAE·MSE·RMSE는 낮을수록 좋습니다.</p></template
    >
    <template v-else
      ><h3>기준 모델보다 많이 맞혔을까요?</h3>
      <p>{{ baseline(r.score.accuracy - r.dummy.accuracy) }}</p>
      <p class="note">
        <Glossary term="기준 모델" />(DummyClassifier)과 같은 행으로 채점했습니다.
      </p></template
    >
    <div class="scroll" tabindex="0">
      <table
        class="scores"
        :data-svr="c.model === 'svr' || undefined"
        :class="{ 'wide-values': c.dataset === 'penguins' }"
      >
        <thead>
          <tr>
            <th>지표</th>
            <th>기준 모델</th>
            <th>학습</th>
            <th>{{ label }}</th>
          </tr>
        </thead>
        <tbody>
          <tr v-for="m in measures" :key="m.k">
            <th><Glossary :term="m.name" /></th>
            <td>{{ fmt(r.dummy[m.k]!) }}</td>
            <td>{{ fmt(r.train[m.k]!) }}</td>
            <td>
              <b>{{ fmt(r.score[m.k]!) }}</b>
            </td>
          </tr>
        </tbody>
      </table>
    </div>
    <p v-if="r.dummy.precision === 0 && r.dummy.recall === 0" class="note">
      기준 모델은 찾으려는 쪽을 한 번도 예측하지 않아 정밀도와 재현율이 모두 0입니다.
    </p>
    <p v-if="cv" class="note">{{ reading.averages }}</p>
    <p v-if="cv && r.score.auc != null && r.folds.some((f) => f.score.auc == null)" class="note">
      한 종류만 있는 겹은 ROC-AUC를 계산할 수 없어 평균과 표준편차에서 제외했습니다.
    </p>
    <EnsembleScores v-if="r.tree.comparisons" :r="r" :c="c" :label="label" :cv="cv" />
    <h3>학습한 사례에만 잘 맞을까요?</h3>
    <p v-if="r.pairs">
      학습 R²에서 {{ label }} R²를 빼면 <b>{{ fmt(gap(r)) }}</b>입니다.
      {{ gapText(gap(r), label, 'R²') }}
    </p>
    <p v-else>
      학습 정확도에서 {{ label }} 정확도를 빼면 <b>{{ fmt(gap(r)) }}</b>입니다.
      {{ gapText(gap(r), label) }}
    </p>
    <Folds v-if="cv" :r="r" :c="c" />
    <h3>{{ r.pairs ? '예측이 실제와 얼마나 달랐을까요?' : '어떻게 맞히고 틀렸을까요?' }}</h3>
    <p v-if="ds.labels.length === 2">
      찾으려는 쪽은
      <b>{{ ds.labels[positive(c.dataset)] }}({{ positive(c.dataset) }})</b>입니다.<template
        v-if="!r.tree.support && c.model !== 'voting'"
      >
        확률이 {{ c.threshold }}{{ positive(c.dataset) ? '보다 클 때만' : ' 이상일 때' }} 이쪽으로
        봅니다.</template
      ><template v-else-if="r.tree.support"
        >{{ ' ' }}ROC-AUC는 결정 경계에서 어느 쪽에 있는지를 나타내는 점수로 계산했습니다.</template
      >
    </p>
    <div v-for="m in measures" :key="m.k" class="metric" :data-metric="m.k">
      <div>
        <Glossary :term="m.name" /><strong>{{ fmt(r.score[m.k]!) }}</strong>
      </div>
      <p>{{ m.text }}</p>
    </div>
    <Regression v-if="r.pairs" :r="r" :c="c" :cv="cv" />
    <template v-else>
      <template v-if="ds.labels.length > 2">
        <div class="scroll" tabindex="0">
          <table>
            <caption>
              품종별 점수{{
                cv ? ' · 겹별 평균' : ''
              }}
            </caption>
            <thead>
              <tr>
                <th>품종</th>
                <th><Glossary term="정밀도" /></th>
                <th><Glossary term="재현율" /></th>
                <th><Glossary term="F1-score" /></th>
              </tr>
            </thead>
            <tbody>
              <tr v-for="(row, i) in r.byClass" :key="i">
                <th>{{ labels[i] }}</th>
                <td v-for="(v, j) in row" :key="j">{{ fmt(v) }}</td>
              </tr>
            </tbody>
          </table>
        </div>
        <p class="note">{{ reading.perClass }}</p>
      </template>
      <h3><Glossary term="혼동 행렬" /></h3>
      <p>{{ reading.matrix }}</p>
      <details v-if="labels.length === 2">
        <summary>네 칸을 읽는 방법</summary>
        <p>젠투와 아델리는 펭귄의 종 이름입니다. 아래 그림은 펭귄 10마리 중 젠투를 찾는 예입니다.</p>
        <Figure title="놓친 경우와 잘못 고른 경우"
          ><img
            class="concept"
            src="/images/confusion.svg"
            alt="실제는 행, 예측은 열로 둡니다. 오른쪽 위가 잘못 고른 수, 왼쪽 아래가 놓친 수입니다."
        /></Figure>
      </details>
      <Figure
        :title="(cv ? '모든 겹의 검증 예측을 모은 결과' : label + ' 결과') + ' · 단위는 ' + ds.unit"
      >
        <svg
          class="matrix"
          :class="{ long: !positive(c.dataset) }"
          :viewBox="positive(c.dataset) ? '0 0 500 279' : '-75 0 590 279'"
          role="img"
          :aria-label="
            r.matrix
              .map(
                (row, i) =>
                  '실제 ' +
                  labels[i] +
                  ', ' +
                  row.map((v, j) => labels[j] + ' 예측 ' + v + ds.unit).join(', '),
              )
              .join('. ')
          "
        >
          <text x="109" y="20" text-anchor="end">예측 →</text>
          <text x="109" y="45" text-anchor="end">실제 ↓</text>
          <g v-for="(row, i) in r.matrix" :key="i">
            <text :x="119 + ((i + 0.5) * 376) / row.length" y="28" text-anchor="middle">
              {{ labels[i] }}
            </text>
            <text x="109" :y="48 + ((i + 0.5) * 226) / row.length + 5" text-anchor="end">
              {{ labels[i] }}
            </text>
            <g
              v-for="(v, j) in row"
              :key="j"
              :transform="
                'translate(' + (119 + (j * 376) / row.length) + ' ' + (48 + (i * 226) / row.length) + ')'
              "
            >
              <rect
                :width="376 / row.length - 3"
                :height="226 / row.length - 3"
                :fill="i === j ? 'var(--c0)' : 'var(--c1)'"
                :opacity="v === 0 ? 0.04 : i === j ? 0.23 : 0.12"
              />
              <text
                class="count"
                :font-weight="i === j ? 750 : 400"
                text-anchor="middle"
                :x="188 / row.length"
                :y="113 / row.length + (row.length === 2 ? -4 : 7)"
              >
                {{ v }}
              </text>
              <text v-if="row.length === 2" text-anchor="middle" :x="188 / row.length" y="82">
                {{
                  [
                    ['맞힘 · TN', '잘못 고름 · FP'],
                    ['놓침 · FN', '찾음 · TP'],
                  ][i][j]
                }}
              </text>
            </g>
          </g>
        </svg></Figure
      >
      <template v-if="r.roc.length">
        <h3><Glossary term="ROC 곡선" /></h3>
        <p>
          {{
            r.tree.support
              ? '경계 점수의 기준을 바꾸면서 잘못 고른 비율과 찾아낸 비율을 이었습니다.'
              : reading.roc
          }}
        </p>
        <p v-if="cv" class="note">
          {{ r.tree.support ? reading.pooled.replace('확률', '점수') : reading.pooled }}
        </p>
        <Figure title="기준값에 따른 두 비율의 변화">
          <svg
            class="roc"
            viewBox="0 0 470 388"
            role="img"
            :aria-label="'ROC 곡선. ' + label + ' ROC-AUC ' + fmt(r.score.auc!)"
          >
            <g v-for="x in [0, 0.25, 0.5, 0.75, 1]" :key="x">
              <path
                :d="'M' + (81 + 300 * x) + ' 16v300M81 ' + (316 - 300 * x) + 'h300'"
                stroke="var(--line)"
                fill="none"
              />
              <text :x="81 + 300 * x" y="342" text-anchor="middle">{{ x }}</text>
              <text x="69" :y="321 - 300 * x" text-anchor="end">{{ x }}</text>
            </g>
            <path d="M81 316 L381 16" stroke="var(--sub)" stroke-width="2" stroke-dasharray="6 5" />
            <polyline
              :points="r.roc.map(([x, y]) => 81 + x * 300 + ',' + (316 - y * 300)).join(' ')"
              stroke="var(--c0)"
              stroke-width="4"
              fill="none"
            />
            <text x="230" y="375" text-anchor="middle">잘못 고른 비율</text>
            <text transform="translate(24 173) rotate(-90)" text-anchor="middle">찾아낸 비율</text>
          </svg></Figure
        >
      </template>
    </template>
    <Combined
      v-if="c.model === 'voting' || c.model === 'bagging'"
      :r="r"
      :label="label"
      :c="c"
      :cv="cv"
    />
    <template v-else-if="c.model === 'svr'">
      <h3>예측선과 허용 오차 범위</h3>
      <p>
        {{ cv ? '테스트를 뺀 전체 행으로 다시 학습한 모델에서 ' : '' }}학습 {{ r.tree.rows }}행 중 서포트
        벡터는 {{ r.tree.supportCount }}개입니다. epsilon 설정값이 {{ c.epsilon }}일 때 허용 오차는 학습
        정답 표준편차의 {{ c.epsilon }}배로, 위아래 {{ quantity(c.dataset, r.tree.tube!) }}입니다.
      </p>
      <p v-if="r.tree.effectiveGamma">
        점수를 낸 모델의 gamma는 {{ +r.tree.effectiveGamma.toPrecision(6) }}입니다.
      </p>
      <p>
        실선은 예측선, 옅은 띠는 허용 오차 범위입니다.
        <template v-if="r.tree.rows > 500"
          >학습점이 500개를 넘어 점이 겹치므로 테두리를 생략했습니다.</template
        >
        <template v-else>테두리가 있는 점은 그림 속 모델의 서포트 벡터입니다.</template>
      </p>
      <p v-if="r.tree.features.length > 1">
        점수는 모든 열을 쓴 모델의 결과입니다. 그림은 {{ ds.columns[r.tree.axis!] }} 한 열만으로 따로
        학습했습니다.
        <template v-if="c.kernel === 'rbf' && c.gamma === 'scale'"
          >그림 속 모델의 gamma는 1입니다.</template
        >
      </p>
    </template>
    <component
      v-else
      :is="views[models[c.model].view]"
      :final="final"
      :t="r.tree"
      :c="c"
      :cv="cv"
      v-model:probe="probe"
    />
    <p v-if="models[c.model].view === 'poly'">
      위 점수는 {{ ds.keys.length - 1 }}개 입력을 모두 사용한 모델의 결과입니다. 아래 곡선은 같은 학습
      행에서 {{ ds.columns[0] }} 하나만 사용해 {{ c.degree }}차로 따로 학습했습니다. 점은 실제 학습
      행입니다.
    </p>
    <Plot
      v-if="r.tree.curve"
      :step="!!r.tree.outside || !!r.tree.nodes.length"
      :points="r.tree.points!"
      :line="r.tree.curve"
      :x="ds.columns[c.model === 'svr' ? r.tree.axis! : 0]"
      :tube="r.tree.tube"
      :vectors="c.model === 'svr' ? r.tree.vectors : undefined"
      :y="ds.columns.at(-1)!"
      :title="
        c.model === 'svr'
          ? '학습점과 SVR 예측선'
          : r.tree.outside || r.tree.nodes.length
            ? '학습한 펭귄과 계단 모양 예측선'
            : models[c.model].view === 'poly'
              ? c.degree + '차 예측 곡선 · ' + ds.columns[0] + ' 한 열'
              : '학습한 펭귄과 예측 직선'
      "
    />
    <details>
      <summary>이 결과에 대하여</summary>
      <p>
        브라우저의 Pyodide 314.0.8과 scikit-learn {{ r.version }}으로 계산했습니다. 파이썬 환경과
        라이브러리 버전에 따라 결과가 조금 달라질 수 있습니다.
      </p>
      <p
        v-if="!r.tree.comparisons && (r.tree.nodes.length || r.tree.oob !== undefined || r.tree.stages)"
      >
        다른 버전의 scikit-learn에서 실행하면 트리를 쓰는 모델의 점수가 달라질 수 있습니다.
      </p>
    </details>
  </div>
</template>

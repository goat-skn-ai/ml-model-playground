<script setup lang="ts">
import { computed, ref } from 'vue'
import { type Config, type Learned, quantity, fmt } from '../domain/model'
import { data, feature, regression } from '../domain/data'
import { layout, question, regions, sx, sy } from '../domain/plots'
import Figure from './Figure.vue'
import Glossary from './Glossary.vue'
const props = defineProps<{ c: Config; t: Learned; cv: boolean }>()
const expanded = ref(false)
const hidePoints = ref(false)
function lines(i: number, depth: number) {
  const { c, t } = props
  const [left, , , threshold, count, prediction] = t.nodes[i]
  if (left < 0)
    return regression(c.dataset)
      ? [quantity(c.dataset, prediction), count + '행']
      : [data[c.dataset].labels[prediction], count + '행']
  const key = t.features[t.nodes[i][2]]
  const name =
    (
      {
        s4: '지단백 비율',
        s5: '중성지방 로그',
        s2: '저밀도 지단백',
        s3: '고밀도 지단백',
        s1: '총 콜레스테롤',
        bmi: '체질량 지수',
        flipper_length_mm: '날개 길이',
      } as Record<string, string>
    )[key] ?? feature(c.dataset, key)
  const parts =
    name.length <= 4
      ? [name]
      : name === '사우샘프턴 탑승'
        ? ['사우샘프턴', '탑승']
        : name === '형제·배우자 수'
          ? ['형제·', '배우자 수']
          : name === '부모·자녀 수'
            ? ['부모·', '자녀 수']
            : name.split(' ')
  if (parts[0].length > 5) parts.splice(0, 1, parts[0].slice(0, 4), parts[0].slice(4))
  return [
    ...parts,
    ...(String(Number(threshold.toFixed(4))).length > 7 && parts.length === 1
      ? ['≤', String(Number(threshold.toFixed(4)))]
      : ['≤' + Number(threshold.toFixed(4))]),
    count + '행',
    ...(!expanded.value && depth === 3 ? ['아래 생략'] : []),
  ]
}
const drawing = computed(() => layout(props.t, expanded.value))
const order = computed(() =>
  props.t.importance
    .map((value, i) => ({ value, key: props.t.features[i] }))
    .sort((a, b) => b.value - a.value),
)
</script>
<template>
  <p v-if="regression(c.dataset)">
    잎에서는 그곳에 모인 정답의 평균으로 예측합니다. 그림에는 열 이름을 줄여 표시합니다.
  </p>
  <h3>어떤 질문을 골랐을까요?</h3>
  <p v-if="!t.depth">
    조건을 충족하는 질문이 없어 한 번도 나누지 못했습니다. 모든 행을
    <b>{{ data[c.dataset].labels[t.nodes[0][5]] ?? quantity(c.dataset, t.nodes[0][5]) }}</b> 하나로
    예측합니다.
  </p>
  <p v-else>
    첫 질문은 <b>{{ question(c.dataset, t) }}</b>입니다. 조건에 맞으면 왼쪽, 아니면 오른쪽으로
    내려갑니다.
  </p>
  <p class="note" v-if="cv">트리와 중요도는 테스트를 뺀 80% 전체로 다시 학습한 결과입니다.</p>
  <p class="note" v-if="c.dataset === 'titanic'">‘여부’와 ‘탑승’ 열은 해당하면 1, 아니면 0입니다.</p>
  <p class="note" v-if="t.depth && c.dataset !== 'iris'">질문의 기준은 소수 넷째 자리까지 표시합니다.</p>
  <p class="note" v-if="c.threshold !== 0.5">
    잎에 표시한 종류{{ t.points ? '와 결정 경계는' : '는' }} 현재 기준값({{ c.threshold }})으로 정한
    예측입니다.
  </p>
  <p v-if="c.dataset === 'iris'" class="note">길이와 너비의 단위는 cm입니다.</p>
  <div class="line">
    <b data-testid="tree-summary">실제 깊이 {{ t.depth }} · 잎 {{ t.leaves }}개 · 학습 {{ t.rows }}행</b>
    <button v-if="drawing.hidden || expanded" @click="expanded = !expanded">
      {{ expanded ? '세 단계만 보기' : drawing.hidden + '개 노드 생략 · 모두 펼치기' }}
    </button>
  </div>
  <Figure
    :title="
      drawing.width > 624 ? '학습한 결정트리 · 좌우로 이동해 가지를 확인합니다.' : '학습한 결정트리'
    "
  >
    <svg
      class="tree"
      :data-root="drawing.nodes.at(-1)?.x"
      :viewBox="'0 0 ' + drawing.width + ' ' + drawing.height"
      :style="{ width: drawing.width / 16 + 'rem', minWidth: drawing.width / 16 + 'rem' }"
      role="img"
      :aria-label="'깊이 ' + t.depth + ', 잎 ' + t.leaves + '개. 첫 질문 ' + question(c.dataset, t)"
    >
      <g v-for="(e, i) in drawing.edges" :key="i">
        <path
          :d="'M' + e.x + ' ' + e.y + 'v11H' + e.end + 'v29'"
          fill="none"
          stroke="var(--sub)"
          stroke-width="1.6"
        />
        <text :x="e.end + (e.yes ? 5 : -5)" :y="e.y + 31" :text-anchor="e.yes ? 'start' : 'end'">
          {{ e.yes ? '예' : '아니요' }}
        </text>
      </g>
      <g
        v-for="n in drawing.nodes"
        :key="n.i"
        :transform="'translate(' + n.x + ' ' + n.y + ')'"
        text-anchor="middle"
      >
        <rect
          x="-37"
          y="1"
          width="74"
          height="98"
          rx="6"
          :fill="t.nodes[n.i][0] < 0 ? 'var(--area)' : 'var(--bg)'"
          :stroke="t.nodes[n.i][0] < 0 ? 'var(--green)' : 'var(--link)'"
          stroke-width="1.6"
        />
        <text
          v-for="(line, j) in lines(n.i, n.depth)"
          :key="j"
          :y="55 + (j - (lines(n.i, n.depth).length - 1) / 2) * 18"
          :font-weight="
            j === 0 || (j === 1 && t.nodes[n.i][0] >= 0 && !line.startsWith('≤')) ? 700 : 500
          "
        >
          {{ line }}
        </text>
      </g>
    </svg>
  </Figure>
  <h3><Glossary term="특성 중요도" /></h3>
  <p>
    {{
      t.depth
        ? '나누는 데 가장 많이 기여한 특성은 ‘' + feature(c.dataset, order[0].key) + '’입니다.'
        : '한 번도 나누지 않아 모든 특성의 중요도가 0입니다.'
    }}
  </p>
  <Figure title="특성별로 나누기에 기여한 비중">
    <svg
      class="feature-chart"
      v-if="!regression(c.dataset)"
      :viewBox="'0 0 560 ' + order.length * 50"
      role="img"
      :aria-label="order.map((e) => feature(c.dataset, e.key) + ' ' + fmt(e.value)).join(', ')"
    >
      <g v-for="(e, i) in order" :key="e.key" :transform="'translate(0 ' + 50 * i + ')'">
        <text x="0" y="19">{{ feature(c.dataset, e.key) }}</text>
        <text x="0" y="39" class="sub">{{ e.key }}</text>
        <rect x="172" y="15" width="303" height="16" fill="var(--area)" />
        <rect x="172" y="15" :width="303 * e.value" height="16" fill="var(--c0)" />
        <text x="555" y="30" text-anchor="end">{{ fmt(e.value) }}</text>
      </g>
    </svg>
    <div v-else>
      <p v-for="e in order" :key="e.key">
        {{ feature(c.dataset, e.key) }} · {{ fmt(e.value)
        }}<meter style="width: 100%" :value="e.value" />
      </p></div
  ></Figure>
  <template v-if="t.points && !t.curve">
    <h3>두 무리를 어디서 나눴을까요?</h3>
    <p>배경색이 바뀌는 곳이 결정 경계입니다. 학습한 점의 모양은 실제 무리를 나타냅니다.</p>
    <label class="check"><input type="checkbox" v-model="hidePoints" />점 숨기기</label>
    <Figure
      :title="
        hidePoints
          ? '결정 경계 · 파란색은 0번, 주황색은 1번 무리'
          : '결정 경계 · 원은 0번, 삼각형은 1번 무리'
      "
    >
      <svg
        viewBox="0 0 610 455"
        role="img"
        aria-label="반달 모양 학습 데이터와 트리가 가로 또는 세로로 나눈 예측 영역. 파란 배경은 0번, 주황 배경은 1번입니다."
      >
        <g class="regions" shape-rendering="crispEdges" opacity=".46">
          <rect
            v-for="(p, i) in regions(t)"
            :key="i"
            :x="p.x"
            :y="p.y"
            :width="p.w"
            :height="p.h"
            :fill="'var(--c' + p.label + ')'"
          />
        </g>
        <g v-if="!hidePoints" opacity=".56" class="points">
          <g
            v-for="([x, y, k], i) in t.points"
            :key="i"
            :transform="'translate(' + sx(x) + ' ' + sy(y) + ')'"
          >
            <path v-if="k" d="M0 -2.25L2.2 1.9H-2.2Z" fill="var(--c1)" />
            <circle v-else r="1.65" fill="var(--c0)" />
          </g>
        </g>
        <text v-for="i in [-2, -1, 0, 1, 2, 3]" :key="i" :x="sx(i)" y="414" text-anchor="middle">
          {{ i }}
        </text>
        <text v-for="i in [-1, 0, 1, 2]" :key="i" x="50" :y="sy(i) + 5" text-anchor="end">{{ i }}</text>
        <text x="277" y="445">가로 위치</text>
        <text transform="translate(22 245) rotate(-90)">세로 위치</text>
      </svg></Figure
    >
  </template>
</template>

<script setup lang="ts">
import { computed, ref, watch } from 'vue'
import Lesson from './Lesson.vue'
import { options, range } from './options'
import { minus, factor } from './settings'
import { convolution, kernels } from './convolution'
const keys = range(0, 8).map((i) => 'w' + i)
const weights = (v: number[]) => Object.fromEntries(keys.map((key, i) => [key, v[i]]))
const { c, link, reset } = options<string>(
  { image: 0, kernel: 0, p: 0, s: 1, pool: 0, ...weights(kernels[0]) },
  {
    image: [0, 1, 2],
    kernel: [0, 1, 2],
    p: [0, 1],
    s: [1, 2],
    pool: [0, 1],
    ...Object.fromEntries(keys.map((key) => [key, range(-3, 3, 0.5)])),
  },
)
watch(
  () => c.kernel,
  (k) => {
    if (k < 2) Object.assign(c, weights(kernels[k]))
  },
  { immediate: true },
)
function restore() {
  reset()
  index.value = firstCell()
}
function edit(e: Event, key: string) {
  const input = e.target as HTMLInputElement,
    value = input.value.trim().replaceAll('−', '-')
  if (
    e.type === 'input' &&
    (!value || value.endsWith('.') || !Number.isInteger(+value * 2) || Math.abs(+value) > 3)
  )
    return
  if (value && Number.isFinite(+value)) {
    c[key] = Math.max(-3, Math.min(3, Math.round(+value * 2) / 2))
    c.kernel = 2
  }
  input.value = minus(c[key])
}
const kernel = computed(() => keys.map((key) => c[key]))
const m = computed(() => convolution(c.image, kernel.value, c.p, c.s))
function firstCell() {
  return Math.max(
    0,
    m.value.z.findIndex((v) => v !== 0),
  )
}
const index = ref(firstCell()),
  row = computed(() => Math.floor(index.value / m.value.n)),
  col = computed(() => index.value % m.value.n)
watch(m, () => (index.value = firstCell()))
const patch = computed(() => m.value.patch(row.value, col.value))
const sum = computed(
  () =>
    patch.value.map((j, i) => m.value.input[j] + ' × ' + factor(kernel.value[i])).join(' + ') +
    ' = ' +
    minus(m.value.z[index.value]),
)
const grids = computed(() => [
  { name: '입력', cells: m.value.input },
  { name: '커널', cells: kernel.value },
  { name: '특징 지도', cells: m.value.z },
  ...(c.pool
    ? [
        { name: 'ReLU', cells: m.value.relu },
        { name: '최대 풀링', cells: m.value.pool },
      ]
    : []),
])
const limit = computed(() => Math.max(3, ...m.value.z.map(Math.abs)))
function color(v: number) {
  return v
    ? 'color-mix(in srgb, ' +
        (v > 0 ? 'var(--c0)' : 'var(--c1)') +
        ' ' +
        (14 + (24 * Math.abs(v)) / limit.value) +
        '%, var(--bg))'
    : 'var(--area)'
}
function move(e: KeyboardEvent) {
  const n = m.value.n,
    steps: Record<string, number> = { ArrowUp: -n, ArrowDown: n, ArrowLeft: -1, ArrowRight: 1 }
  if (!Object.hasOwn(steps, e.key)) return
  e.preventDefault()
  index.value = Math.min(n * n - 1, Math.max(0, index.value + steps[e.key]))
  const target = e.target as HTMLElement
  target.parentElement?.querySelectorAll('button')[index.value].focus()
}
const source = computed(
  () => `import torch
from torch.nn import functional as F

image = torch.tensor(${JSON.stringify(m.value.pixels)}, dtype=torch.float32).reshape(1, 1, 7, 7)
kernel = torch.tensor(${JSON.stringify(kernel.value)}, dtype=torch.float32).reshape(1, 1, 3, 3)
z = F.conv2d(image, kernel, padding=${c.p}, stride=${c.s})
print("특징 지도", z[0, 0])
print("출력 크기", z.shape[-2:])${c.pool ? '\nprint("ReLU", z.relu()[0, 0])\nprint("최대 풀링", F.max_pool2d(z.relu(), 2)[0, 0])' : ''}`,
)
</script>
<template>
  <Lesson
    :link
    :source
    :flow="['입력 위에 커널 놓기', '같은 자리끼리 곱하기', '아홉 값 더하기']"
    @reset="restore"
  >
    <template #intro
      ><p>
        왼쪽과 오른쪽의 밝기가 달라지는 곳을 어떻게 찾을까요? 세로 경계 커널은 오른쪽 열의 합에서 왼쪽
        열의 합을 뺍니다.
      </p>
      <p>
        커널을 옮기며 계산한 값을 차례로 적은 그림이 특징 지도입니다. PyTorch는 커널을 뒤집지 않고 그대로
        씁니다.
      </p></template
    >
    <template #controls>
      <label
        >입력 그림<select v-model="c.image">
          <option v-for="(name, i) in ['세로 경계', '가로 경계', '대각선']" :value="i">
            {{ name }}
          </option>
        </select></label
      >
      <label
        >커널<select v-model="c.kernel">
          <option v-for="(name, i) in ['세로 경계', '가로 경계', '직접 입력']" :value="i">
            {{ name }}
          </option>
        </select></label
      >
      <div>
        커널 값 · −3부터 3까지 0.5 간격
        <div class="editor">
          <input
            v-for="(key, i) in keys"
            :key
            :aria-label="'커널 ' + (Math.floor(i / 3) + 1) + '행 ' + ((i % 3) + 1) + '열'"
            :value="minus(c[key])"
            @input="edit($event, key)"
            @change="edit($event, key)"
            @keydown.enter="edit($event, key)"
          />
        </div>
      </div>
      <label
        >패딩(padding)<select v-model="c.p">
          <option v-for="v in [0, 1]" :value="v">{{ v }}</option>
        </select></label
      >
      <label
        >스트라이드(stride)<select v-model="c.s">
          <option v-for="v in [1, 2]" :value="v">{{ v }}</option>
        </select></label
      >
      <label
        >풀링<select v-model="c.pool">
          <option :value="0">안 함</option>
          <option :value="1">최대 2 × 2</option>
        </select></label
      >
    </template>
    <p>
      출력 한 변은 내림((7 + 2 × {{ c.p }} − 3) ÷ {{ c.s }}) + 1 = <b>{{ m.n }}</b>칸입니다.
    </p>
    <p>
      특징 지도의 칸을 누르거나 방향키로 움직여 보세요. 입력에서 테두리가 있는 아홉 칸에 커널이
      놓입니다.<span v-if="c.p"> 점선은 바깥에 붙인 0입니다.</span>
    </p>
    <div class="maps">
      <div v-for="({ name, cells }, g) in grids" :key="name" class="map">
        <b>{{ name }} · {{ Math.sqrt(cells.length) }} × {{ Math.sqrt(cells.length) }}</b>
        <div
          class="grid"
          :style="{ gridTemplateColumns: 'repeat(' + Math.sqrt(cells.length) + ', 1fr)' }"
        >
          <template v-for="(v, i) in cells" :key="i">
            <button
              v-if="g === 2"
              :style="{ background: color(v) }"
              :aria-pressed="index === i"
              :aria-label="Math.floor(i / m.n) + 1 + '행 ' + ((i % m.n) + 1) + '열 ' + minus(v)"
              @click="index = i"
              @keydown="move"
            >
              {{ v > 0 ? '+' : '' }}{{ minus(v) }}
            </button>
            <span
              v-else
              :style="{ background: color(v) }"
              :class="{
                active: g === 0 && patch.includes(i),
                pad: g === 0 && c.p && (i < 9 || i >= 72 || i % 9 === 0 || i % 9 === 8),
                unused: g === 3 && m.n % 2 && (i % m.n === m.n - 1 || i >= m.n * (m.n - 1)),
              }"
              >{{ g !== 0 && v > 0 ? '+' : '' }}{{ minus(v) }}</span
            >
          </template>
        </div>
      </div>
    </div>
    <p v-if="c.pool">
      ReLU가 음수를 0으로 바꿉니다. 왼쪽 위부터 두 칸씩 옮기며 2 × 2 안의 가장 큰 값만 남깁니다.<span
        v-if="m.n % 2"
      >
        빗금 친 마지막 행과 열은 두 칸씩 묶을 수 없어 남습니다.</span
      >
    </p>
    <div class="controls-row">
      <button :disabled="!index" @click="index--">이전</button><b>{{ row + 1 }}행 {{ col + 1 }}열</b
      ><button :disabled="index === m.z.length - 1" @click="index++">다음</button>
    </div>
    <p aria-live="polite">{{ sum }}</p>
    <h3>읽는 법</h3>
    <div class="notice">
      선택한 칸의 합은 {{ minus(m.z[index]) }}입니다.
      <span v-if="m.z[index] === 0"
        >0은 이 자리에서 커널이 찾는 변화가 나타나지 않았다는 뜻입니다. 입력에 그림이 있어도 곱한 값들이
        서로 상쇄될 수 있습니다.</span
      >
      <span v-else-if="c.kernel === 0"
        >{{ m.z[index] > 0 ? '오른쪽' : '왼쪽' }} 열의 합이 반대쪽보다 {{ Math.abs(m.z[index]) }}만큼
        큽니다.</span
      >
      <span v-else-if="c.kernel === 1"
        >{{ m.z[index] > 0 ? '아래' : '위' }} 행의 합이 반대쪽보다 {{ Math.abs(m.z[index]) }}만큼
        큽니다.</span
      >
      <span v-else>직접 입력한 커널의 값과 같은 자리에 있는 입력값을 곱해 더한 결과입니다.</span>
      <span
        style="display: block"
        v-if="c.p && c.kernel === 0 && m.z.some((v, i) => i % m.n === m.n - 1 && v < 0)"
        >오른쪽 끝에서 음수가 나온 까닭은 그림 바깥에 0을 붙였기 때문입니다.</span
      >
    </div>
    <p>
      여기서는 사람이 커널 값을 정했습니다.
      <a href="#/deep-learning/fashion-mnist">13에서는 학습으로 커널 값을 정합니다.</a>
    </p>
    <template #more>
      <h3>필터마다 값이 몇 개 필요할까요?</h3>
      <p>
        Conv2d(3, 8, 3)은 입력 채널 3개에 3 × 3 커널을 쓰는 필터가 8개입니다. 필터마다 편향이 하나씩 있어
        파라미터는 8 × 3 × 3 × 3 + 8 = 224개입니다.
      </p>
      <h3>층을 지날 때의 모양</h3>
      <p>
        흑백 그림 한 장의 모양을 채널 수 × 높이 × 너비 순으로 읽어 보세요. 두 합성곱 모두 패딩 1,
        스트라이드 1에 3 × 3 커널을 씁니다.
      </p>
      <table>
        <tbody>
          <tr
            v-for="(shape, i) in [
              '1 × 28 × 28',
              '8 × 28 × 28',
              '8 × 14 × 14',
              '16 × 14 × 14',
              '16 × 7 × 7',
            ]"
          >
            <th>
              {{ ['입력', '첫 합성곱과 ReLU', '최대 풀링', '둘째 합성곱과 ReLU', '최대 풀링'][i] }}
            </th>
            <td>{{ shape }}</td>
          </tr>
        </tbody>
      </table>
      <p>
        마지막 최대 풀링 대신 AdaptiveAvgPool2d((1, 1))을 쓰면 채널마다 모든 위치의 평균 하나만 남습니다.
        그림 크기가 달라도 16 × 1 × 1을 펼치면 항상 16개입니다. 이를 10개 점수로 바꾸는 층까지 합치면
        파라미터는 80 + 1,168 + 170 = 1,418개입니다.
      </p>
    </template></Lesson
  >
</template>
<style scoped>
.editor,
.grid {
  display: grid;
  gap: 3px;
}
.editor {
  grid-template-columns: repeat(3, minmax(0, 1fr));
  gap: 0 0.45rem;
}
.editor input {
  font: inherit;
  text-align: center;
  min-height: 44px;
  background: var(--bg);
  color: var(--ink);
  border: 1px solid var(--edge);
  border-radius: 5px;
}
.maps {
  display: flex;
  gap: 1rem;
  align-items: flex-start;
  flex-wrap: wrap;
  margin: 1rem 0;
}
.map {
  max-width: 100%;
  overflow: auto;
}
.grid {
  margin-top: 0.5rem;
  font-size: 0.88rem;
  font-variant-numeric: tabular-nums;
}
.grid > * {
  display: grid;
  place-items: center;
  min-width: 1.85em;
  aspect-ratio: 1;
  border-radius: 3px;
  padding: 0 0.09em;
  white-space: nowrap;
  color: var(--ink);
  border: 1px solid transparent;
}
.grid button {
  font-size: inherit;
  min-width: 44px;
  min-height: 44px;
}
.grid .pad {
  border: 1px dashed var(--sub);
}
.grid .active,
.grid button:is(:hover, [aria-pressed='true']) {
  box-shadow: inset 0 0 0 2px var(--green);
}
.grid .unused {
  background-image: repeating-linear-gradient(135deg, transparent 0 5px, var(--edge) 5px 7px) !important;
}
</style>

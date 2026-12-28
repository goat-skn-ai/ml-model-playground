<script setup lang="ts">
import { computed, ref, watch } from 'vue'
import BoxBoard from './BoxBoard.vue'
import Copy from './Copy.vue'
import { corners, overlap, scores, suppress, type Box } from './boxes'
import { options, range } from './options'
const a = { x: 20, y: 20, w: 100, h: 100 }
const presets = [
  { x: 50, y: 50, w: 100, h: 100 },
  { x: 160, y: 20, w: 70, h: 80 },
  a,
  { x: 45, y: 45, w: 50, h: 50 },
]
const initial = [a, presets[0], a, { x: 28, y: 28, w: 90, h: 90 }, { x: 150, y: 30, w: 85, h: 100 }]
const fields = ['x', 'y', 'w', 'h'] as const
const defaults: Record<string, number> = { conf: 0.25, iou: 0.5 },
  choices: Record<string, number[]> = { conf: range(0, 1, 0.01), iou: range(0, 1, 0.01) }
initial.forEach((box, i) =>
  fields.forEach((key) => {
    defaults[key + i] = box[key]
    choices[key + i] = range(key === 'x' || key === 'y' ? 0 : 1, key === 'x' || key === 'w' ? 250 : 180)
  }),
)
const { c, link, reset } = options<string>(defaults, choices)
function set(i: number, b: Box) {
  for (const key of fields) c[key + i] = b[key]
}
function box(i: number) {
  return { x: c['x' + i], y: c['y' + i], w: c['w' + i], h: c['h' + i] }
}
initial.forEach((b, i) => {
  const v = box(i)
  if (v.x + v.w > 250 || v.y + v.h > 180) set(i, b)
})
const pair = computed(() => [box(0), box(1)]),
  candidates = computed(() => [box(2), box(3), box(4)])
const result = computed(() => overlap(pair.value[0], pair.value[1]))
const nms = computed(() => suppress(candidates.value, c.conf, c.iou))
const step = ref(0)
watch(nms, () => (step.value = 0))
const current = computed(() => nms.value.steps[step.value])
// 아주 작거나 거의 완전히 겹쳐도 반올림으로 0 또는 1처럼 보이지 않게 한다.
function ratio(digits: number, scale = 1) {
  const { area, union, iou } = result.value
  const value = iou * scale
  const rounded = +value.toFixed(digits)
  const places = iou > 0 && iou < 1 && (rounded === 0 || rounded === scale) ? digits + 3 : digits
  return { label: value.toFixed(places), exact: (area * scale * 10 ** places) % union === 0 }
}
const fraction = computed(() => ratio(3))
const percent = computed(() => ratio(1, 100))
const number = (n: number) => n.toLocaleString('ko-KR')
const iouCode = computed(
  () => `import torch
from torchvision.ops import box_iou

a, b = torch.tensor(${JSON.stringify(pair.value.map(corners))}, dtype=torch.float64)
wh = (torch.minimum(a[2:], b[2:]) - torch.maximum(a[:2], b[:2])).clamp(min=0)
intersection = wh.prod()
union = (a[2:] - a[:2]).prod() + (b[2:] - b[:2]).prod() - intersection
print("교집합", int(intersection), "합집합", int(union))
print(f"IoU {box_iou(a[None], b[None]).item():.3f}")`,
)
const nmsCode = computed(
  () => `import torch
from torchvision.ops import nms, box_iou

# 같은 클래스의 후보입니다. 좌표는 왼쪽 위와 오른쪽 아래 순서입니다.
boxes = torch.tensor(${JSON.stringify(candidates.value.map(corners))}, dtype=torch.float64)
scores = torch.tensor(${JSON.stringify(scores)}, dtype=torch.float64)
confidence, threshold = ${c.conf}, ${c.iou}
ids = torch.where(scores > confidence)[0]
kept = ids[nms(boxes[ids], scores[ids], threshold)]
print("confidence 통과", ids.tolist())
print("NMS 통과", kept.tolist())
print("남은 점수", scores[kept].tolist())
ious = box_iou(boxes, boxes)
for i in kept.tolist():
    for j in ids.tolist():
        if i != j:
            print(f"{i}번과 {j}번의 IoU {ious[i,j]:.3f}")
    ids = ids[(ids != i) & (ious[i, ids] <= threshold)]`,
)
function restore() {
  reset()
  step.value = 0
}
function preset(i: number) {
  set(0, a)
  set(1, presets[i])
}
</script>
<template>
  <section id="overlap" tabindex="-1">
    <h2>3. 직접 해 보기 ① 두 상자의 겹침 비율(IoU)</h2>
    <div class="controls-row">
      <button
        v-for="(name, i) in ['일부 겹침', '떨어짐', '완전히 같음', '안에 들어감']"
        @click="preset(i)"
      >
        {{ name }}
      </button>
    </div>
    <BoxBoard :boxes="pair" :labels="['A', 'B']" @change="set" />
    <div class="notice" aria-live="polite">
      <div>교집합(빗금) · {{ result.w }} × {{ result.h }} = {{ number(result.area) }}</div>
      <div>
        합집합 · {{ number(pair[0].w * pair[0].h) }} + {{ number(pair[1].w * pair[1].h) }} −
        {{ number(result.area) }} = {{ number(result.union) }}
      </div>
      <b
        >IoU = {{ number(result.area) }} ÷ {{ number(result.union) }} {{ fraction.exact ? '=' : '≈' }}
        {{ fraction.label }}</b
      >
    </div>
    <p>
      두 넓이를 더하면 겹친 부분이 두 번 들어가 한 번 뺍니다.
      {{
        !result.area
          ? '두 상자가 겹치지 않습니다.'
          : result.iou === 1
            ? '위치와 크기가 완전히 같습니다.'
            : '두 상자를 합친 넓이 중 ' + (percent.exact ? '' : '약 ') + percent.label + '%가 겹칩니다.'
      }}
      IoU는 정확도가 아닙니다.
    </p>
    <details>
      <summary>지금 상자로 IoU 계산 코드 보기</summary>
      <Copy :source="iouCode" />
    </details>
  </section>
  <section id="nms" tabindex="-1">
    <h2>4. 직접 해 보기 ② 겹친 후보 정리(NMS)</h2>
    <p>
      세 후보는 모두 같은 클래스라고 가정합니다. 점수는 설명을 위해 정한 값입니다. 먼저 confidence가
      기준을 초과한 후보만 남깁니다. 그중 점수가 가장 높은 후보를 고르고 이 후보와 IoU가 기준을 넘는
      상자를 지웁니다.
    </p>
    <div class="pair limits">
      <label
        >confidence 기준 · {{ c.conf.toFixed(2)
        }}<input type="range" v-model.number="c.conf" min="0" max="1" step=".01" /></label
      ><label
        >NMS의 IoU 기준 · {{ c.iou.toFixed(2)
        }}<input type="range" v-model.number="c.iou" min="0" max="1" step=".01"
      /></label>
    </div>
    <BoxBoard
      :boxes="candidates"
      :labels="['0', '1', '2']"
      :scores
      :active="current?.keep"
      @change="(i, b) => set(i + 2, b)"
    />
    <div class="notice" aria-live="polite">
      <div v-for="id in nms.rejected">
        {{ id }}번 제외 · 점수 {{ scores[id].toFixed(2) }} ≤ confidence 기준 {{ c.conf.toFixed(2) }}
      </div>
      <template v-if="current">
        <div class="controls-row">
          <button :disabled="step === 0" @click="step--">이전 단계</button
          ><b>{{ step + 1 }} / {{ nms.steps.length }}단계</b
          ><button :disabled="step === nms.steps.length - 1" @click="step++">다음 단계</button>
        </div>
        <p>
          남은 후보 중 점수가 가장 높은 {{ current.keep }}번을 남깁니다. 점선 상자이며 점수는
          {{ scores[current.keep].toFixed(2) }}입니다.
        </p>
        <p v-for="r in current.removed">
          {{ r.id }}번 제외 · {{ current.keep }}번과 {{ r.id }}번의 IoU
          {{ r.iou.toFixed(3) === c.iou.toFixed(3) ? r.iou.toFixed(7) : r.iou.toFixed(3) }} &gt; 기준
          {{ c.iou.toFixed(2) }}
        </p>
        <p v-if="!current.removed.length">이번 단계에서 지울 상자는 없습니다.</p>
        <b>마지막에 남는 후보 · {{ nms.kept.map((i) => i + '번').join(', ') }}</b> </template
      ><b v-else>confidence 기준을 넘는 후보가 없어 남는 상자가 없습니다.</b>
    </div>
    <p>
      IoU가 기준과 같으면 지우지 않습니다. 기준을 1에 가깝게 올리면 많이 겹친 상자도 남을 수 있고, 낮추면
      조금만 겹쳐도 지워질 수 있습니다. NMS는 겹친 정도만 보므로 서로 다른 물체도 많이 겹치면 하나를 놓칠
      수 있습니다.
    </p>
    <div class="controls-row">
      <button @click="restore">처음 설정으로</button><a :href="link">현재 설정 링크</a>
    </div>
    <details>
      <summary>지금 후보와 기준으로 NMS 계산 코드 보기</summary>
      <Copy :source="nmsCode" />
    </details>
  </section>
</template>
<style scoped>
.limits {
  padding: 1rem;
  background: var(--area);
  border-radius: var(--radius);
}
.limits input {
  display: block;
  width: 100%;
  margin: 0;
}
section {
  scroll-margin-top: 5rem;
}
.notice .controls-row {
  margin: 0.6rem 0;
}
</style>

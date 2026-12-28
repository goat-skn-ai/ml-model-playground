<script setup lang="ts">
import { ref, computed } from 'vue'
import { overlap, corners, type Box } from './boxes'
const props = defineProps<{ boxes: Box[]; labels: string[]; scores?: number[]; active?: number }>()
const emit = defineEmits<{ change: [index: number, box: Box] }>()
const board = ref<HTMLDivElement>(),
  front = ref(-1)
const fields = { x: '왼쪽 x', y: '위쪽 y', w: '너비', h: '높이' }
const width = 250,
  height = 180
const intersection = computed(() => overlap(props.boxes[0], props.boxes[1]))
const style = (box: Box) => ({
  left: (box.x / width) * 100 + '%',
  top: (box.y / height) * 100 + '%',
  width: (box.w / width) * 100 + '%',
  height: (box.h / height) * 100 + '%',
})
// 이름표를 상자의 쌓임 순서에서 분리하고 작은 상자도 화면 안에 표시한다.
function labelPosition(b: Box, far: boolean) {
  const x = far ? width - b.x - b.w : b.x
  const y = far ? height - b.y - b.h : b.y
  return {
    [far ? 'right' : 'left']: `min(calc(${(x / width) * 100}% + 3px), 100% - 1.2em)`,
    [far ? 'bottom' : 'top']: `min(calc(${(y / height) * 100}% + 3px), 100% - 1.2em)`,
  }
}
const limit = (b: Box) => ({ x: width - b.w, y: height - b.h, w: width - b.x, h: height - b.y })
function update(i: number, key: keyof Box, e: Event) {
  const field = e.target as HTMLInputElement,
    v = field.valueAsNumber,
    b = props.boxes[i]
  if (Number.isInteger(v) && v >= (key === 'x' || key === 'y' ? 0 : 1) && v <= limit(b)[key]) {
    emit('change', i, { ...b, [key]: v })
  } else field.value = String(b[key])
}
function move(i: number, x: number, y: number) {
  const b = props.boxes[i],
    max = limit(b)
  emit('change', i, {
    ...b,
    x: Math.max(0, Math.min(max.x, Math.round(x))),
    y: Math.max(0, Math.min(max.y, Math.round(y))),
  })
}
let drag: { id: number; i: number; x: number; y: number; left: number; top: number } | undefined
function down(i: number, e: PointerEvent) {
  if (!e.isPrimary || e.button !== 0) return
  const el = e.currentTarget as HTMLElement
  el.setPointerCapture(e.pointerId)
  front.value = i
  drag = {
    i,
    id: e.pointerId,
    x: e.clientX,
    y: e.clientY,
    left: props.boxes[i].x,
    top: props.boxes[i].y,
  }
}
function slide(e: PointerEvent) {
  if (!drag || drag.id !== e.pointerId) return
  const el = board.value!
  move(
    drag.i,
    drag.left + ((e.clientX - drag.x) * width) / el.clientWidth,
    drag.top + ((e.clientY - drag.y) * height) / el.clientHeight,
  )
}
function arrow(i: number, e: KeyboardEvent) {
  const delta: Record<string, number[]> = {
    ArrowLeft: [-1, 0],
    ArrowRight: [1, 0],
    ArrowUp: [0, -1],
    ArrowDown: [0, 1],
  }
  if (!Object.hasOwn(delta, e.key)) return
  e.preventDefault()
  const [dx, dy] = delta[e.key],
    b = props.boxes[i]
  move(i, b.x + dx, b.y + dy)
}
function focus(i: number) {
  front.value = i
  board.value!.querySelectorAll('button')[i].focus({ preventScroll: true })
}
</script>
<template>
  <div class="pair">
    <div>
      <div ref="board" class="board" @pointermove="slide" @lostpointercapture="drag = undefined">
        <button
          v-for="(b, i) in boxes"
          :key="i"
          type="button"
          class="box"
          :style="{ ...style(b), zIndex: front === i ? 2 : 1 }"
          :class="{ current: active === i }"
          :aria-label="labels[i] + ' 상자 이동, ' + corners(b).join(', ')"
          @pointerdown="down(i, $event)"
          @focus="front = i"
          @keydown="arrow(i, $event)"
        ></button>
        <span
          v-for="(b, i) in boxes"
          class="box-label"
          aria-hidden="true"
          :style="labelPosition(b, i === 1)"
          >{{ labels[i] }}</span
        >
        <div v-if="!scores" class="hatch" :style="style(intersection)"></div>
      </div>
      <p>
        상자를 끌거나 선택한 뒤 방향키로 옮기세요. 겹쳐서 잡기 어려우면 상자 이름 단추를 눌러 앞으로
        가져올 수 있습니다.
      </p>
    </div>
    <div>
      <p>왼쪽 위가 (0, 0)입니다. x는 오른쪽으로 250까지, y는 아래로 180까지 커집니다.</p>
      <div v-for="(b, i) in boxes" class="coordinates">
        <button @click="focus(i)">{{ labels[i] }} 상자</button>
        <strong v-if="scores">confidence {{ scores[i].toFixed(2) }}</strong>
        <div class="numbers">
          <label v-for="(name, key) in fields"
            >{{ name
            }}<input
              type="number"
              :aria-label="labels[i] + ' ' + name"
              :value="b[key]"
              :min="key === 'x' || key === 'y' ? 0 : 1"
              :max="limit(b)[key]"
              step="1"
              @change="update(i, key, $event)"
              @keydown.enter="update(i, key, $event)"
          /></label>
        </div>
      </div>
    </div>
  </div>
</template>
<style scoped>
.board {
  position: relative;
  aspect-ratio: 250/180;
  margin: 0.65rem auto;
  max-width: 600px;
  background-color: var(--area);
  background-image:
    linear-gradient(var(--line) 1px, transparent 1px),
    linear-gradient(90deg, var(--line) 1px, transparent 1px);
  background-size: 4% 5.55556%;
  outline: 1px solid var(--edge);
}
.board .box {
  position: absolute;
  display: block;
  min-height: 0;
  min-width: 0;
  touch-action: none;
  cursor: grab;
  padding: 0;
  border: 0;
  border-radius: 0;
  --tone: var(--c0);
  box-shadow: inset 0 0 0 3px var(--tone);
  background: color-mix(in srgb, var(--tone) 12%, transparent);
}
.board .box:nth-child(2) {
  --tone: var(--c1);
}
.board .box:nth-child(3) {
  --tone: var(--green);
}
.box:active {
  cursor: grabbing;
}
.box.current {
  outline: 2px dashed var(--ink);
  outline-offset: 2px;
}
.box:focus-visible {
  outline: 3px solid var(--ink);
  outline-offset: 3px;
}
.box-label {
  position: absolute;
  z-index: 4;
  pointer-events: none;
  font-weight: 700;
  text-align: center;
  width: 1.2em;
  background: var(--bg);
  color: var(--ink);

  line-height: 1.2;
}
.hatch {
  pointer-events: none;
  position: absolute;
  z-index: 3;
  background: repeating-linear-gradient(135deg, transparent 0 6px, var(--green) 6px 8px);
  opacity: 0.55;
}
.numbers {
  display: grid;
  grid-template-columns: repeat(4, minmax(0, 1fr));
  gap: 0.5rem;
  margin: 0.45rem 0 1rem;
}
.numbers input {
  display: block;
  min-width: 0;
  width: 100%;
  padding: 0.3rem;
  min-height: 44px;
  font: inherit;
  appearance: textfield;
  color: var(--ink);
  background: var(--bg);
  border: 1px solid var(--edge);
  border-radius: 5px;
}
.coordinates button {
  margin-right: 0.5rem;
}
.numbers input::-webkit-inner-spin-button {
  appearance: none;
}
</style>

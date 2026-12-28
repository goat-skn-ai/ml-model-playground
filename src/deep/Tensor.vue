<script setup lang="ts">
import { minus } from './settings'
import { computed, ref, watch } from 'vue'
import { options, range } from './options'
import { tensor, ops, shapes, shape, indices } from './tensor'
import Lesson from './Lesson.vue'
const ids = indices([7])
const { c, link, reset } = options(
  { a: 3, b: 3, op: 0, dim: 0, target: 4 },
  { a: ids, b: ids, op: range(0, 8), dim: [0, 1, 2], target: ids },
)
watch(
  () => [c.a, c.op],
  () => {
    if (c.op === 8 && shapes[c.a].length !== 2) c.op = 7
  },
  { immediate: true },
)
const result = computed(() => tensor(shapes[c.a], shapes[c.b], ops[c.op], c.dim, shapes[c.target]))
const selected = ref(0)
watch(result, () => (selected.value = 0))
const cell = computed(() => result.value.cells[selected.value])
const grids = computed(() => {
  const list = (['a', 'b'] as const).slice(0, c.op < 5 ? 2 : 1).map((k, j) => {
    const dims = shapes[c[k]],
      expand = c.op < 4 && !result.value.error
    const ids = expand ? result.value.cells.map((v) => v[k][0]) : indices(dims)
    return {
      name: k.toUpperCase(),
      dims,
      width: (expand ? result.value.out : dims).at(-1) ?? 1,
      values: ids.map((id, i) => ({
        v: id + (j ? 7 : 1),
        dim: ids.indexOf(id) !== i,
        active: cell.value?.[k].includes(id),
      })),
    }
  })
  return list
})
const source = computed(() => {
  const make = (k: 'a' | 'b') =>
    k +
    ' = torch.tensor(' +
    JSON.stringify(indices(shapes[c[k]]).map((i) => i + (k === 'a' ? 1 : 7))) +
    ', dtype=torch.float32).reshape(' +
    shape(shapes[c[k]]) +
    ')\n'
  const expr =
    c.op < 5
      ? 'a ' + ops[c.op] + ' b'
      : c.op === 8
        ? 'a.T'
        : c.op === 7
          ? 'a.reshape(' + shape(shapes[c.target]) + ')'
          : 'a.' + ops[c.op] + '(dim=' + [0, 1, 'None'][c.dim] + ')'
  return (
    'import torch\n' +
    make('a') +
    (c.op < 5 ? make('b') : '') +
    'try:\n    result = ' +
    expr +
    '\n    print(tuple(result.shape), result.tolist())\nexcept (RuntimeError, IndexError):\n    print("' +
    result.value.error +
    '")'
  )
})
</script>
<template>
  <Lesson
    :source="source"
    :link="link"
    :flow="['배열의 모양 확인', '축 맞추기', '값 계산']"
    @reset="reset"
  >
    <template #intro
      ><p>
        Tensor는 숫자를 담는 PyTorch 배열입니다. shape는 각 축의 길이를 순서대로 적은 모양입니다. (2,
        3)은 2행 3열입니다.
      </p>
      <p>
        원소별 계산은 마지막 축부터 길이를 맞춥니다. 없는 축이나 길이가 1인 축을 늘려 맞추는 것을
        브로드캐스팅이라고 합니다.
      </p></template
    >
    <template #controls
      ><label
        >연산<select v-model.number="c.op">
          <option v-for="(o, i) in ops" :value="i" :disabled="i === 8 && shapes[c.a].length !== 2">
            {{ o }}
            {{
              ['더하기', '빼기', '원소별 곱', '나누기', '행렬곱', '합계', '평균', '모양 바꾸기', '전치'][
                i
              ]
            }}
          </option>
        </select></label
      >
      <label
        v-for="k in (['a', 'b', 'target'] as const).filter(
          (k) => k === 'a' || (k === 'b' ? c.op < 5 : c.op === 7),
        )"
        >{{ k === 'target' ? '바꿀 모양' : k.toUpperCase() + '의 shape'
        }}<select v-model.number="c[k]">
          <option v-for="(s, i) in shapes" :value="i" :disabled="c.op === 8 && s.length !== 2">
            {{ s.length ? shape(s) : '숫자 하나' }}
          </option>
        </select></label
      >
      <label v-if="[5, 6].includes(c.op)"
        >합칠 축(dim)<select v-model.number="c.dim">
          <option v-for="(d, i) in ['0', '1', '전체']" :value="i">{{ d }}</option>
        </select></label
      ></template
    >
    <p class="notice">
      {{
        result.error ||
        [
          '같은 위치끼리 더합니다.',
          '같은 위치의 B 값을 A에서 뺍니다.',
          '같은 위치끼리 곱합니다.',
          '같은 위치의 A 값을 B 값으로 나눕니다.',
          '앞의 행과 뒤의 열에서 짝을 이룬 값을 곱해 더합니다. 1차원은 앞에서는 한 행, 뒤에서는 한 열로 봅니다.',
          '선택한 방향의 값을 더합니다.',
          '선택한 방향의 값을 더해 개수로 나눕니다.',
          '원소 순서를 유지해 다시 묶습니다.',
          '행과 열을 맞바꿉니다.',
        ][c.op]
      }}
    </p>
    <div class="operands">
      <template v-for="(g, i) in grids"
        ><b v-if="i">{{ ops[c.op] }}</b>
        <div>
          <h3>{{ g.name }} {{ shape(g.dims) }} {{ !g.dims.length ? '숫자 하나' : '' }}</h3>
          <div class="cells" :style="{ '--n': g.width }">
            <span v-for="v in g.values" :class="{ on: v.active, muted: v.dim }">{{ v.v }}</span>
          </div>
        </div></template
      >
    </div>
    <template v-if="cell"
      ><h3>결과 {{ shape(result.out) }} {{ !result.out.length ? '숫자 하나' : '' }}</h3>
      <div class="cells" :style="{ '--n': result.out.at(-1) ?? 1 }">
        <button
          v-for="(r, i) in result.cells"
          :aria-pressed="selected === i"
          :class="{ on: selected === i }"
          @click="selected = i"
        >
          {{ minus(+r.value.toFixed(4)) }}
        </button>
      </div>
      <p>
        결과 칸을 고르면 계산에 쓴 입력에 밑줄이 생깁니다.
        <span v-if="grids.some((g) => g.values.some((v) => v.dim))">흐린 칸은 늘려서 쓴 값입니다.</span>
      </p></template
    >
    <p v-if="c.op >= 7">
      (2, 3)을 (3, 2)로 바꿀 때 reshape의 첫 행은 1, 2이고 전치(.T)의 첫 행은 1, 4입니다. 모양이 같아도
      값의 자리가 다릅니다.
    </p>
    <template #more
      ><h3>신경망 한 층</h3>
      <p>
        X (4, 5) @ W (5, 3) + b (3,) → (4, 3). 한 번에 처리하는 묶음인 배치에 4건이 있습니다. 각 행에
        같은 편향 3개를 더합니다.
      </p>
      <p>
        이미지 배치는 (N, C, H, W) 순서입니다. 이미지 수, 색 정보의 수, 높이, 너비를 뜻합니다.
      </p></template
    ></Lesson
  >
</template>
<style scoped>
.operands {
  display: flex;
  align-items: center;
  gap: clamp(1rem, 2vw, 2rem);
  flex-wrap: wrap;
}
.operands b {
  font-size: 1.35rem;
}
@media (max-width: 520px) {
  .operands {
    flex-direction: column;
    gap: 0.45rem;
  }
  .operands h3 {
    margin-top: 0.25rem;
  }
}

.cells {
  display: grid;
  grid-template-columns: repeat(var(--n), minmax(0, 1fr));
  gap: 0.35rem;
  max-width: 22rem;
}
.cells > * {
  padding: 0.45rem;
  text-align: center;
  background: var(--area);
  min-width: 2.4rem;
  font-variant-numeric: tabular-nums;
}
.cells .on {
  box-shadow: inset 0 -3px var(--green);
  color: var(--green);
  font-weight: bold;
}
.muted {
  opacity: 0.65;
}
</style>

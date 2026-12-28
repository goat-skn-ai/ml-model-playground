<script setup lang="ts">
import { ref, computed, defineAsyncComponent } from 'vue'
import { units, type Unit } from './settings'
const order = Object.keys(units) as Unit[]
const pages = {
  gradient: defineAsyncComponent(() => import('./Gradient.vue')),
  backpropagation: defineAsyncComponent(() => import('./Backprop.vue')),
  'save-load': defineAsyncComponent(() => import('./Restore.vue')),
  review: defineAsyncComponent(() => import('./Review.vue')),
  perceptron: defineAsyncComponent(() => import('./Perceptron.vue')),
  activation: defineAsyncComponent(() => import('./Activation.vue')),
  tensor: defineAsyncComponent(() => import('./Tensor.vue')),
  'output-layer': defineAsyncComponent(() => import('./Output.vue')),
  loss: defineAsyncComponent(() => import('./Loss.vue')),
  optimizer: defineAsyncComponent(() => import('./Optimizer.vue')),
  regularization: defineAsyncComponent(() => import('./Regularization.vue')),
  convolution: defineAsyncComponent(() => import('./Convolution.vue')),
  'fashion-mnist': defineAsyncComponent(() => import('./Fashion.vue')),
  cifar10: defineAsyncComponent(() => import('./Cifar.vue')),
}
import { format } from './settings'
import { terms } from './terms'
import './deep.css'
const props = defineProps<{ hash: string }>()
const slug = props.hash.split('?')[0].split('/').slice(2).join('/') as Unit
const unit = Object.hasOwn(units, slug) ? slug : null
const dialog = ref<HTMLDialogElement>(),
  history = ref(false)
const lab = ref<{ canCompare?: (run: any) => boolean; choose: (run: any) => void }>()
function compare(run: Parameters<NonNullable<typeof lab.value>['choose']>[0]) {
  dialog.value?.close()
  lab.value?.choose(run)
}
function open(log: boolean) {
  history.value = log
  dialog.value?.showModal()
}
const runs = computed(() => {
  if (!history.value) return []
  try {
    return JSON.parse(localStorage.getItem('ml1:deep-runs') || '[]')
  } catch {
    return []
  }
})
</script>
<template>
  <Teleport to="#deep-tools"
    ><button @click="open(false)">용어 풀이</button
    ><button @click="open(true)">실행 기록</button></Teleport
  >
  <main class="deep">
    <template v-if="unit">
      <a href="#/deep-learning">← 단원 고르기</a>
      <h1>{{ units[unit] }}</h1>
      <component
        :is="pages[unit]"
        ref="lab"
        v-bind="
          [
            'gradient',
            'backpropagation',
            'save-load',
            'output-layer',
            'optimizer',
            'regularization',
            'fashion-mnist',
          ].includes(unit)
            ? { hash, onHistory: () => open(true) }
            : {}
        "
      />
      <nav class="controls-row">
        <template v-for="d in [-1, 1]"
          ><a
            v-if="order[order.indexOf(unit) + d]"
            :href="'#/deep-learning/' + order[order.indexOf(unit) + d]"
            >{{ d < 0 ? '← 이전' : '다음 →' }} {{ units[order[order.indexOf(unit) + d]] }}</a
          ></template
        >
      </nav></template
    >
    <template v-else>
      <p class="warning" v-if="slug">이 주소에는 단원이 없습니다. 아래에서 골라 주세요.</p>
      <h1>단원 고르기</h1>
      <p class="lead">
        뉴런 하나의 계산부터 학습한 모델의 복원과 이미지 처리까지, 값을 바꾸며 결과를 확인합니다.
      </p>
      <a class="chapter" v-for="(title, id) in units" :key="id" :href="'#/deep-learning/' + id">
        <span>{{ title.slice(0, 2) }}</span>
        <div>
          <b>{{ title.slice(3) }}</b>
          <p>
            {{
              {
                perceptron: '네 입력을 나누는 직선을 움직이고 은닉층을 넣어 봅니다.',
                activation: '같은 함수를 반복할 때 출력과 기울기를 살펴봅니다.',
                tensor: '배열의 모양을 바꾸며 계산에 쓰인 칸을 찾습니다.',
                'output-layer': '문제에 따라 점수를 예측으로 바꾸는 방법을 비교합니다.',
                loss: '정답과 예측의 차이가 손실에 어떻게 반영되는지 확인합니다.',
                gradient: '접선의 기울기를 따라 움직이고 점 100개에 직선을 맞춥니다.',
                backpropagation: '기울기를 구하는 순간과 가중치를 고치는 순간을 구분합니다.',
                'save-load': '모델을 불러와 예측을 확인하고 학습을 이어 갑니다.',
                review: '한 번의 학습을 복습하고 이미지의 모양을 따라갑니다.',
                optimizer: '학습률과 갱신 방법을 바꿔 최소점으로 가는 길을 비교합니다.',
                regularization: '반달 모양 점을 나누며 학습과 검증 결과를 비교합니다.',
                convolution: '커널을 옮기며 특징 지도의 각 칸이 어떻게 채워지는지 살펴봅니다.',
                'fashion-mnist': '옷과 가방 등 열 가지를 구분하도록 합성곱 신경망을 학습합니다.',
                cifar10: '작은 컬러 이미지를 분류하는 과정과 저장된 결과를 봅니다.',
              }[id]
            }}
          </p>
        </div>
        <span>{{ id === 'cifar10' ? '예시' : '체험' }} →</span></a
      >
    </template>
    <dialog ref="dialog" @close="history = false">
      <header>
        <h2>{{ history ? '실행 기록' : '용어 풀이' }}</h2>
        <button @click="dialog?.close()">닫기</button>
      </header>
      <template v-if="history"
        ><p v-if="!runs.length">아직 학습한 기록이 없습니다.</p>
        <article v-for="run in runs" :key="run.id">
          <a :href="run.url" @click="dialog?.close()">{{ run.title }}</a>
          <p>
            {{
              run.summary ||
              (run.reg
                ? '검증 손실 ' + format(run.values[2]) + ' · 검증 정확도 ' + format(run.values[3])
                : '마지막 손실 ' + format(run.loss.at(-1)))
            }}
          </p>
          <button v-if="lab?.canCompare?.(run)" @click="compare(run)">비교</button>
        </article></template
      >
      <dl v-else>
        <template
          v-for="{ name, meaning } in terms.filter(
            (t) => !unit || t.unit <= Number(units[unit].slice(0, 2)),
          )"
          :key="name"
          ><dt>{{ name }}</dt>
          <dd>{{ meaning }}</dd></template
        >
      </dl>
    </dialog>
  </main>
</template>

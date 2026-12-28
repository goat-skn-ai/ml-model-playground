<script setup lang="ts">
import { drops, decays, widths, format as f } from './settings'
import Chart from './Chart.vue'
import Lab from './Lab.vue'
import { ref } from 'vue'
defineProps<{ hash: string }>()
const lab = ref<InstanceType<typeof Lab>>()
defineExpose({
  canCompare: (r: Parameters<InstanceType<typeof Lab>['choose']>[0]) => lab.value?.canCompare(r),
  choose: (r: Parameters<InstanceType<typeof Lab>['choose']>[0]) => lab.value?.choose(r),
})
defineEmits(['history'])
import Boundary from './Boundary.vue'
import More from './More.vue'
</script>
<template>
  <Lab ref="lab" :hash="hash" :reg="true" @history="$emit('history')">
    <template #intro="{ c, busy, reset }">
      <section>
        <h2>알아보기</h2>
        <div class="split">
          <div>
            <p>
              정규화는 학습하기 쉽게 값의 범위를 맞추는 일입니다. 규제는 학습한 사례에 지나치게 맞추는
              과적합을 줄이는 방법입니다.
            </p>
            <p>
              Dropout은 학습 중 일부 뉴런을 무작위로 쉬게 합니다. 남은 출력은 1 ÷ (1 − 비율)배로
              키웁니다. 평가할 때는 모두 사용합니다.
            </p>
          </div>
          <figure>
            <img
              :src="'./images/deep/' + 'dropout' + '.svg'"
              :alt="'두 은닉층에서 일부 뉴런이 쉬는 모습'"
            />
          </figure>
        </div>
        <figure>
          <img
            :src="'./images/deep/boundaries.svg'"
            alt="같은 학습점에 맞춘 매끄러운 경계와 개별 점에 맞춰 구불거리는 경계"
          />
          <figcaption>이해를 돕기 위해 그린 그림입니다.</figcaption>
        </figure>
      </section>
      <section>
        <h2>데이터 · 반달 모양 점 600개</h2>
        <p>
          종류별 비율을 맞춰 학습 80개와 검증 520개로 나눴습니다. 적은 데이터에 큰 모델을 쓰면 사례를
          외우기 쉬워 과적합이 잘 보입니다. 두 입력은 학습점의 평균을 빼고 표준편차로 나눴습니다.
        </p>
        <Boundary />
        <p>
          입력 2개 → 은닉층 두 개 → 출력 2개 순입니다. 각 은닉층에서 음수를 0으로 바꾸는 ReLU와 Dropout을
          적용합니다. Adam으로 학습률 0.01을 사용하며 에폭마다 80개를 한 번에 학습합니다.
        </p>
      </section>
    </template>
    <template #controls="{ c, normalized }">
      <label
        >Dropout 비율<select id="dropout" v-model.number="c.dropout">
          <option v-for="v in drops" :key="v">{{ v }}</option>
        </select></label
      >
      <label
        >weight decay · 가중치 규제<select id="decay" v-model.number="c.decay">
          <option v-for="v in decays" :key="v">{{ v }}</option>
        </select></label
      >
      <label
        >은닉층마다 쓸 뉴런 수<select id="hidden" v-model.number="c.hidden">
          <option v-for="v in widths" :key="v">{{ v }}</option>
        </select></label
      >
      <label
        >에폭 수<select id="epochs" v-model.number="c.epochs">
          <option v-for="i in 16" :key="i">{{ i * 50 }}</option>
        </select></label
      >
    </template>
    <template #result="{ training, trace, labels, reading }">
      <template v-if="training"
        ><table class="metrics">
          <thead>
            <tr>
              <th>시점</th>
              <th>에폭</th>
              <th v-for="l in labels.slice(0, 4)" :key="l">{{ l }}</th>
            </tr>
          </thead>
          <tbody>
            <tr v-for="(i, j) in [training.best, training.history.length - 1]" :key="j">
              <th>{{ j ? '마지막' : '검증 손실 최저' }}</th>
              <td>{{ i + 1 }}</td>
              <td v-for="(v, k) in training.history[i]" :key="k">{{ f(v) }}</td>
            </tr>
          </tbody>
        </table>
        <p class="notice">{{ reading }}</p>
        <div class="pair">
          <Chart
            title="손실 · 원은 검증 최저점"
            :start="1"
            axis="에폭"
            :mark="training.best"
            :labels="['학습', '검증']"
            :series="[0, 2].map((i) => training!.history.map((row) => row[i]))"
          /><Boundary :grid="training.grid" />
        </div>
        <p>
          시드 42 한 번의 결과입니다. 시드가 달라지면 값도 달라질 수 있습니다. 검증 손실로 고른 설정의
          최종 성능은 따로 남겨 둔 테스트 데이터로 확인해야 합니다. 이 화면에는 테스트 데이터가 없습니다.
        </p></template
      >
    </template>
    <template #more="{ trace, groups }"><More /></template
  ></Lab>
</template>

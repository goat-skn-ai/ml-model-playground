<script setup lang="ts">
import { computed, ref } from 'vue'
import Training from './Training.vue'
import Chart from './Chart.vue'
import { options } from './options'
import { format } from './settings'
import py from './restore.py?raw'
import type { restore } from './restore'
defineProps<{ hash: string }>()
defineEmits(['history'])
const training = ref(),
  worker = () => new Worker(new URL('./restore.worker.ts', import.meta.url), { type: 'module' })
defineExpose({
  canCompare: (r: unknown) => training.value?.canCompare(r),
  choose: (r: unknown) => training.value.choose(r),
})
const epochs = [20, 50, 100, 300],
  extra = [5, 20, 50, 100],
  { c, reset, link } = options({ epochs: 300, extra: 100, keep: 1 }, { epochs, extra, keep: [0, 1] })
const source = computed(() =>
  py.replace('300, True, 100', [c.epochs, c.keep ? 'True' : 'False', c.extra].join(', ')),
)
const keepLabel = (keep: number) => (keep ? '최적화 함수 상태까지' : '가중치만')
const metrics = (r: ReturnType<typeof restore>) => [r.loss.at(-1)!, r.loss[0], r.loss[1]]
const num = (v: number) => String(+v.toFixed(10))
</script>
<template>
  <Training
    ref="training"
    :link
    :source
    :worker
    :metrics
    enabled
    :config="c"
    :fields="{ epochs: '저장 에폭', keep: keepLabel, extra: '추가 에폭 수' }"
    :labels="['복원 후 마지막 손실', '저장 시점 손실', '복원 후 첫 손실']"
    :title="'10 저장 ' + c.epochs + '에폭 · ' + keepLabel(c.keep) + ' · 추가 ' + c.extra + '에폭'"
    axis="추가 에폭 수"
    :flow="['학습한 모델', '상태 복사', '새 모델에 복원']"
    @reset="reset"
    @history="$emit('history')"
  >
    <template #intro
      ><p>
        모델이 학습한 가중치와 편향을 이름별로 묶은 사전이 state_dict입니다. 학습을 그대로 이어 가려면
        최적화 함수가 기억한 값도 함께 저장합니다. 이렇게 모은 기록을 체크포인트라고 합니다.
      </p>
      <p>
        실제 파일을 만들지 않고 메모리에서 상태를 복사해 복원합니다. 점 200개로 y = 2x₁ − x₂ + 0.5를
        학습합니다. 신경망은 2 → 8 → 1 구조이고 Adam 학습률은 0.03입니다.
      </p></template
    >
    <template #controls
      ><label
        >저장할 에폭<select v-model.number="c.epochs">
          <option v-for="v in epochs">{{ v }}</option>
        </select></label
      ><label
        >저장할 항목<select v-model.number="c.keep">
          <option value="0">가중치만</option>
          <option value="1">최적화 함수 상태까지</option>
        </select></label
      ><label
        >이어서 학습할 에폭 수<select v-model.number="c.extra">
          <option v-for="v in extra">{{ v }}</option>
        </select></label
      ></template
    >
    <template #default="{ r, cfg }"
      ><h3>{{ cfg.epochs }}에폭에서 저장한 모델의 예측</h3>
      <table>
        <thead>
          <tr>
            <th>입력</th>
            <th>[1, 2]</th>
            <th>[−1, 0.5]</th>
          </tr>
        </thead>
        <tbody>
          <tr>
            <th>정답</th>
            <td>0.5</td>
            <td>−2</td>
          </tr>
          <tr v-for="(p, i) in r.pred">
            <th>{{ ['저장 전', '불러온 모델', '새 모델'][i] }}</th>
            <td v-for="v in p">{{ format(v) }}</td>
          </tr>
        </tbody>
      </table>
      <p class="notice">
        저장 전과 불러온 모델의 예측이 같습니다.
        {{
          cfg.keep
            ? 'Adam의 상태까지 불러와 멈추지 않은 학습과 매번 손실이 같습니다.'
            : '가중치와 편향만 불러와 Adam이 처음부터 기울기를 기록합니다. 손실이 다른 경로로 변합니다.'
        }}
        {{ cfg.extra }}에폭 뒤 손실은 각각 계속 학습 {{ num(r.continuous.at(-1)!) }}, 복원 후 학습
        {{ num(r.loss.at(-1)!) }}입니다.
      </p>
      <Chart
        title="저장 시점부터의 손실"
        log
        axis="추가 에폭 수"
        :series="[r.continuous, r.loss]"
        :labels="['계속 학습', '복원 후 학습']"
      />
      <table>
        <thead>
          <tr>
            <th>추가 에폭</th>
            <th>계속 학습</th>
            <th>복원 후 학습</th>
          </tr>
        </thead>
        <tbody>
          <tr v-for="i in [0, 1, cfg.extra]">
            <th>{{ i }}</th>
            <td>{{ num(r.continuous[i]) }}</td>
            <td>{{ num(r.loss[i]) }}</td>
          </tr>
        </tbody>
      </table>
      <h3>저장한 항목</h3>
      <table>
        <tbody>
          <tr
            v-for="pair in [
              ['fc1.weight', '(8, 2)'],
              ['fc1.bias', '(8,)'],
              ['fc2.weight', '(1, 8)'],
              ['fc2.bias', '(1,)'],
            ]"
          >
            <th>{{ pair[0] }}</th>
            <td>{{ pair[1] }}</td>
          </tr>
          <template v-if="cfg.keep"
            ><tr>
              <th>Adam</th>
              <td>갱신 {{ cfg.epochs }}번, 기울기와 기울기 제곱의 이동 평균, 학습률 0.03</td>
            </tr>
            <tr>
              <th>에폭 · 손실</th>
              <td>{{ cfg.epochs }} · {{ num(r.loss[0]) }}</td>
            </tr></template
          >
        </tbody>
      </table></template
    >
    <template #more
      ><table>
        <tbody>
          <tr
            v-for="pair in [
              ['state_dict', '예측에 쓸 가중치와 편향, 등록된 통계 값'],
              ['체크포인트', '학습 재개에 필요한 모델과 최적화 함수의 상태'],
              ['전체 모델', '파이썬 객체 전체로 코드와 버전에 의존'],
              ['ONNX', '다른 프로그램에서 예측할 계산 구조와 가중치'],
              ['joblib', '주로 scikit-learn 모델과 전처리기'],
            ]"
          >
            <th>{{ pair[0] }}</th>
            <td>{{ pair[1] }}</td>
          </tr>
        </tbody>
      </table>
      <p>출처를 모르는 파일은 열지 마세요. 불러오는 과정에서 위험한 코드가 실행될 수 있습니다.</p>
      <h3>노트북의 파일 저장과 복원</h3>
      <pre>
path = "simple_net_state.pth"
torch.save(model.state_dict(), path)
loaded_model = SimpleNet()
state = torch.load(path, map_location="cpu", weights_only=True)
loaded_model.load_state_dict(state)
loaded_model.eval()</pre>
      <p>300에폭에서 저장한 모든 값이 일치했고 두 모델 모두 [0.4939, −2.0006]을 예측했습니다.</p>
      <h3>ONNX 변환 예시</h3>
      <pre>
torch.onnx.export(
    model, torch.randn(1, 2), "simple_net.onnx",
    input_names=["features"], output_names=["prediction"],
    dynamic_axes={"features": {0: "batch"}, "prediction": {0: "batch"}},
    opset_version=17, dynamo=False
)</pre>
      <p>이 노트북에서는 변환하지 않았습니다. 저장된 출력은 ‘ONNX 변환 생략’입니다.</p></template
    >
  </Training>
</template>

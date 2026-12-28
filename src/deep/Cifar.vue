<script setup lang="ts">
import data from './cifar.json'
import snippets from './cifar.py?raw'
import Chart from './Chart.vue'
import Copy from './Copy.vue'
const code = snippets.split('# ---')
const names = ['비행기', '자동차', '새', '고양이', '사슴', '개', '개구리', '말', '배', '트럭']
const english = [
  'airplane',
  'automobile',
  'bird',
  'cat',
  'deer',
  'dog',
  'frog',
  'horse',
  'ship',
  'truck',
]
const note = '설명하려고 새로 그린 그림입니다. CIFAR-10 사진이 아닙니다.'
</script>
<template>
  <div class="warning">
    <h2>너무 무거워서 여기서는 체험할 수 없습니다</h2>
    <p>
      이미지 60,000장(170.5MB)을 받고, 그중 42,500장을 10번 반복해 학습해야 합니다. 대신 수업 노트북에서
      실행한 결과를 단계별로 보여 줍니다.
    </p>
  </div>
  <section>
    <h2>1. 무엇이 찍혀 있을까요?</h2>
    <p>가로와 세로가 각각 32픽셀인 컬러 이미지를 다음 열 가지로 분류합니다.</p>
    <p>{{ names.map((v, i) => v + '(' + english[i] + ')').join(' · ') }}</p>
  </section>
  <section>
    <h2>2. 빨강, 초록, 파랑 세 채널</h2>
    <p>
      한 픽셀의 색을 빨강(R), 초록(G), 파랑(B)의 세 값으로 나타냅니다. 색마다 32×32 값이 한 장씩 있어
      입력 모양은 (3, 32, 32)입니다. 그래서 첫 합성곱의 입력 채널 수가 3입니다.
    </p>
    <figure>
      <img :src="'./images/deep/rgb.svg'" :alt="'돛단배 원본과 세 색 채널. ' + note" />
      <figcaption>{{ note }}</figcaption>
    </figure>
  </section>
  <section>
    <h2>3. 학습할 그림을 조금씩 바꾸기</h2>
    <p>
      데이터 증강은 학습 데이터에만 적용합니다. 가장자리에 4픽셀을 덧대고 32×32로 무작위로 자른
      다음(RandomCrop), 일정 확률로 좌우를 뒤집습니다(RandomHorizontalFlip).
    </p>
    <figure>
      <img :src="'./images/deep/crop.svg'" :alt="'원본을 자르고 좌우로 뒤집은 예. ' + note" />
      <figcaption>{{ note }}</figcaption>
    </figure>
    <details>
      <summary>① 데이터 준비 코드 · 세 조각을 순서대로 이어 쓰세요</summary>
      <Copy :source="code[0]" />
    </details>
  </section>
  <section>
    <h2>4. 합성곱 블록 세 개</h2>
    <p>
      작은 필터를 옮겨 가며 특징을 찾는 합성곱을 블록마다 두 번 합니다. 이어서 2×2 구역마다 가장 큰 값만
      남기는 풀링으로 가로와 세로를 반씩 줄입니다.
    </p>
    <figure>
      <img
        :src="'./images/deep/blocks.svg'"
        alt="채널, 높이, 너비 순으로 (3,32,32)에서 (32,16,16), (64,8,8), (128,4,4)로 변합니다."
      />
    </figure>
    <p>
      128 × 4 × 4개 값을 한 줄로 펴서 2,048개 → 300개 → 10개로 연결합니다. 학습할 파라미터는
      {{ data.params.toLocaleString('ko-KR') }}개입니다.
    </p>
    <details>
      <summary>② 모델 정의 코드</summary>
      <Copy :source="code[1]" />
    </details>
  </section>
  <section>
    <h2>5. 학습 반복</h2>
    <p>
      학습 42,500장, 검증 7,500장, 테스트 10,000장으로 나눕니다. 한 번에 64장씩 Adam으로 갱신하며
      학습률은 0.001에서 시작합니다. 검증 손실이 가장 낮을 때의 상태를 복사합니다.
    </p>
    <p>
      검증 손실이 개선되지 않으면 두 번까지 기다렸다가 다음에도 개선이 없을 때 학습률을 절반으로
      줄입니다(ReduceLROnPlateau). 다섯 번 연속 개선되지 않으면 학습을 일찍 끝냅니다.
    </p>
    <details>
      <summary>③ 학습과 평가 코드</summary>
      <Copy :source="code[2]" />
    </details>
  </section>
  <section>
    <h2>6. 수업 노트북에 저장된 실행 결과</h2>
    <div class="pair">
      <Chart
        v-for="(title, i) in ['손실', '정확도']"
        :key="title"
        :title="title"
        axis="에폭"
        :start="1"
        :mark="data.best - 1"
        :labels="['학습', '검증']"
        :series="[i, i + 2].map((j) => data.epochs.map((r) => r[j]))"
      />
    </div>
    <p>검증 곡선의 동그라미는 검증 손실이 가장 낮아 고른 {{ data.best }}번째 에폭을 나타냅니다.</p>
    <table>
      <thead>
        <tr>
          <th>에폭</th>
          <th>학습 손실</th>
          <th>학습 정확도</th>
          <th>검증 손실</th>
          <th>검증 정확도</th>
        </tr>
      </thead>
      <tbody>
        <tr v-for="(row, i) in data.epochs" :key="i">
          <th>{{ i + 1 }}</th>
          <td v-for="(v, j) in row" :key="j">{{ v.toFixed(4) }}</td>
        </tr>
      </tbody>
    </table>
    <p class="notice">
      테스트 손실 {{ data.test[0] }} · 테스트 정확도 {{ data.test[1] }} · 마지막 학습률 {{ data.lr }}
    </p>
    <h3>혼동 행렬</h3>
    <p>
      행은 실제 종류, 열은 예측한 종류입니다. 대각선의 수를 더하면 맞힌 7,482장이 됩니다. 작은 화면에서는
      표를 옆으로 밀어 보세요.
    </p>
    <div class="scroll" tabindex="0" role="region" aria-label="혼동 행렬">
      <table class="matrix-grid">
        <thead>
          <tr>
            <th>실제 ↓</th>
            <th v-for="name in names" :key="name">{{ name }}</th>
          </tr>
        </thead>
        <tbody>
          <tr v-for="(row, i) in data.matrix" :key="i">
            <th>{{ names[i] }}</th>
            <td v-for="(n, j) in row" :key="j" :class="{ 'data-highlight': i === j }">{{ n }}</td>
          </tr>
        </tbody>
      </table>
    </div>
  </section>
  <section>
    <h2>7. 읽는 법</h2>
    <p>
      1~9번째 에폭에는 검증 정확도가 학습 정확도보다 높고, 10번째에는 조금 낮습니다. 학습 점수는 증강한
      그림에 Dropout을 켜고 가중치를 갱신하는 동안 잰 평균입니다. 검증은 갱신을 마치고 둘 다 끈 뒤에
      재므로 점수가 더 높을 수 있습니다. 두 곡선의 간격만으로 과적합을 판단하지 않습니다.
    </p>
    <p>
      9, 10번째에 검증 손실이 다시 올라 가장 낮았던 8번째 상태로 테스트했습니다. 마지막 학습률은 0.001
      그대로이고 10에폭을 모두 마쳤습니다. 이번에는 학습률 조절과 조기 종료가 모두 작동하지 않았습니다.
    </p>
    <p>
      고양이 1,000장 중 520장을 맞히고 183장은 개로 예측했습니다. 개는 1,000장 중 650장을 맞히고 129장은
      고양이로 예측했습니다. 원인은 노트북에서 확인하지 않았습니다.
    </p>
  </section>
  <section>
    <h2>8. 직접 실행하려면</h2>
    <p>
      torch, torchvision과 데이터 170.5MB가 필요합니다. 그래픽 처리 장치(GPU)나 Apple Silicon의 MPS
      사용을 권합니다. CPU로 실행한다면 EPOCHS를 1~2로 줄여 흐름만 확인하세요.
    </p>
  </section>
</template>

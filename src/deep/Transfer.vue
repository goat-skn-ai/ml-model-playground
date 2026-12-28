<script setup lang="ts">
import data from './transfer.json'
import source from './transfer.py?raw'
import Chart from './Chart.vue'
import Copy from './Copy.vue'
const code = source.split('# ---')
const note = '설명하려고 새로 그린 그림입니다. SVHN 사진이 아닙니다.'
const stages = ['원본 32 × 32', '확대 256 × 256', '가운데 224 × 224']
const metrics = {
  val: '검증 손실',
  loss: '테스트 손실',
  acc: '테스트 정확도',
  base: '숫자 ‘1’로만 답한 정확도',
}
</script>
<template>
  <div class="warning">
    <h2>너무 무거워서 여기서는 체험할 수 없습니다</h2>
    <p>
      가중치 46.8MB와 숫자 사진 246.3MB를 받아야 합니다. 대신 수업 노트북에서 실행한 결과를 단계별로 보여
      줍니다.
    </p>
  </div>
  <section>
    <h2>1. 사진을 구분하던 모델로 숫자 읽기</h2>
    <p>
      전이학습은 다른 문제에서 배운 특징을 새 문제에 활용하는 방법입니다. 사진 1,000종을 구분하도록
      학습한 ResNet18에서 선과 모양 같은 특징을 뽑는 앞부분을 가져옵니다. 거리 사진에서 잘라 낸 숫자
      그림(SVHN)을 보고 가운데 숫자가 0부터 9까지 열 종류 중 무엇인지 고르게 합니다.
    </p>
  </section>
  <section>
    <h2>2. 처음 배울 때와 같은 전처리</h2>
    <p>
      짧은 변을 256픽셀로 키우고 가운데 224 × 224만 남깁니다. 확대 그림의 점선 바깥쪽을 잘라 내면 주황색
      테두리가 사라집니다.
    </p>
    <div class="pictures">
      <figure v-for="(file, i) in ['digit', 'resize', 'center']">
        <figcaption>{{ stages[i] }}</figcaption>
        <img :src="'./images/deep/' + file + '.svg'" :alt="stages[i] + '. ' + note" /><small>{{
          note
        }}</small>
      </figure>
    </div>
    <p>
      픽셀 값을 0~1 범위로 바꾸고, 빨강·초록·파랑 채널마다 평균을 뺀 다음 표준편차로 나눕니다. 평균은
      순서대로 0.485, 0.456, 0.406이고 표준편차는 0.229, 0.224, 0.225입니다.
    </p>
    <details>
      <summary>① 전처리와 데이터 준비 코드 · 세 조각을 순서대로 이어 쓰세요</summary>
      <Copy :source="code[0]" />
    </details>
  </section>
  <section>
    <h2>3. 출력층을 바꾸기 전의 강아지 사진 분류</h2>
    <p>
      사진은 이용 조건을 확인하지 못해 넣지 않았습니다. 한 장에서 확률이 높은 후보 다섯 개를 골랐습니다.
    </p>
    <table>
      <caption>
        수업 노트북에 저장된 실행 결과
      </caption>
      <thead>
        <tr>
          <th>후보</th>
          <th>소프트맥스 확률</th>
        </tr>
      </thead>
      <tbody>
        <tr v-for="(p, name) in data.dogs">
          <th>{{ name }}</th>
          <td>{{ p.toFixed(4) }}</td>
        </tr>
      </tbody>
    </table>
    <p>
      여기서 confidence는 한 장에서 고른 종류의 확률입니다. 여러 장 중 몇 장을 맞혔는지 나타내는 정확도와
      구분하세요. 확률이 높아도 틀릴 수 있습니다.
    </p>
  </section>
  <section>
    <h2>4. 특징을 뽑는 앞부분 고정하기</h2>
    <p>
      앞부분의 가중치와 편향을 고정하고 출력층(fc)을 새로 만듭니다. 이렇게 새 층만 학습하는 방법을 특징
      추출이라고 합니다.
    </p>
    <figure>
      <div class="layers">
        <b>고정 · ResNet18 앞부분</b><span>↓ 특징 512개</span><b>교체 · 출력 1,000개 → 10개</b
        ><span>↓ 새 출력층만 학습</span><b>가중치 512 × 10 + 편향 10 = 5,130개</b>
      </div>
      <figcaption>{{ note }}</figcaption>
    </figure>
    <details>
      <summary>② 앞부분 고정과 출력층 교체 코드</summary>
      <Copy :source="code[1]" />
    </details>
  </section>
  <section>
    <h2>5. 새 출력층 학습하기</h2>
    <p>
      한 번에 64장씩 넣고 Adam으로 학습률 0.001을 적용합니다. 가중치를 고정해도 학습 모드에서는
      BatchNorm이 배치마다 평균과 분산의 이동 통계를 바꿉니다. 이 통계도 그대로 두려고 모델 전체를 평가
      모드로 바꾼 뒤 새 출력층만 학습 모드로 둡니다.
    </p>
    <details>
      <summary>③ 학습과 평가 코드</summary>
      <Copy :source="code[2]" />
    </details>
  </section>
  <section>
    <h2>6. 실제로 실행한 결과</h2>
    <p>수업 노트북에 저장된 실행 결과</p>
    <p>
      일부 데이터로 학습한 세 에폭입니다. 학습 점수는 갱신하면서 잰 평균이고 검증 점수는 각 에폭이 끝난
      뒤 잰 값입니다.
    </p>
    <div class="pair">
      <Chart
        v-for="i in [0, 1]"
        :title="i ? '정확도' : '손실'"
        :labels="['학습', '검증']"
        axis="에폭"
        :start="1"
        :mark="data.runs[0].best - 1"
        :series="[data.epochs.map((r) => r[i]), data.epochs.map((r) => r[i + 2])]"
      />
    </div>
    <p>
      검증 곡선의 동그라미는 검증 손실이 가장 낮아 고른 {{ data.runs[0].best }}번째 에폭을 나타냅니다.
    </p>
    <div class="scroll-table">
      <table class="metrics">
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
          <tr v-for="(row, i) in data.epochs">
            <th>{{ i + 1 }}</th>
            <td v-for="x in row">{{ x.toFixed(4) }}</td>
          </tr>
        </tbody>
      </table>
    </div>
    <h3>검증 손실로 에폭을 고른 두 실행</h3>
    <table class="compare">
      <caption>
        수업 노트북에 저장된 실행 결과
      </caption>
      <thead>
        <tr>
          <th>항목</th>
          <th>일부, 3에폭</th>
          <th>전체, 10에폭</th>
        </tr>
      </thead>
      <tbody>
        <tr v-for="(name, i) in ['학습', '검증', '테스트']">
          <th>{{ name }} 이미지</th>
          <td v-for="run in data.runs">{{ run.sizes[i].toLocaleString('ko-KR') }}장</td>
        </tr>
        <tr>
          <th>고른 에폭</th>
          <td v-for="run in data.runs">{{ run.best }}</td>
        </tr>
        <tr v-for="(name, key) in metrics">
          <th>{{ name }}</th>
          <td v-for="run in data.runs">{{ run[key].toFixed(4) }}</td>
        </tr>
        <tr>
          <th>학습 시간</th>
          <td v-for="run in data.runs">{{ run.time }}</td>
        </tr>
      </tbody>
    </table>
    <p>학습 시간은 Apple M4 Pro의 그래픽 연산 장치(MPS)에서 잰 값입니다.</p>
  </section>
  <section>
    <h2>7. 읽는 법</h2>
    <p>
      테스트에서 가장 많이 나온 숫자 ‘1’로만 답하면 정확도가 각각 0.2060과 0.1959입니다. 새 출력층을
      학습한 모델은 각각 0.4320과 0.6669로 두 경우 모두 이 기준보다 높았습니다.
    </p>
    <p>
      두 실행은 데이터 수와 에폭 수, 테스트 이미지가 모두 달라 데이터를 늘린 효과만 따로 떼어 말할 수
      없습니다. 두 번 모두 마지막 에폭에서 검증 손실이 가장 낮아 더 학습하면 결과가 달라질 수 있습니다.
    </p>
    <p>
      앞부분도 일부 또는 전부 함께 학습하는 방법을 미세조정이라고 합니다. 이 노트북에서는 미세조정과 특징
      추출 중 어느 쪽이 나은지 비교하지 않았습니다.
    </p>
  </section>
  <section>
    <h2>8. 직접 실행할 때 필요한 것</h2>
    <p>
      torch, torchvision과 SVHN 파일을 읽을 SciPy가 필요합니다. SVHN은 비상업 용도로만 쓸 수 있습니다.
      아래 파일을 준비한 뒤 위 코드 세 조각을 순서대로 실행하세요.
    </p>
    <ul>
      <li>가중치 · <code>data/checkpoints/resnet18-f37072fd.pth</code> 46.8MB</li>
      <li>학습 사진 · <code>data/train_32x32.mat</code> 182.0MB</li>
      <li>테스트 사진 · <code>data/test_32x32.mat</code> 64.3MB</li>
    </ul>
    <p>
      GPU나 Apple Silicon의 MPS를 권합니다. 같은 컴퓨터의 CPU로 기본 설정을 학습하는 데 약 1분 45초가
      걸렸습니다.
    </p>
  </section>
</template>
<style scoped>
.pictures {
  display: flex;
  flex-wrap: wrap;
  gap: 1rem;
}
.pictures figure {
  flex: 1 1 13rem;
  max-width: 17rem;
}
.pictures img {
  max-width: 100%;
  margin: 0 auto 0.6rem;
}
.layers {
  display: grid;
  text-align: center;
  gap: 0.6rem;
  margin-bottom: 1rem;
}
.layers b {
  border: 2px dashed var(--edge);
  padding: 0.7rem;
  border-radius: var(--radius);
}
.layers b:last-child {
  border: 2px solid var(--green);
  background: var(--area);
}
.compare th {
  word-break: keep-all;
}
</style>

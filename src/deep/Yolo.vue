<script setup lang="ts">
import BoxLab from './BoxLab.vue'
import Copy from './Copy.vue'
import data from './yolo.json'
import source from './yolo.py?raw'
const code = source.split('# ---')
const stages = [
  '특징 뽑기',
  '크기가 다른 특징 지도',
  '후보 만들기',
  'confidence로 거르기',
  'NMS로 정리하기',
]
const note = '설명하려고 새로 그린 그림입니다. 버스 사진이 아닙니다.'
const resultNote = '저장된 좌표로 그린 상자입니다. 버스 사진이 아닙니다.'
function jump(id: string) {
  const section = document.getElementById(id)
  section?.focus({ preventScroll: true })
  section?.scrollIntoView({ block: 'start' })
}
</script>
<template>
  <div class="warning">
    <h2>너무 무거워서 여기서는 체험할 수 없습니다</h2>
    <p>
      사진에서 물체를 찾는 모델은 수업 노트북에 저장된 결과로 보여 줍니다.
      <a href="#overlap" @click.prevent="jump('overlap')">두 상자가 겹친 정도(IoU)</a>와
      <a href="#nms" @click.prevent="jump('nms')">겹친 상자를 정리하는 계산(NMS)</a>은 아래에서 직접
      움직여 볼 수 있습니다.
    </p>
  </div>
  <section>
    <h2>1. 무엇이 어디에 있을까요?</h2>
    <p>
      앞 단원에서는 한 장에 숫자 하나를 골랐습니다. 물체 탐지는 한 장에 있는 여러 물체의 종류와 위치를
      함께 찾습니다. YOLO는 그림 전체를 한 번에 보고 물체마다 세 가지를 알려 줍니다.
    </p>
    <ul>
      <li>클래스 · 사람이나 버스처럼 물체의 종류입니다.</li>
      <li>바운딩 박스 · 물체의 위치와 크기를 나타내는 사각형입니다.</li>
      <li>confidence · 모델이 후보 하나를 얼마나 확신하는지 나타낸 0~1 점수입니다.</li>
    </ul>
  </section>
  <section>
    <h2>2. 여러 후보에서 상자를 고르는 과정</h2>
    <figure class="process">
      <div v-for="(stage, i) in stages">
        <svg viewBox="0 0 140 92" aria-hidden="true">
          <g stroke="var(--c0)" stroke-width="2" fill="none">
            <g v-if="i === 1">
              <g v-for="(n, j) in [7, 4, 2]" :transform="'translate(' + (6 + j * 45) + ',24)'">
                <path
                  v-for="k in n + 1"
                  :d="'M0 ' + ((k - 1) * 40) / n + 'h40M' + ((k - 1) * 40) / n + ' 0v40'"
                  stroke-width="1.25"
                />
              </g>
            </g>
            <g v-else>
              <rect x="15" y="24" width="107" height="44" rx="8" />
              <rect v-for="x in [23, 44, 65, 86]" :x y="31" width="16" height="16" />
              <circle v-for="x in [36, 100]" :cx="x" cy="69" r="8" fill="var(--area)" />
              <path d="M15 54H122" />
              <g stroke="var(--c1)" stroke-dasharray="5 2">
                <rect v-if="i >= 2" x="8" y="17" width="122" height="66" />
                <rect v-if="i === 2 || i === 3" x="14" y="12" width="111" height="74" />
                <rect v-if="i === 2" x="80" y="6" width="55" height="43" />
              </g>
            </g>
          </g></svg
        ><b>{{ i + 1 }}. {{ stage }}</b>
      </div>
      <figcaption>{{ note }}</figcaption>
    </figure>
    <p>
      합성곱으로 선과 모서리 같은 특징을 뽑고, 작은 물체와 큰 물체를 모두 찾으려고 여러 크기의 특징
      지도를 함께 씁니다. 가까운 위치에서 같은 물체의 후보가 여럿 나올 수 있습니다.
    </p>
    <p>
      예를 들어 점수가 0.95, 0.82, 0.20이라면 0.25를 넘는 앞의 두 후보만 남깁니다. 그다음 같은 종류의
      후보끼리 겹친 정도를 봅니다. 이 점수는 설명을 위해 정한 값입니다.
    </p>
  </section>
  <BoxLab />
  <section>
    <h2>5. 버스 사진에서 실제로 찾은 상자</h2>
    <p>수업 노트북에 저장된 실행 결과</p>
    <p>
      사진은 이용 조건을 확인하지 못해 넣지 않았습니다. 원본의 가로 810, 세로 1,080 비율에 맞춰 상자
      위치만 표시했습니다. 좌표는 왼쪽 위 x, y와 오른쪽 아래 x, y 순서입니다.
    </p>
    <div class="results">
      <figure>
        <svg
          viewBox="-9 -12 828 1104"
          role="img"
          :aria-label="'버스 한 대와 사람 네 명의 상자 위치. ' + resultNote"
        >
          <rect width="810" height="1080" fill="none" stroke="var(--edge)" stroke-width="3" />
          <g v-for="({ box }, i) in data.detections">
            <rect
              :x="box[0]"
              :y="box[1]"
              :width="box[2] - box[0]"
              :height="box[3] - box[1]"
              fill="none"
              :stroke="i ? 'var(--c1)' : 'var(--c0)'"
              stroke-width="6"
            />
            <text
              :x="(box[0] + box[2]) / 2"
              :y="box[1] + 55"
              text-anchor="middle"
              font-size="48"
              fill="var(--ink)"
            >
              {{ i }}
            </text>
          </g>
        </svg>
        <figcaption>{{ resultNote }}</figcaption>
      </figure>
      <div>
        <table>
          <thead>
            <tr>
              <th>종류</th>
              <th>점수</th>
              <th>좌표</th>
            </tr>
          </thead>
          <tbody>
            <tr v-for="(d, i) in data.detections">
              <th>{{ i }} {{ i ? '사람' : '버스' }} ({{ d.name }})</th>
              <td>{{ d.score.toFixed(3) }}</td>
              <td>[{{ d.box.map((x) => x.toFixed(1)).join(', ') }}]</td>
            </tr>
          </tbody>
        </table>
        <p>
          confidence 기준이 0.25일 때는 버스 한 대와 사람 네 명이 남았습니다. 0.90으로 올리면 0.940인
          버스만 남아 사람 네 명을 놓칩니다. 높은 기준이 항상 좋은 것은 아닙니다.
        </p>
      </div>
    </div>
  </section>
  <section>
    <h2>6. 헬멧을 찾도록 추가 학습하기</h2>
    <p>
      이미 배운 모델에 헬멧 사진과 정답 상자를 보여 주고 앞쪽 층도 함께 학습합니다. 사진마다 같은 이름의
      텍스트 파일에 헬멧 하나당 한 줄씩 적습니다.
    </p>
    <p><code>0 0.52 0.45 0.28 0.34</code></p>
    <p>
      차례대로 클래스 번호(0은 헬멧), 중심 x, 중심 y, 너비, 높이입니다. 중심 x와 너비는 사진 너비로, 중심
      y와 높이는 사진 높이로 나눕니다.
    </p>
    <details>
      <summary>헬멧 학습과 검증 코드 보기</summary>
      <Copy :source="code[0]" />
    </details>
    <h3>수업 노트북에 저장된 실행 결과</h3>
    <p>
      학습 {{ data.counts[0] }}장(상자 {{ data.counts[1] }}개), 검증 {{ data.counts[2] }}장(상자
      {{ data.counts[3] }}개)을 썼습니다. 이미지 크기 기준 640, 배치 4로 20에폭을 학습하는 데 Apple M4
      Pro CPU에서 약 2분 40초 걸렸습니다.
    </p>
    <table>
      <thead>
        <tr>
          <th>검증 지표</th>
          <th>결과</th>
        </tr>
      </thead>
      <tbody>
        <tr v-for="(value, key) in data.metrics">
          <th>{{ key }}</th>
          <td>{{ value.toFixed(3) }}</td>
        </tr>
      </tbody>
    </table>
    <p>
      종류가 같고 IoU가 평가 기준 이상이면 정답과 예측을 하나씩 짝짓습니다. 예를 들어 맞힌 수(TP) 8개,
      잘못 찾은 수(FP) 2개, 놓친 수(FN) 4개라면 다음과 같습니다.
    </p>
    <ul>
      <li>정밀도(Precision) · 찾았다고 한 것 중 맞힌 비율은 8 ÷ (8 + 2) = 0.800입니다.</li>
      <li>재현율(Recall) · 실제 물체 중 찾아낸 비율은 8 ÷ (8 + 4) ≈ 0.667입니다.</li>
    </ul>
    <p>
      confidence 기준을 바꿔 그린 정밀도와 재현율 곡선 아래의 넓이를 AP라고 합니다. mAP50은 평가용 IoU
      기준이 0.50일 때 종류별 AP의 평균입니다. mAP50-95는 기준을 0.50부터 0.95까지 0.05씩 올려 가며 구한
      평균 열 개를 다시 평균냅니다. 상자의 위치를 더 엄격하게 봅니다.
    </p>
  </section>
  <section>
    <h2>7. 읽는 법</h2>
    <p>
      찾았다고 한 것 중 약 79%가 맞았지만 실제 헬멧의 약 38%만 찾았습니다. 정밀도와 재현율은 두 지표의
      균형을 고려해 고른 기준으로 쟀습니다. 사진 한 장에서 탐지할 때 쓴 0.25와 다릅니다.
    </p>
    <p>
      가장 좋은 에폭을 고를 때 쓴 검증 사진으로 다시 쟀으므로 처음 보는 사진에서는 성능이 더 낮을 수
      있습니다. 학습 사진 수를 바꿔 비교하지 않았으므로 40장이 부족해서 놓쳤다고 단정할 수 없습니다.
    </p>
  </section>
  <section>
    <h2>8. 직접 실행할 때 필요한 것</h2>
    <p>
      ultralytics 8.4.135(이용 조건 AGPL-3.0), 가중치 <code>models/yolo11n.pt</code>(약 5.6MB), 탐지할
      사진 <code>data/yolo_bus.jpg</code>가 필요합니다. 추가 학습에는
      <code>data/my_detection</code> 아래에 사진과 라벨, 폴더 위치와 클래스 이름을 적은
      <code>data.yaml</code>을 준비하세요.
    </p>
    <details>
      <summary>YOLO11로 사진 한 장 탐지하는 코드 보기</summary>
      <Copy :source="code[1]" />
    </details>
  </section>
</template>
<style scoped>
.process {
  display: flex;
  flex-wrap: wrap;
  gap: 0.8rem;
  max-width: 100%;
}
.process div {
  flex: 1 1 9rem;
  padding: 0.7rem;
  background: var(--area);
  border-radius: var(--radius);
  text-align: center;
}
.process figcaption {
  width: 100%;
}
.process svg {
  max-width: 160px;
  display: block;
  margin: auto;
  width: 100%;
}
.results {
  display: flex;
  align-items: center;
  flex-wrap: wrap;
  gap: 2rem;
}
.results figure {
  flex: 1 1 15rem;
  max-width: 320px;
}
.results > div {
  flex: 2 1 30rem;
  min-width: 0;
}
.results td:last-child {
  white-space: normal;
}
</style>

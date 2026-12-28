<script setup lang="ts">
import { computed } from 'vue'
const props = defineProps<{ view: string; kind: string }>()
const intro = computed(() =>
  props.view in lessons
    ? lessons[props.view as keyof typeof lessons]
    : props.kind === '분류'
      ? lessons.classification
      : lessons.regression,
)
import { lessons, lesson, type Term } from '../domain/copy'
import { model, numericKeys } from '../domain/model'
import Glossary from './Glossary.vue'
import Figure from './Figure.vue'
const terms = computed<Term[]>(
  () =>
    (
      ({
        neighbors: ['이웃', '표준화'],
        linear: ['계수', '절편'],
        poly: ['특성', '계수', '표준화', '과대적합'],
        regtree: ['잎', '깊이', '과대적합'],
        logistic: ['계수', '표준화', '기준값'],
        svr: ['표준화', '서포트 벡터', '허용 오차 범위(epsilon tube)'],
        svc: ['표준화', '마진', '서포트 벡터'],
        voting: ['앙상블', 'Hard Voting', 'Soft Voting', '표준화'],
        bagging: ['앙상블', 'Bootstrap', 'OOB', '깊이'],
        forest: ['깊이', '특성 중요도', 'OOB'],
        boost: ['깊이', '학습률', '과대적합'],
      }) as Record<string, Term[]>
    )[props.view] ?? [],
)
</script>
<template>
  <section id="learn" class="lesson">
    <template v-if="view !== 'tree'">
      <h2>
        <span class="num">01</span>어떻게
        {{ kind === '분류' ? '종류를 맞힐까요?' : '숫자를 예측할까요?' }}
      </h2>
      <p class="lead">{{ intro.definition }}</p>
      <div class="intro">
        <Figure :title="intro.title"
          ><img
            class="concept"
            :src="
              './images/' + intro.image + (view === 'voting' || view === 'bagging' ? '.png' : '.svg')
            "
            :alt="'alt' in intro ? String(intro.alt) : intro.example"
        /></Figure>
        <div>
          <ol class="steps">
            <li v-for="s in intro.steps" :key="s">{{ s }}</li>
          </ol>
          <p class="example">{{ intro.example }}</p>
        </div>
      </div>
      <p>{{ intro.fit }}</p>
      <template v-if="view === 'svr'">
        <p>SVC는 종류를 나누는 경계를 찾고, SVR은 숫자를 예측하는 선을 찾습니다.</p>
        <details>
          <summary>epsilon, C, gamma를 바꾸면 어떻게 될까요?</summary>
          <p>
            사인 곡선 주변의 80점을 표준화하지 않고 rbf로 학습했습니다. 기준은 C 10, gamma 0.7, epsilon
            0.1이고 서포트 벡터는 39개입니다. 나머지 그림은 기준에서 한 가지씩만 바꿨습니다.
          </p>
          <Figure title="같은 80점에 맞춘 네 예측선"
            ><img
              class="concept"
              src="/images/svr-settings.svg"
              alt="epsilon을 늘리면 허용 범위가 넓어지고 C를 줄이면 선이 완만해지며 gamma를 키우면 가까운 점에 민감해집니다."
          /></Figure>
        </details>
      </template>
      <details v-if="view === 'svc'">
        <summary>C와 gamma를 바꾸면 어떻게 될까요?</summary>
        <Figure title="같은 반달 점에 맞춘 세 경계"
          ><img
            class="concept"
            src="/images/margins.svg"
            alt="C와 gamma를 하나씩 바꿔 반달의 결정 경계 비교"
        /></Figure>
      </details>
      <p v-if="view === 'neighbors'">
        단위가 다른 열을 함께 쓰면 숫자 범위가 큰 열이 거리를 좌우할 수 있습니다. 표준화로 각 열의 기준을
        맞출 수 있습니다.
      </p>
      <div class="terms">
        <Glossary v-for="t in terms" :key="t" :term="t" />
      </div>
      <details>
        <summary>어떻게 계산할까요?</summary>
        <p>{{ intro.formula }}</p>
      </details> </template
    ><template v-else>
      <h2><span class="num">01</span>어떻게 종류를 맞힐까요?</h2>
      <p class="lead">{{ lesson.definition }}</p>
      <div class="intro">
        <Figure title="한 가지 질문으로 펭귄 구분하기"
          ><img
            src="/images/tree.svg"
            alt="날개 길이가 206mm를 넘으면 젠투, 이하면 아델리로 예측하는 트리"
            class="species"
        /></Figure>
        <div>
          <ol class="steps">
            <li v-for="step in lesson.steps" :key="step">{{ step }}</li>
          </ol>
          <p class="example">{{ lesson.example }}</p>
        </div>
      </div>
      <p>{{ lesson.fit }}</p>
      <div class="terms">
        용어 풀이
        <Glossary
          v-for="t in ['노드', '잎', '깊이', '불순도', '과소적합', '과대적합'] as const"
          :key="t"
          :term="t"
        />
      </div>
      <details>
        <summary>트리가 너무 얕거나 깊으면 어떻게 될까요?</summary>
        <p>{{ lesson.picture }}</p>
        <Figure title="과소적합과 과대적합 · 반달 모양 점"
          ><div class="mobile-fit">
            <div v-for="i in [0, 1, 2]" :key="i">
              <img
                alt="세 가지 깊이에 따른 학습과 검증 정확도"
                src="/images/fit.svg"
                :style="{ transform: 'translateX(' + (-i * 100) / 3 + '%)' }"
              />
            </div>
            <p>원은 0번, 삼각형은 1번 무리입니다. 배경은 트리의 예측입니다.</p>
          </div>
          <img
            class="wide"
            src="/images/fit.svg"
            alt="깊이 1, 7, 제한 없음 순으로 학습 정확도는 0.8217, 0.9742, 1.0000이고 검증 정확도는 0.8325, 0.9500, 0.9275입니다. 깊은 트리는 점 하나까지 따로 구분합니다."
        /></Figure>
      </details>
      <details>
        <summary>어떤 설정으로 질문을 바꿀 수 있을까요?</summary>
        <dl>
          <template v-for="key in numericKeys" :key="key">
            <dt>{{ model.numeric[key].name }} · {{ key }}</dt>
            <dd>{{ model.numeric[key].hint }}</dd>
          </template>
          <dt>{{ model.criterion.name }} · criterion</dt>
          <dd>{{ lesson.criteria }}</dd>
        </dl>
      </details>
      <details>
        <summary>지니 불순도와 엔트로피는 어떻게 계산할까요?</summary>
        <p>{{ lesson.criteria }}</p>
        <p>{{ lesson.formula }}</p>
      </details>
    </template>
  </section>
</template>

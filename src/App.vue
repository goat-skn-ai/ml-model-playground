<script setup lang="ts">
import { exampleNamed } from './boosting/registry'
import { screen } from './deep/screen'
import { computed, ref, watch, watchEffect, nextTick } from 'vue'
import Catalog from './components/Catalog.vue'
import Lesson from './components/Lesson.vue'
import DataPreview from './components/DataPreview.vue'
import Method from './components/Method.vue'
import SearchExample from './components/SearchExample.vue'
import Search from './components/Search.vue'
import SearchResults from './components/SearchResults.vue'
import { plan } from './domain/search'
import { searchCode } from './domain/searchCode'
import Settings from './components/Settings.vue'
import Results from './components/Results.vue'
import Compare from './components/Compare.vue'
import Glossary from './components/Glossary.vue'
import { jump, read, save, useExperiment } from './useExperiment'
import { reading } from './domain/copy'
import { changedNames } from './domain/compare'
import { code } from './domain/code'
import { groups, link } from './domain/catalog'
import { data, files } from './domain/data'
import { describe, fmt, models, defaults, hashFor, type Run } from './domain/model'
import { suggest, where } from './domain/interpret'
const Deep = screen('Deep', () => import('./deep/Deep.vue'))
const {
  example,
  deep,
  tuning,
  search,
  searching,
  cancelled,
  done,
  remaining,
  finding,
  startSearch,
  applySearch,
  local,
  seen,
  storageWarning,
  home,
  c,
  current,
  previous,
  stale,
  status,
  phase,
  busy,
  prepare,
  stop,
  execute,
} = useExperiment()
const model = computed(() => models[c.value.model])
const dark = ref(read('dark', false)),
  scale = ref(read('scale', 0))
watchEffect(() => {
  document.documentElement.dataset.theme = dark.value ? 'dark' : 'light'
  document.documentElement.style.fontSize = [100, 112.5, 125][scale.value] + '%'
  save('dark', dark.value)
  save('scale', scale.value)
  document.title = deep.value ? '딥러닝 체험' : (example.value ? example.value.name + ' · ' : home.value ? '' : model.value.name + ' · ') + '머신러닝 모델 체험'
})
const probe = ref(0)
watch(
  () => current.value?.config.dataset,
  () => {
    probe.value = 0
  },
)
const popup = ref<HTMLDialogElement>(),
  panel = ref<'code' | 'history'>('code')
const copied = ref(''),
  manualCopy = ref('')
const stats = computed(() => plan(search.value))
const combo = computed(() =>
  Math.min(stats.value.count, Math.floor(done.value / search.value.folds) + 1),
)
const source = ref('')
function open(p: typeof panel.value) {
  if (p === 'code') {
    if (tuning.value && stats.value.error) return
    source.value = tuning.value
      ? searchCode(search.value)
      : code(c.value, !stale.value && current.value?.final ? 'both' : 'run')
  }
  panel.value = p
  copied.value = ''
  popup.value?.showModal()
}
function choose(run: Run) {
  previous.value = run
  popup.value?.close()
  nextTick(() => jump('compare'))
}
const advice = computed(() => current.value && suggest(current.value.config, current.value.result))
async function copy(link: boolean) {
  const text = link ? location.href.split('#')[0] + hashFor(c.value) : source.value
  try {
    await navigator.clipboard.writeText(text)
    copied.value = (link ? '링크' : '코드') + '를 복사했습니다.'
    setTimeout(() => (copied.value = ''), 2400)
  } catch {
    manualCopy.value = text
    copied.value = '아래 내용을 선택해 복사해 주세요.'
  }
}
function apply() {
  if (!stale.value && advice.value) {
    Object.assign(c.value, advice.value.patch)
    const key = Object.keys(advice.value.patch)[0]
    if (key === 'method') {
      jump('method')
      document.querySelector<HTMLSelectElement>('#method select')?.focus({ preventScroll: true })
      return
    }
    jump('settings')
    nextTick(() => {
      const field = document.querySelector<HTMLElement>(
        key === 'threshold' ? '[aria-label="기준값"]' : '#' + key,
      )
      field?.focus({ preventScroll: true })
      field?.scrollIntoView({ block: 'center' })
    })
  }
}
</script>
<template>
  <div class="mast">
    <div class="wrap mast-inner">
      <a :href="deep ? '#/deep-learning' : '#/'" class="brand"><span class="mark" aria-hidden="true"></span>{{ deep ? '딥러닝 체험' : '머신러닝 모델 체험' }}</a>
      <nav class="sections" aria-label="체험 선택">
        <a href="#/" :aria-current="!deep ? 'page' : undefined">머신러닝</a> |
        <a href="#/deep-learning" :aria-current="deep ? 'page' : undefined">딥러닝</a>
      </nav>
      <div class="tools">
        <select aria-label="글자 크기" v-model.number="scale">
          <option :value="0">기본 글자</option>
          <option :value="1">큰 글자</option>
          <option :value="2">가장 크게</option>
        </select>
        <button @click="dark = !dark">{{ dark ? '밝은 화면' : '어두운 화면' }}</button>
        <span id="deep-tools" v-if="deep"></span>
        <template v-else>
          <Glossary />
          <button @click="open('history')">실행 기록</button>
        </template>
      </div>
    </div>
  </div>
  <div class="wrap">
    <Deep v-if="deep" :hash="deep.hash" :key="deep.key" />
    <template v-else>
    <div v-if="!example" class="engine" role="status" :class="{ error: phase === 'error' }">
      <span :class="phase">{{ status }}</span>
      <button class="link" v-if="phase === 'error' || phase === 'stopped'" @click="prepare">
        다시 시도
      </button>
      <button class="link" v-if="busy || phase === 'loading'" @click="stop">
        {{ busy ? '실행 멈춤' : '준비 멈춤' }}
      </button>
    </div>
    <Catalog v-if="home && !example" />
    <div v-else class="spread">
      <aside>
        <a href="#/">← 모델 목록</a>
        <details v-for="group in groups" :key="group.name" :open="group.name === (example ? '부스팅' : model.group)">
          <summary>{{ group.name }}</summary>
          <div v-for="[name] in group.items" :key="name" :class="{ active: name === (example?.name ?? model.name) }">
            <a v-if="name !== (example?.name ?? model.name)" :href="link(name)">{{ name }} <small v-if="exampleNamed(name)">예시</small></a><template v-else>{{
              name
            }}</template>
            <small v-if="example?.name === name"> 예시</small>
          </div>
        </details>
        <button class="link" @click="open('history')">실행 기록 ({{ local.length }})</button>
      </aside>
      <main v-if="example" class="reading">
        <div class="book-heading sticky">
          <h1 tabindex="-1">{{ example.name }}</h1>
          <nav><a class="compact" href="#/">목록</a>
            <button v-for="(text,id) in {changes:'달라진 점', walk:'작은 예', params:'하이퍼파라미터', python:'코드', saved:'실행 결과'}" :key="id" @click="jump(id)">{{ text }}</button>
          </nav>
        </div>
        <component :is="example.page" />
      </main>
      <main v-else>
        <div class="book-heading sticky">
          <h1 tabindex="-1">{{ model.name }}</h1>
          <nav>
            <a class="compact" href="#/">목록</a
            ><button
              v-for="(label, id) in {
                learn: '알아보기',
                data: '데이터',
                method: '평가 방법',
                settings: '실행',
                results: '결과',
              }"
              :key="id"
              @click="jump(id)"
            >
              {{ label }}
            </button>
          </nav>
        </div>
        <Lesson :view="model.view" :kind="data[c.dataset].labels.length ? '분류' : '회귀'" />
        <DataPreview
          :datasets="model.datasets"
          :view="model.view"
          :model-value="c.dataset"
          @update:model-value="
            (d) => {
              if (d !== c.dataset) c = defaults(d, c.model)
            }
          "
        />
        <Method :inert="searching" v-model="c" />
        <p v-if="seen.includes(c.dataset)" class="warning">{{ reading.seen }}</p>
        <p v-if="storageWarning" class="warning">
          이 브라우저에 기록을 저장하지 못했습니다. 지금 탭에서만 기록이 남습니다.
        </p>
        <div class="lab">
          <div>
            <Settings
              v-model:tuning="tuning"
              v-model="c"
              :ready="phase === 'ready'"
              :busy="busy"
              :status="status"
              @run="execute()"
              @stop="stop"
              @code="open('code')"
              @link="copy(true)"
            >
              <Search
                :s="search"
                :busy="busy"
                :show-example="!searching && !cancelled && !finding"
                @back="tuning = false"
              />
              <template #actions>
                <div v-if="stats.total" class="execute search-actions">
                  <p v-if="stats.error" class="warning" role="alert">{{ stats.error }}</p>
                  <p v-else class="note">
                    조합 {{ stats.count }}개 × {{ search.folds }}겹 = 학습 {{ stats.fits }}번
                  </p>
                  <button
                    class="primary"
                    :disabled="phase !== 'ready' || !!stats.error"
                    @click="startSearch"
                  >
                    찾기
                  </button>
                  <button class="link" :disabled="!!stats.error" @click="open('code')">
                    파이썬 코드 보기
                  </button>
                </div>
              </template>
            </Settings>
            <button v-if="phase === 'error' || phase === 'stopped'" @click="prepare">다시 시도</button>
            <div role="status" class="note">{{ copied }}</div>
            <textarea
              v-if="manualCopy"
              readonly
              :value="manualCopy"
              aria-label="복사할 내용"
              @focus="($event.target as HTMLTextAreaElement).select()"
            ></textarea>
          </div>
          <section id="results">
            <h2><span class="num">05</span>결과와 읽는 법</h2>
            <template v-if="tuning">
              <template v-if="searching">
                <p role="status">
                  <template v-if="done >= stats.fits"
                    >가장 좋은 조합으로 다시 학습하고, 찾기 전 설정도 채점하는 중</template
                  >
                  <template v-else
                    >학습 {{ done }}/{{ stats.fits }} · {{ stats.count }}개 중 {{ combo }}번째
                    조합</template
                  >
                </p>
                <progress :max="stats.fits" :value="done" aria-label="학습 진행률" />
                <p v-if="done < stats.fits">
                  {{ done ? '남은 시간 약 ' + remaining + '초' : '남은 시간을 계산하고 있습니다.' }}
                </p>
                <button @click="stop">중지</button></template
              >
              <p v-else-if="cancelled">중지했습니다. 끝나지 않은 찾기라 결과를 남기지 않았습니다.</p>
              <SearchResults
                v-else-if="finding"
                :finding="finding"
                :ready="phase === 'ready'"
                @apply="applySearch"
              />
              <div v-else-if="stats.total" class="search-example">
                <SearchExample :total="stats.total" />
                <p>후보와 겹 수를 정하고 찾기를 누르면 조합별 검증 점수를 비교할 수 있습니다.</p>
              </div>
            </template>
            <p v-else-if="!current" class="empty">
              {{
                busy ? status : '설정을 정하고 실행을 누르면, 예측한 결과를 정답과 비교할 수 있습니다.'
              }}
            </p>
            <template v-else>
              <p v-if="stale" class="warning">
                아래 결과는 이전 설정으로 실행한 값입니다. 지금 설정으로 보려면 실행을 다시 누릅니다.
              </p>
              <p class="note">
                <b>{{ data[current.config.dataset].name }}</b> · {{ describe(current.config) }}
              </p>
              <div class="comparison-summary" v-if="previous">
                <p>{{ changedNames(previous, current) }}</p>
                <button class="link" @click="jump('compare')">전후 비교 보기</button>
              </div>
              <Results v-model:probe="probe" :key="current.id" :c="current.config" :r="current.result" />
              <div v-if="advice" class="next">
                <h3>다음에는 무엇을 바꿀까요?</h3>
                <p>{{ advice.text }}</p>
                <button :disabled="stale || busy" @click="apply">설정에 반영</button>
              </div>
              <div id="compare">
                <Compare :probe="probe" v-if="previous" :current="current" :previous="previous" />
                <button class="link" @click="open('history')">기록에서 비교할 실행 고르기</button>
              </div>
              <section id="final" v-if="current.config.method !== 'test'">
                <h2>마지막 평가</h2>
                <p>{{ reading.final }}</p>
                <p v-if="current.seenBefore" class="warning">
                  이미 테스트 점수를 보고 설정을 고를 수 있었으므로 이번 점수는 참고로만 봅니다.
                </p>
                <Results v-if="current.final" :r="current.final" :c="current.config" final />
                <button
                  v-else
                  class="primary"
                  :disabled="stale || phase !== 'ready'"
                  @click="execute(true)"
                >
                  {{ phase === 'final' ? '채점 중' : '마지막 평가' }}
                </button>
                <button v-if="phase === 'final'" @click="stop">실행 멈춤</button>
              </section>
            </template>
          </section>
        </div>
      </main>
    </div>
    </template>
    <footer>
      {{ deep ? '딥러닝 체험' : '머신러닝 모델 체험' }} <a href="./fonts/Pretendard-OFL.txt">Pretendard 이용 조건</a>
      <a href="./fonts/D2Coding-OFL.txt">D2Coding 이용 조건</a>
      <a href="./THIRD_PARTY.txt">데이터와 라이브러리 이용 조건</a>
    </footer>
  </div>
  <dialog v-if="!deep" ref="popup" :aria-label="panel === 'code' ? '파이썬 코드' : '실행 기록'">
    <header>
      <h2>{{ panel === 'code' ? '파이썬 코드' : '실행 기록' }}</h2>
      <button @click="popup?.close()">닫기</button>
    </header>
    <template v-if="panel === 'code'">
      <p>현재 설정으로 실행하는 코드입니다. NumPy, pandas, scikit-learn이 필요합니다.</p>
      <p v-if="files[c.dataset]">
        <a :href="'./data/' + files[c.dataset]" download>{{ files[c.dataset] }}</a>를 같은 폴더에 둡니다.
      </p>
      <button @click="copy(false)">코드 복사</button> <span role="status">{{ copied }}</span>
      <pre tabindex="0"><code>{{source}}</code></pre>
    </template>
    <template v-else>
      <p v-if="!local.length">아직 실행한 기록이 없습니다.</p>
      <template v-else>
        <p>
          {{ c.model === 'svr' ? '회귀 점수는 R²입니다.' : '분류는 정확도, 회귀는 R²입니다.' }} 이 브라우저에 최근 50회까지 남습니다. 테스트 점수를 본 데이터는
          설정을 다시 고른 뒤의 점수를 참고로만 봅니다.
        </p>
        <div class="scroll" tabindex="0">
          <table>
            <thead>
              <tr>
                <th>실행</th>
                <th>설정</th>
                <th>학습 점수</th>
                <th>평가 점수</th>
                <th>테스트 확인</th>
                <th v-if="current">비교</th>
              </tr>
            </thead>
            <tbody>
              <tr v-for="row in local" :key="row.id">
                <th>
                  {{ models[row.config.model].name }} · {{ data[row.config.dataset].name
                  }}<small>{{ new Date(row.id).toLocaleString('ko-KR') }}</small>
                </th>
                <td class="wrapCell">{{ describe(row.config) }}</td>
                <td>{{ fmt(row.result.train.r2 ?? row.result.train.accuracy) }}</td>
                <td>
                  {{ where(row.config) }} {{ fmt(row.result.score.r2 ?? row.result.score.accuracy) }}
                </td>
                <td>
                  {{
                    row.final
                      ? '마지막 평가 ' + fmt(row.final.score.r2 ?? row.final.score.accuracy)
                      : row.config.method === 'test'
                        ? '실행 때 확인'
                        : row.seenBefore
                          ? '이전에 확인'
                          : '미확인'
                  }}
                </td>
                <td v-if="current">
                  <button
                    v-if="row.config.model === current.config.model && row.id !== current.id"
                    @click="choose(row)"
                  >
                    비교</button
                  ><span v-else-if="row.id === current.id">현재 결과</span>
                </td>
              </tr>
            </tbody>
          </table>
        </div></template
      >
    </template>
  </dialog>
</template>

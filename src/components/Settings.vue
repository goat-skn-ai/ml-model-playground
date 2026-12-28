<script setup lang="ts">
import { ref, watch, nextTick, onMounted, onUnmounted, onUpdated } from 'vue'
import { data } from '../domain/data'
import {
  controls as options,
  memberNames,
  members,
  tieNote,
  optionLabel,
  models,
  maxK,
  model,
  numericKeys,
  adjustable,
  defaults,
  type Config,
} from '../domain/model'
import { lesson, reading } from '../domain/copy'
import Glossary from './Glossary.vue'
const tuning = defineModel<boolean>('tuning', { required: true })
const c = defineModel<Config>({ required: true })
defineProps<{ ready: boolean; busy: boolean; status: string }>()
const emit = defineEmits(['run', 'stop', 'code', 'link'])
const controls = ref<HTMLElement>()
const below = ref('')
function updateHint() {
  const box = controls.value
  if (!box) return
  const bottom = box.getBoundingClientRect().bottom
  const hidden = Array.from(box.querySelectorAll<HTMLElement>('[data-setting]'))
    .filter((row) => row.getBoundingClientRect().top + 32 > bottom)
    .map((row) => row.dataset.setting)
    .join(' · ')
  below.value = hidden || (box.scrollHeight - box.clientHeight - box.scrollTop > 3 ? '설명 더 읽기' : '')
}
watch(tuning, () =>
  nextTick(() => {
    controls.value?.scrollTo(0, 0)
    updateHint()
  }),
)
const observer = new ResizeObserver(updateHint)
onMounted(() => observer.observe(controls.value!))
onUpdated(updateHint)
onUnmounted(() => observer.disconnect())
function set(key: (typeof numericKeys)[number], e: Event) {
  const field = e.target as HTMLInputElement
  const value = Math.max(
    model.numeric[key].min,
    Math.min(model.limits[c.value.dataset][key], Math.round(field.valueAsNumber || 0)),
  )
  field.value = String(value)
  c.value[key] = value
}
</script>
<template>
  <section id="settings">
    <div class="line">
      <h2><span class="num">04</span>설정과 실행</h2>
      <button v-if="!tuning" class="link" @click="c = defaults(c.dataset, c.model)">
        처음 설정으로
      </button>
    </div>
    <div class="options mode">
      <button :disabled="busy" :aria-pressed="!tuning" @click="tuning = false">직접 정하기</button>
      <button :disabled="busy" :aria-pressed="tuning" @click="tuning = true">조합 찾기</button>
    </div>
    <div
      class="controls"
      ref="controls"
      @scroll="updateHint"
      tabindex="0"
      role="region"
      :aria-label="tuning ? '조합 찾기' : '모델 설정'"
    >
      <slot v-if="tuning" />
      <template v-else>
        <template v-if="c.model === 'voting'">
          <div class="setting" data-setting="합치는 방법">
            <label for="voting">합치는 방법 <small>voting</small></label>
            <select id="voting" v-model="c.voting">
              <option value="hard">Hard · 표 수</option>
              <option value="soft">Soft · 평균 확률</option>
            </select>
          </div>
          <div class="setting" data-setting="넣을 모델" id="members" tabindex="-1">
            <b>넣을 모델</b>
            <label class="check" v-for="m in members" :key="m"
              ><input
                type="checkbox"
                v-model="c.members"
                :value="m"
                :disabled="c.members.length === 2 && c.members.includes(m)"
              />{{ memberNames[m] }} ·
              {{ { lr: '최대 반복 5,000회', knn: '이웃 5개', dt: '최대 깊이 4' }[m] }}</label
            >
            <p class="note" v-if="c.members.length === 2">두 모델 이상 있어야 합칠 수 있습니다.</p>
            <p class="note" v-if="tieNote(c)">{{ tieNote(c) }}</p>
            <p class="note">
              모두 같은 입력을 씁니다. 숫자 열은 학습 행의 평균과 표준편차로 표준화합니다.
            </p>
          </div></template
        >
        <template v-else-if="models[c.model].view === 'neighbors'">
          <div class="setting" data-setting="이웃 수">
            <label for="k">이웃 수 <small>n_neighbors</small></label>
            <div class="range">
              <input
                type="range"
                aria-label="이웃 수 조절"
                min="1"
                :max="maxK(c)"
                v-model.number="c.k"
              /><input
                id="k"
                type="number"
                min="1"
                :max="maxK(c)"
                :value="c.k"
                @change="
                  (e) => {
                    const el = e.target as HTMLInputElement
                    c.k = Math.min(maxK(c), Math.max(1, Math.round(el.valueAsNumber || 1)))
                    el.value = String(c.k)
                  }
                "
              />
            </div>
            <p class="note">
              최대 {{ maxK(c) }}개입니다. 가장 적은 학습 행 수와 51 중 작은 값까지 고릅니다.
            </p>
          </div>
          <div class="setting" data-setting="표준화">
            <label class="check"><input type="checkbox" v-model="c.scale" id="scale" />표준화</label>
            <p class="note">
              학습할 행에서 열마다 평균을 빼고 표준편차로 나눕니다.
              {{
                c.dataset === 'penguins'
                  ? '날개 길이 한 열만 쓰므로 모든 거리가 같은 비율로 바뀝니다.'
                  : ''
              }}
            </p>
          </div>
        </template>
        <div v-else-if="models[c.model].view === 'linear'" class="setting" data-setting="쓸 열">
          <b>쓸 열 · 한 개 이상</b
          ><label v-for="(name, i) in data[c.dataset].columns.slice(0, -1)" :key="i" class="check"
            ><input
              type="checkbox"
              :id="i === 0 ? 'columns' : undefined"
              :disabled="c.columns.length === 1 && c.columns.includes(i)"
              :value="i"
              v-model="c.columns"
            />{{ name }}</label
          >
        </div>
        <template v-else-if="options(c).length">
          <div v-for="o in options(c)" :key="o.key" class="setting" :data-setting="o.name">
            <label :for="o.key"
              >{{ o.name }}<small v-if="o.key !== 'C'">{{ o.key }}</small></label
            >
            <select
              v-if="o.values"
              :id="o.key"
              :value="c[o.key]"
              @change="
                (e) => {
                  const v = (e.target as HTMLSelectElement).value
                  Object.assign(c, { [o.key]: o.values!.find((x) => String(x) === v) })
                }
              "
            >
              <option v-for="v in o.values" :key="v" :value="v">
                {{ o.key === 'max_samples' ? Number(v).toFixed(1) : optionLabel(v) }}
              </option>
            </select>
            <div v-else class="range">
              <input
                type="range"
                :aria-label="o.name + ' 조절'"
                :min="o.min"
                :max="o.max"
                :value="c[o.key]"
                @input="
                  (e) => Object.assign(c, { [o.key]: (e.target as HTMLInputElement).valueAsNumber })
                "
              />
              <input
                type="number"
                :id="o.key"
                :min="o.min"
                :max="o.max"
                :value="c[o.key]"
                @change="
                  (e) => {
                    const el = e.target as HTMLInputElement
                    const value = Math.max(o.min, Math.min(o.max, Math.round(el.valueAsNumber || 0)))
                    Object.assign(c, { [o.key]: value })
                    el.value = String(value)
                  }
                "
              />
            </div>
            <p class="note">
              {{ o.hint }}
              <template v-if="o.key === 'n_estimators'"
                >실행 시간을 고려해 현재 데이터와 평가 방법에서는 최대 {{ o.max }}개로
                제한합니다.</template
              >
            </p>
          </div>
        </template>
        <template v-else
          ><div
            v-for="k in numericKeys"
            :key="k"
            class="setting"
            :data-setting="k === 'min_samples_leaf' ? '잎의 최소 수' : model.numeric[k].name"
          >
            <label :for="k"
              >{{ model.numeric[k].name }}<small>{{ k }}</small></label
            >
            <div class="range">
              <input
                type="range"
                :aria-label="model.numeric[k].name + ' 조절'"
                :disabled="c[k] === null"
                :value="c[k] ?? 20"
                :min="model.numeric[k].min"
                :max="model.limits[c.dataset][k]"
                @input="set(k, $event)"
              />
              <input
                type="number"
                :placeholder="c[k] === null ? '없음' : undefined"
                :id="k"
                :disabled="c[k] === null"
                :value="c[k]"
                :min="model.numeric[k].min"
                :max="model.limits[c.dataset][k]"
                @change="set(k, $event)"
              />
            </div>
            <label v-if="k === 'max_depth'" class="check"
              ><input
                type="checkbox"
                :checked="c.max_depth === null"
                @change="c.max_depth = c.max_depth === null ? 3 : null"
              />제한 없음</label
            >
            <p class="note">{{ model.numeric[k].hint }}</p>
          </div>
          <div class="setting" data-setting="나누는 기준">
            <label for="criterion">{{ model.criterion.name }}<small>criterion</small></label>
            <select v-model="c.criterion" id="criterion">
              <option v-for="(name, value) in model.criterion.options" :key="value" :value="value">
                {{ name }} ({{ value }})
              </option>
            </select>
            <p class="note">{{ lesson.criteria }}</p>
          </div>
        </template>
        <div class="setting" data-setting="최대 깊이" v-if="c.model === 'bagging'">
          <label for="max_depth">최대 깊이 <small>max_depth</small></label>
          <select id="max_depth" v-model="c.max_depth">
            <option :value="null">제한 없음</option>
            <option v-for="n in 15" :key="n" :value="n">{{ n }}</option>
          </select>
          <p class="note">{{ model.numeric.max_depth.hint }}</p>
        </div>
        <div v-if="adjustable(c)" class="setting" data-setting="기준값">
          <Glossary term="기준값" />
          <div class="range">
            <input
              type="range"
              v-model.number="c.threshold"
              min="0"
              max="1"
              step=".01"
              aria-label="기준값"
            /><b>{{ c.threshold.toFixed(2) }}</b>
          </div>
          <p class="note">
            찾으려는 쪽의 확률이 {{ c.threshold
            }}{{ c.dataset === 'cancer' ? ' 이상일 때' : '보다 클 때만' }} 그쪽으로 분류합니다.
            {{ reading.threshold }}
          </p>
        </div>
        <p v-else-if="models[c.model].view === 'svc'" class="note">
          SVC는 여기서 확률을 구하지 않아 기준값을 조절할 수 없습니다.
        </p>
        <p v-else-if="c.model !== 'voting' && data[c.dataset].labels.length === 2" class="note">
          기준값은 0.5입니다. 학습/검증/테스트 나누기에서만 바꿀 수 있습니다.
        </p>
      </template>
    </div>
    <div class="scroll-hint" :class="{ hidden: !below }"><span>↓ 아래로 스크롤</span> {{ below }}</div>
    <slot v-if="tuning" name="actions" />
    <div v-else class="execute">
      <button class="primary" v-if="busy" @click="emit('stop')">실행 멈춤</button>
      <button class="primary" v-else :disabled="!ready" @click="emit('run')">실행</button>
      <small v-if="!ready">{{ status }}</small>
      <div class="inline">
        <button class="link" @click="emit('code')">파이썬 코드 보기</button
        ><button class="link" @click="emit('link')">링크 복사</button>
      </div>
    </div>
  </section>
</template>

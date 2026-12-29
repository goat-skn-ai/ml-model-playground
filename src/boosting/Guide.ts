import { h } from 'vue'
export function guide(...steps: string[]) {
  return {
    list: h(
      'ol',
      steps.map((title) => h('li', title)),
    ),
    step: (i: number, why: string) => [h('h3', i + '단계. ' + steps[i - 1]), h('p', why)],
  }
}

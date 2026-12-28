import { methods } from './math'
export const units = {
  optimizer: '08 최적화 함수',
  regularization: '09 정규화·과적합',
  cifar10: '14 CIFAR-10 예시',
}
export type Unit = keyof typeof units
export const widths = [4, 8, 16, 32, 64, 128],
  decays = [0, 0.0001, 0.001, 0.01, 0.1],
  drops = [0, 0.1, 0.2, 0.3, 0.4, 0.5, 0.6, 0.7]
export function settings(params: URLSearchParams) {
  const problem = params.get('problem') === 'linear' ? 'linear' : 'scalar'
  function num(key: string, initial: number, min: number, max: number, step: number) {
    const s = params.get(key),
      n = Number(s)
    return s?.trim() && Number.isFinite(n) && n >= min && n <= max
      ? +(Math.round(n / step) * step).toFixed(5)
      : initial
  }
  const choice = (key: string, opts: number[], fallback: number) =>
    opts.find((v) => v === Number(params.get(key))) ?? fallback
  return {
    problem,
    method: methods.find((v) => v === params.get('method')) ?? 'SGD',
    lr: num('lr', problem === 'linear' ? 0.05 : 0.1, 0.01, 1.2, 0.01),
    steps: num('steps', problem === 'linear' ? 100 : 40, 1, 100, 1),
    hidden: choice('hidden', widths, 64),
    dropout: choice('dropout', drops, 0),
    decay: choice('decay', decays, 0),
    epochs: num('epochs', 400, 50, 800, 50),
  }
}
export type Settings = ReturnType<typeof settings>
export const names = {
  problem: '문제',
  method: '방법',
  lr: '학습률',
  steps: '갱신 횟수',
  hidden: '은닉 뉴런 수',
  dropout: 'Dropout',
  decay: 'weight decay',
  epochs: '에폭 수',
}
export const keys = (reg: boolean) =>
  (reg
    ? ['hidden', 'dropout', 'decay', 'epochs']
    : ['problem', 'method', 'lr', 'steps']) as (keyof Settings)[]
export function url(reg: boolean, c: Settings) {
  return (
    '#/deep-learning/' +
    (reg ? 'regularization' : 'optimizer') +
    '?' +
    new URLSearchParams(keys(reg).map((k) => [k, String(c[k])]))
  )
}
export const power = (exponent: number) =>
  '10' +
  String(exponent)
    .split('')
    .map((c) => (c === '-' ? '⁻' : '⁰¹²³⁴⁵⁶⁷⁸⁹'[Number(c)]))
    .join('')
export function format(n: number) {
  if (!Number.isFinite(n)) return '계산 범위 초과'
  if (n === 0) return '0'
  const value = Math.abs(n)
  if (value >= 1e6) {
    const [base, exponent] = n.toExponential(2).split('e')
    return base + ' × ' + power(Number(exponent))
  }
  if (value < 1e-6) return n < 0 ? '−0.000001보다 큼' : '0.000001보다 작음'
  return n.toFixed(value < 0.0001 ? 6 : 4)
}

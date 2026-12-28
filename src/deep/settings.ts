import { methods } from './math'
export const units = {
  perceptron: '01 퍼셉트론·XOR',
  activation: '02 활성화 함수',
  tensor: '03 Tensor·배열 연산',
  'output-layer': '04 출력층',
  loss: '05 손실함수',
  gradient: '06 미분·기울기',
  backpropagation: '07 오차역전파',
  optimizer: '08 최적화 함수',
  regularization: '09 정규화·과적합',
  'save-load': '10 저장·복원',
  review: '11 신경망·CNN 복습',
  convolution: '12 합성곱·풀링',
  'fashion-mnist': '13 FashionMNIST',
  cifar10: '14 CIFAR-10 예시',
  'transfer-learning': '15 전이학습 예시',
  yolo: '16 YOLO 탐지 예시',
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
// 화면에서만 수학 기호를 쓰고 복사용 코드는 원래 숫자 표기를 유지한다.
export const minus = (value: number | string) => String(value).replaceAll('-', '−')
export function factor(value: number | string) {
  const text = minus(value)
  return text.startsWith('−') ? '(' + text + ')' : text
}
export function format(n: number) {
  if (!Number.isFinite(n)) return '계산 범위 초과'
  if (n === 0) return '0'
  const value = Math.abs(n)
  if (value >= 1e6) {
    const [base, exponent] = n.toExponential(2).split('e')
    return minus(base) + ' × ' + power(Number(exponent))
  }
  if (value < 1e-6) return n < 0 ? '−0.000001보다 큼' : '0.000001보다 작음'
  return minus(n.toFixed(value < 0.0001 ? 6 : 4))
}

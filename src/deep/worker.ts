import { train, optimize, compareAll } from './train'
import type { Settings } from './settings'
self.onmessage = ({ data }: { data: { reg: boolean; c: Settings } }) => {
  const { reg, c } = data
  if (reg)
    postMessage({
      training: train(c.hidden, c.dropout, c.decay, c.epochs, (epoch) => postMessage({ epoch })),
    })
  else
    postMessage({
      trace: optimize(c.problem, c.method, c.lr, c.steps),
      groups: [false, true].map((v) => compareAll(c.problem, c.lr, c.steps, v)),
    })
}

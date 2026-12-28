import { optimize, compareAll } from './optimize'
import type { Settings } from './settings'
self.onmessage = ({ data: { c } }: { data: { c: Settings } }) => {
  postMessage({
    trace: optimize(c.problem, c.method, c.lr, c.steps),
    groups: [false, true].map((v) => compareAll(c.problem, c.lr, c.steps, v)),
  })
}

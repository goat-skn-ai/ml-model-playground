import { train } from './regularize'
import type { Settings } from './settings'
self.onmessage = ({ data: { c } }: { data: { c: Settings } }) => {
  postMessage({
    training: train(c.hidden, c.dropout, c.decay, c.epochs, (epoch) => postMessage({ epoch })),
  })
}

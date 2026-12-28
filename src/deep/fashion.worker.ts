import { trainFashion } from './fashion'
self.onmessage = ({ data }) => {
  const result = trainFashion(data.raw, data.c, (ratio) => self.postMessage(ratio))
  self.postMessage(result)
}

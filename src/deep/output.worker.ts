import { fit } from './output'
self.onmessage = async ({ data: { problem, lr, epochs } }) => {
  const data = await import(`./output${problem}.json`)
  try {
    postMessage(fit(data.default, problem, lr, epochs, (epoch) => postMessage({ epoch })))
  } catch {
    postMessage({ diverged: true })
  }
}

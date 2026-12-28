import { fitLine } from './line'
self.onmessage = ({ data }) => self.postMessage(fitLine(data, (n) => self.postMessage(n)))

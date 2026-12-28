import { fitXor } from './xor'
self.onmessage = ({ data }) => self.postMessage(fitXor(data, (n) => self.postMessage(n)))

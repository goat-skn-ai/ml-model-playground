import { restore } from './restore'
self.onmessage = ({ data }) => self.postMessage(restore(data, (n) => self.postMessage(n)))

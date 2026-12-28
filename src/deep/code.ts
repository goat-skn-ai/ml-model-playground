import moon from './moons.py?raw'
import optimizer from './optimizer.py?raw'
import type { Settings } from './settings'
export function python(reg: boolean, c: Settings) {
  if (reg) return moon.replace('64, 0.0, 0.0, 400', [c.hidden, c.dropout, c.decay, c.epochs].join(', '))
  let src = optimizer.replace('"SGD", 0.05, 100', [JSON.stringify(c.method), c.lr, c.steps].join(', '))
  if (c.problem === 'scalar')
    src = src.replace(
      /X = torch.randn[\s\S]*?def make_optimizer/,
      `w = torch.tensor(-5.0, dtype=torch.float64, requires_grad=True)
params = [w]


def loss():
    return (w - 3) ** 2


def make_optimizer`,
    )
  return src
}

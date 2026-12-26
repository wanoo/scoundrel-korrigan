import portraits from '../artwork/duo/class-reactions.json'
import reactions from '../artwork/duo/reactions.json'
import { phase, type Game } from './game.ts'
import { react } from './motion.ts'

const image = document.querySelector<HTMLImageElement>('.hero img')!
let hero: Game['hero']
type Face = keyof typeof portraits.peasant.korrigan
let costume: keyof typeof portraits
let base: Face
let temporary: Face | undefined
let timer: number | undefined
let focus = false

function paint() {
  const expression = temporary ?? (focus ? 'focus' : base)
  const path = './' + portraits[costume][hero][expression]
  if (path === image.getAttribute('src')) return
  image.src = path
  image.dataset.face = expression
  if (temporary) react(image, temporary === 'hurt')
}

export function previewFight(active: boolean) {
  focus = active
  paint()
}

export function faces(g: Game, reaction?: Face, reset = false) {
  const mode = phase(g)
  const role = g.role.id as keyof typeof portraits
  if (role !== costume || hero !== g.hero) {
    hero = g.hero
    costume = role
    for (const path of Object.values(portraits[role][hero])) new Image().src = './' + path
  }
  focus = false
  base = mode === 'won' ? 'victory' : mode === 'lost' ? 'defeat' :
    g.life * 4 <= g.role.maxHealth ? 'worry' : 'neutral'
  if (reset || mode === 'won' || mode === 'lost') {
    window.clearTimeout(timer)
    temporary = undefined
  } else if (reaction) {
    const entry = reactions.find(r => r.id === reaction)!
    const current = reactions.find(r => r.id === temporary)
    if (!current || current.priority <= entry.priority) {
      window.clearTimeout(timer)
      temporary = reaction
      timer = window.setTimeout(() => { temporary = undefined; paint() }, entry.durationMs!)
    }
  }
  paint()
}

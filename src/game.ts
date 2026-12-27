import deck from '../artwork/deck/deck.json' with { type: 'json' }
import classes from '../artwork/duo/classes.json' with { type: 'json' }

export { classes }
export const stages = ['moor', 'wood', 'ford', 'beach', 'path', 'light']
export type Card = typeof deck[number]
export const cards: Record<string, Card> = Object.fromEntries(deck.map(c => [c.id, c]))
export const ids = deck.map(c => c.id)
export type Role = typeof classes[number]
export type Hero = 'korrigan' | 'korrigane'
export type Game = {
  hero: Hero
  role: Role
  hand: (string | null)[]
  deck: string[]
  kept: string | null
  life: number
  weapon: string | null
  limit: number
  dodge: 'ready' | 'armed' | 'spent'
  heal: boolean
  healed: boolean
  fled: boolean
  boost: boolean
  banish: boolean
  exchange: boolean
}
export type Action = 'heal' | 'dodge' | 'draw' | 'flee' | { card: string, bare?: boolean, swap?: boolean }
export type Save = { role: string, order: string[], actions: Action[], hero?: Hero }

export function deal(random = Math.random) {
  const order = [...ids]
  for (let i = order.length - 1; i > 0; i--) {
    const j = Math.floor(random() * (i + 1))
    ;[order[i], order[j]] = [order[j], order[i]]
  }
  return order
}

const room = { healed: false, boost: false, banish: false, exchange: false }
export function start(order: string[], roleId: string, hero: Hero = 'korrigan'): Game {
  const role = classes.find(c => c.id === roleId)
  if (!['korrigan', 'korrigane'].includes(hero) || !role || !Array.isArray(order) || order.length !== ids.length ||
      new Set(order).size !== ids.length || !order.every(id => ids.includes(id))) throw Error('Invalid deal')
  return {
    ...room, hero, role, life: role.maxHealth, weapon: null, limit: 0, dodge: 'ready',
    heal: role.canHeal, fled: false, kept: null, hand: order.slice(0, 4), deck: order.slice(4)
  }
}

export const visible = (g: Game) => g.hand.filter((id): id is string => id !== null)
export const remaining = (g: Game) => visible(g).length + g.deck.length
export const stage = (g: Game) => Math.min(5, Math.floor((ids.length - remaining(g)) * stages.length / ids.length))
export const power = (g: Game) => g.weapon ? cards[g.weapon].value! + g.role.weaponBonus : 0
export const canBlock = (g: Game, card: Card) =>
  card.kind === 'monster' && !!g.weapon && g.limit >= card.value! && !g.banish && g.dodge !== 'armed'

export function phase(g: Game) {
  if (g.life <= 0) return 'lost'
  const hand = visible(g)
  if (hand.length > 1 || (g.exchange && hand.length === 1 && g.deck.length > 0)) return 'play'
  if (g.deck.length) return 'draw'
  // Only an unused final healing card can be set aside for points.
  if (!hand.length || cards[hand[0]].kind === 'heal') return 'won'
  return 'play'
}

export function score(g: Game) {
  const left = [...visible(g), ...g.deck]
  if (g.life <= 0) return left.reduce((n, id) =>
    n - (cards[id].kind === 'monster' ? cards[id].value! : 0), g.life)
  return g.life + (left.length === 1 && cards[left[0]].kind === 'heal' ? cards[left[0]].value! : 0)
}

export function canFlee(g: Game) {
  return g.life > 0 && g.deck.length > 0 && visible(g).length === 4 &&
    g.role.escape !== 'never' && (!g.fled || g.role.escape === 'unlimited')
}

function refill(g: Game, flee: boolean): Game {
  const deck = flee ? [...g.deck, ...visible(g)] : [...g.deck]
  const hand = g.hand.map(id => (!flee && id) || deck.shift() || null)
  return { ...g, ...room, fled: flee, kept: flee ? null : visible(g)[0] ?? null, hand, deck }
}

// Preview, play and replay all use this pure transition. An illegal action keeps identity.
export function move(g: Game, action: Action): Game {
  const mode = phase(g)
  if (mode === 'draw' && action === 'draw') return refill(g, false)
  if (mode !== 'play') return g
  if (action === 'flee' && canFlee(g)) return refill(g, true)
  if (action === 'heal' && g.hero === 'korrigane' && g.heal && g.life < g.role.maxHealth)
    return { ...g, life: Math.min(g.role.maxHealth, g.life + 3), heal: false }
  if (action === 'dodge' && g.hero === 'korrigan' && g.dodge === 'ready') return { ...g, dodge: 'armed' }
  if (!action || typeof action !== 'object' || typeof action.card !== 'string' || !g.hand.includes(action.card)) return g
  const { card: id, bare = false, swap = false } = action
  const c = cards[id]
  if (typeof bare !== 'boolean' || swap !== g.exchange) return g
  if (swap) {
    // The target is not played. Preserve the room and replace only its slot.
    if (bare || !g.deck.length) return g
    const [replacement, ...deck] = g.deck
    deck.push(id)
    return {
      ...g, exchange: false, deck,
      hand: g.hand.map(key => key === id ? replacement : key),
      kept: g.kept === id ? null : g.kept
    }
  }
  if (bare && !canBlock(g, c)) return g
  const next = { ...g, exchange: false, hand: g.hand.map(key => key === id ? null : key) }
  const value = c.value!
  switch (c.kind) {
    case 'monster':
      if (g.banish) next.banish = false
      else if (g.dodge === 'armed') next.dodge = 'spent'
      else if (!bare && canBlock(g, c)) {
        next.life -= Math.max(0, value - power(g))
        next.limit = value - 1
        if (next.limit < 2) {
          next.weapon = null
          next.limit = 0
        }
      } else next.life -= value
      break
    case 'heal':
      if (!g.healed && g.role.canHeal && g.life < g.role.maxHealth) {
        next.life = Math.min(g.role.maxHealth, g.life + value + g.role.healCardBonus + (g.boost ? 3 : 0))
        next.healed = true
        next.boost = false
      }
      break
    case 'weapon':
      next.weapon = id
      next.limit = 14
      break
    case 'relic':
      if (c.effect === 'retreat') {
        return { ...next, ...room, kept: null, deck: [...next.deck, ...visible(next)], hand: [null, null, null, null] }
      }
      if (c.effect === 'exchange') next.exchange = g.deck.length > 0
      if (c.effect === 'boost' || c.effect === 'banish') next[c.effect] = true
  }
  return next
}

export function replay(save: Save) {
  if (!Array.isArray(save.actions)) throw Error('Invalid history')
  // Old saves had two powers. Honour previous uses while replaying their history.
  const hero = save.hero ?? (save.actions.includes('heal') ? 'korrigane' : 'korrigan')
  return save.actions.reduce((game, action) => {
    const legacy = save.hero === undefined && (action === 'heal' || action === 'dodge')
    // Historical kings resolved a different visible card, or expired on a draw.
    // Only replay understands this representation. New actions always use swap.
    const oldChoice = action && typeof action === 'object' && 'insteadOf' in action
    const oldDraw = action === 'draw' && visible(game).length === 1
    if (game.exchange && (oldDraw || oldChoice)) {
      if (oldChoice && (typeof action.insteadOf !== 'string' || !game.hand.includes(action.insteadOf) ||
          action.insteadOf === action.card)) throw Error('Invalid king target')
      game = { ...game, exchange: false }
    }
    const before: Game = legacy ? { ...game, hero: action === 'heal' ? 'korrigane' : 'korrigan' } : game
    const next = move(before, action)
    if (next === before) throw Error('Invalid action')
    return legacy ? { ...next, hero } : next
  }, start(save.order, save.role, hero))
}

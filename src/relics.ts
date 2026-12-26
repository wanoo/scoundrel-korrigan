import { cards, phase, visible, type Game } from './game.ts'
import { icon } from './icons.ts'
import { t } from './preferences.ts'

type Effect = 'exchange' | 'banish' | 'boost'
const symbols = { exchange: 'swap', banish: 'flame', boost: 'heart' } as const

// Previews exclude the relic itself and respect the end of the current round.
export function previewEffect(game: Game, id: string) {
  const effect = cards[id].effect
  if (effect !== 'banish' && effect !== 'boost' && effect !== 'exchange') return
  const rest = visible(game).filter(key => key !== id)
  if (rest.length < 2 && game.deck.length) return 'expires'
  if (effect === 'exchange' && rest.length < 2) return 'noSwap'
  if (effect === 'banish' && !rest.some(key => cards[key].kind === 'monster')) return 'noMonster'
  if (effect === 'boost') {
    if (!game.role.canHeal) return 'noHealing'
    if (game.healed) return 'discard'
    if (!rest.some(key => cards[key].kind === 'heal')) return 'noHeal'
  }
  return effect
}

const lastMarkup = new WeakMap<Element, string>()
function update(element: Element, markup: string) {
  if (lastMarkup.get(element) !== markup) {
    element.innerHTML = markup
    lastMarkup.set(element, markup)
  }
}

export function paintTargets(game: Game, current?: string, insteadOf?: string) {
  const active = phase(game) === 'play'
  const swapping = active && game.exchange && visible(game).length > 1
  const pending = active && !swapping && current ? previewEffect(game, current) : undefined
  const exchange = swapping || pending === 'exchange'
  const banish = active && (game.banish || pending === 'banish')
  const boost = active && (game.boost || pending === 'boost') && game.role.canHeal && !game.healed
  const effects = document.querySelector<HTMLElement>('#effects')!
  const badge = (effect: Effect) => `<span data-effect="${effect}">${icon(symbols[effect])}${t(effect + 'Label')}</span>`
  const html = [
    exchange && badge('exchange'), banish && badge('banish'), boost && badge('boost')
  ].filter(Boolean).join('')
  // Comparing the input avoids repeated live announcements when the browser
  // serialises the same SVG paths differently during a drag.
  update(effects, html)

  for (const card of document.querySelectorAll<HTMLButtonElement>('#hand .card:not(.leaving)')) {
    const id = card.dataset.id!
    const kind = cards[id].kind
    let tag = '', tint = ''
    if (exchange && !(pending === 'exchange' && current === id)) {
      tint = 'exchange'
      tag = icon('swap') + t(insteadOf ? 'play' : 'leaveHere')
      if (insteadOf === id) {
        tint = 'pinned'
        tag = icon('pin') + t('stays')
      }
    }
    if (!exchange || (insteadOf && insteadOf !== id)) {
      if (banish && kind === 'monster') {
        tint = 'banish'
        tag = icon('flame') + t('burn')
      } else if (boost && kind === 'heal') {
        tint = 'boost'
        tag = icon('heart') + t(game.life === game.role.maxHealth ? 'full' : 'boostLabel')
      }
    }
    if (tint) card.dataset.target = tint
    else delete card.dataset.target
    const ribbon = card.querySelector<HTMLElement>('.target-tag')!
    update(ribbon, tag)
  }
}

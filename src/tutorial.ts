import { ids, move, phase, start, power } from './game.ts'
import { cardButton, nameOf } from './card.ts'
import { t, settings } from './preferences.ts'
import { modal } from './dialogs.ts'
import { rustle } from './audio.ts'

// The practice hand has its own state and never writes to the player's save.
const sequence = ['D4', 'S10', 'H2', 'HQ', 'H3', 'S2']
const opening = ['S10', 'H2', 'D4', 'HQ', 'S2', 'DA', 'H3']

export function tutorial() {
  let game = start([...opening, ...ids.filter(id => !opening.includes(id))], 'peasant')
  let step = 0
  modal('tutorial', '<div id="lesson" aria-live="polite"></div>', 'exitLesson', () => {})
  const panel = document.querySelector<HTMLElement>('#lesson')!
  const close = document.querySelector<HTMLButtonElement>('#content .primary')!
  function show() {
    const target = sequence[step]
    const stats = game.weapon
      ? t('lessonStats', { hp: game.life, power: power(game), limit: game.limit })
      : `♥ ${game.life}/20 · ${t('bare')}`
    panel.innerHTML = `<div class="lesson-stats"><b>${t('round', { n: step < 3 ? 1 : 2 })}</b><span>${stats}</span></div>`
    if (!target) {
      panel.innerHTML += `<h3>${t('lessonEnd')}</h3><p>${t('lessonResult')}</p>
        <p>${t('relicRule')}</p>`
      close.textContent = t('ok')
      close.focus({ preventScroll: true })
      return
    }
    const row = document.createElement('div')
    row.className = 'lesson-cards'
    panel.append(row)
    for (const id of game.hand) {
      const slot = document.createElement('div')
      slot.className = 'slot'
      row.append(slot)
      if (!id) continue
      const card = cardButton(id)
      card.disabled = id !== target
      card.classList.toggle('selected', id === target)
      card.classList.toggle('held', id === game.kept)
      card.onclick = () => {
        game = move(game, {card: id})
        if (phase(game) === 'draw') game = move(game, 'draw')
        if (settings.sound) rustle()
        step++
        show()
      }
      slot.append(card)
    }
    const hint = document.createElement('p')
    hint.innerHTML = `<b>${step + 1}/6 · ${nameOf(target)}</b><br>${t('lesson' + step)}`
    panel.append(hint)
    row.querySelector<HTMLButtonElement>('.selected')!.focus({ preventScroll: true })
  }
  show()
}

import { reduced, settings, t } from './preferences.ts'
import { rustle } from './audio.ts'

const landscape = document.querySelector('#landscape')!
const team = document.querySelector<HTMLElement>('.team')!

export function setScene(stage: number) {
  const name = ['coast', 'forest', 'ford', 'cove', 'path', 'phare'][stage]
  const last = landscape.lastElementChild
  if (last?.getAttribute('data-art') === name) return
  const scene = new Image()
  scene.dataset.art = name
  scene.alt = ''
  scene.src = './art/' + name + '.webp'
  landscape.append(scene)
  if (!last || reduced()) {
    last?.remove()
    return
  }
  scene.animate([{ opacity: 0 }, { opacity: 1 }], 850).onfinish = () => last.remove()
}

function offset(from: DOMRect, to: DOMRect) {
  return `translate(${from.x + from.width / 2 - to.x - to.width / 2}px, ${from.y + from.height / 2 - to.y - to.height / 2}px)`
}

// All incoming cards land on their backs before the first one turns over.
export function dealCard(card: HTMLElement, deck: HTMLElement, index: number, count: number, delay = 0) {
  if (reduced()) return
  const start = deck.getBoundingClientRect()
  const end = card.parentElement!.getBoundingClientRect()
  const travel = 335
  const stagger = 75
  const pause = (count - index - 1) * stagger + 50 + index * 52
  const duration = travel + pause + 285
  card.inert = true
  const animation = card.animate([
    { transform: offset(start, end) + ` rotate(-5deg) rotateY(180deg) scale(${deck.offsetWidth / end.width})` },
    { transform: 'translateY(-5%) rotate(2deg) rotateY(180deg)', offset: travel * .72 / duration },
    { transform: 'rotateY(180deg)', offset: travel / duration },
    { transform: 'rotateY(180deg)', offset: (travel + pause) / duration },
    { transform: 'translateY(-4%) rotateY(90deg) scale(1.055)', offset: 1 - 140 / duration },
    { transform: 'rotateY(0)' }
  ], { duration, delay: delay + index * stagger, fill: 'backwards', easing: 'linear' })
  animation.onfinish = animation.oncancel = () => { card.inert = false }
}

// Fly copies back to the pile so drawing or undoing immediately stays safe.
export function returnCards(deck: HTMLElement) {
  if (reduced()) return
  const end = deck.getBoundingClientRect()
  document.querySelectorAll<HTMLElement>('#hand .card:not(.leaving)').forEach((card, index) => {
    const from = card.parentElement!.getBoundingClientRect()
    const ghost = document.createElement('div')
    ghost.className = 'returning'
    ghost.setAttribute('aria-hidden', 'true')
    Object.assign(ghost.style, {
      left: from.left + 'px', top: from.top + 'px', width: from.width + 'px', height: from.height + 'px'
    })
    const copy = document.createElement('div')
    copy.className = card.className + ' leaving'
    copy.innerHTML = card.innerHTML
    ghost.append(copy)
    document.body.append(ghost)
    copy.animate([
      { transform: 'rotateY(0)' },
      { transform: offset(end, from) + ` rotate(-4deg) rotateY(180deg) scale(${deck.offsetWidth / from.width})` }
    ], { duration: 350, delay: index * 40, easing: 'ease-in-out', fill: 'backwards' }).onfinish = () => ghost.remove()
  })
}

// Keep the real card in its slot until it has reached the affected counter.
// Its visual lifetime is independent of the saved game and can be cut short by undo.
export function collect(card: HTMLButtonElement, target: HTMLElement) {
  if (reduced()) { card.remove(); return }
  const rect = card.getBoundingClientRect()
  const home = card.parentElement!.getBoundingClientRect()
  const to = target.getBoundingClientRect()
  card.disabled = true
  card.classList.remove('dragging', 'selected')
  card.classList.add('leaving')
  card.style.translate = ''
  card.setAttribute('aria-hidden', 'true')
  card.animate([
    { transform: offset(rect, home) + ' scale(1.025)' },
    { transform: offset(to, home) + ' rotate(9deg) scale(.16)', opacity: .15 }
  ], { duration: 310, easing: 'cubic-bezier(.44,0,.35,1)', fill: 'forwards' }).onfinish = () => card.remove()
}

export function react(target: HTMLElement, negative = false) {
  if (reduced()) return
  const peak = negative ? 'translateX(-4px) rotate(-5deg)' : 'translateY(-4px) scale(1.14)'
  target.animate([{ transform: 'none' }, { transform: peak }, { transform: 'none' }],
    { duration: 360, delay: 145, easing: 'ease-out' })
}

export function draggable(card: HTMLButtonElement, hint: (label?: string) => void, play: () => void) {
  let down: PointerEvent | undefined
  let moved = false
  let over = false
  const clear = () => {
    down = undefined
    team.classList.remove('target', 'ready')
    card.classList.remove('dragging')
    card.style.translate = ''
    hint()
  }
  card.onpointerdown = e => {
    if (!e.isPrimary || e.button !== 0 || card.disabled) return
    down = e
    moved = over = false
    card.setPointerCapture(e.pointerId)
  }
  card.onpointermove = e => {
    if (!down || down.pointerId !== e.pointerId) return
    const dx = e.clientX - down.clientX
    const dy = e.clientY - down.clientY
    if (!moved && Math.hypot(dx, dy) < 8) return
    if (!moved) {
      moved = true
      card.getAnimations().forEach(animation => animation.cancel())
      team.classList.add('target')
      card.classList.add('dragging')
      if (settings.sound) rustle()
    }
    const rect = team.getBoundingClientRect()
    over = e.clientX >= rect.left - 10 && e.clientX <= rect.right + 10 &&
      e.clientY >= rect.top - 15 && e.clientY <= rect.bottom + 10
    card.style.translate = `${dx}px ${dy}px`
    team.classList.toggle('ready', over)
    hint(t(over ? 'drop' : 'drag'))
  }
  const cancel = () => {
    if (!down) return
    const origin = card.style.translate
    clear()
    if (origin && !reduced()) card.animate([{ translate: origin }, { translate: '0px 0px' }],
      { duration: 240, easing: 'cubic-bezier(.25,.85,.4,1.15)' })
  }
  card.onlostpointercapture = card.onpointercancel = cancel
  card.onpointerup = e => {
    if (!down || down.pointerId !== e.pointerId) return
    if (!moved) { down = undefined; return }
    if (!over) { cancel(); return }
    play()
    clear()
  }
  // Pointer capture also delivers a click after a cancelled drag.
  card.addEventListener('click', e => {
    if (moved && e.detail) e.stopImmediatePropagation()
  }, { capture: true })
}

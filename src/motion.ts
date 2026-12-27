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

const exchangeDelay = 185
const travel = 335
const pauseBeforeFlip = 50
const flip = 285
export const exchangeTime = exchangeDelay + travel + pauseBeforeFlip + flip

// Browsers flatten 3D in places (Firefox inside a button, any fading parent) and would then show
// a mirrored face. So the visible side is switched by hand when the card stands on edge, at `turn`.
function showSides(card: Element, timing: KeyframeAnimationOptions, turn: number, toFace: boolean) {
  const side = (name: string, before: number) => card.querySelector(name)!.animate(
    [{ opacity: before }, { opacity: before, offset: turn }, { opacity: 1 - before, offset: turn }, { opacity: 1 - before }], timing)
  side('.reverse', toFace ? 1 : 0)
  side('.face', toFace ? 0 : 1)
}

// All incoming cards land on their backs before the first one turns over.
export function dealCard(card: HTMLElement, deck: HTMLElement, index: number, count: number, delay = 0, swapped = false) {
  if (reduced()) return
  const start = deck.getBoundingClientRect()
  const end = card.parentElement!.getBoundingClientRect()
  const stagger = 75
  const pause = (count - index - 1) * stagger + pauseBeforeFlip + index * 52
  const duration = travel + pause + flip
  if (swapped) {
    delay = exchangeDelay
    card.classList.add('replacing')
  }
  card.inert = true
  const timing = { duration, delay: delay + index * stagger, fill: 'backwards', easing: 'linear' } as const
  showSides(card, timing, 1 - 140 / duration, true)
  const animation = card.animate([
    { transform: offset(start, end) + ` rotate(-5deg) rotateY(180deg) scale(${deck.offsetWidth / end.width})` },
    { transform: swapped ? 'translateY(-14%) rotate(7deg) rotateY(180deg)' : 'translateY(-5%) rotate(2deg) rotateY(180deg)', offset: travel * .72 / duration },
    { transform: 'rotateY(180deg)', offset: travel / duration },
    { transform: 'rotateY(180deg)', offset: (travel + pause) / duration },
    { transform: 'translateY(-4%) rotateY(90deg) scale(1.055)', offset: 1 - 140 / duration },
    { transform: 'rotateY(0)' }
  ], timing)
  animation.onfinish = animation.oncancel = () => {
    card.classList.remove('replacing')
    card.inert = false
  }
}

// Fly copies back to the pile so drawing or undoing immediately stays safe.
export function returnCards(deck: HTMLElement, single?: HTMLButtonElement) {
  if (reduced()) return
  const end = deck.getBoundingClientRect()
  const outgoing = single ? [single] : document.querySelectorAll<HTMLElement>('#hand .card:not(.leaving)')
  outgoing.forEach((card, index) => {
    const origin = card.classList.contains('dragging') ? card : card.parentElement!
    const from = origin.getBoundingClientRect()
    const ghost = document.createElement('div')
    ghost.className = single ? 'returning exchanging' : 'returning'
    ghost.setAttribute('aria-hidden', 'true')
    Object.assign(ghost.style, {
      left: from.left + 'px', top: from.top + 'px', width: from.width + 'px', height: from.height + 'px'
    })
    const copy = document.createElement('div')
    copy.className = card.className + ' leaving'
    copy.classList.remove('dragging', 'selected')
    copy.dataset.suit = card.dataset.suit
    copy.innerHTML = card.innerHTML
    ghost.append(copy)
    document.body.append(ghost)
    const back = offset(end, from) + ` rotate(-4deg) rotateY(180deg) scale(${deck.offsetWidth / from.width})`
    const frames: Keyframe[] = [{ transform: 'rotateY(0)' }]
    if (single) {
      const halfway = new DOMRect((from.x + end.x) / 2, (from.y + end.y) / 2 + from.height * .18,
        (from.width + end.width) / 2, (from.height + end.height) / 2)
      frames.push(
        { transform: offset(halfway, from) + ' rotate(-12deg) rotateY(105deg) scale(.83)', offset: .46 },
        { transform: back + ' translateY(9%)', offset: .83 }
      )
    }
    frames.push({ transform: back })
    const timing = { duration: single ? 510 : 350, delay: index * 40, easing: 'ease-in-out', fill: 'both' } as const
    if (single) ghost.animate([{ opacity: 1 }, { opacity: 1, offset: .83 }, { opacity: 0 }], timing)
    showSides(copy, timing, single ? .4 : .5, false)
    copy.animate(frames, timing).onfinish = () => ghost.remove()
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

// A short word rises from the counter it concerns, then fades. The message line carries the detail.
// It lives on the body because the counters are redrawn by the next deal.
export function toast(target: HTMLElement, text: string, good = false) {
  const note = document.createElement('span')
  note.className = good ? 'toast good' : 'toast'
  note.textContent = text
  note.setAttribute('aria-hidden', 'true')
  const box = target.getBoundingClientRect()
  Object.assign(note.style, { left: box.left + box.width / 2 + 'px', top: box.top + 'px' })
  document.querySelector('.toast')?.remove()
  document.body.append(note)
  const still = reduced()
  note.animate([
    { opacity: still ? 1 : 0, translate: still ? '0 -30%' : '0 40%' },
    { opacity: 1, translate: '0 -30%', offset: .18 },
    { opacity: 1, translate: still ? '0 -30%' : '0 -55%', offset: .75 },
    { opacity: 0, translate: still ? '0 -30%' : '0 -90%' }
  ], { duration: 1400, easing: 'ease-out' }).onfinish = () => note.remove()
}

export function react(target: HTMLElement, negative = false) {
  if (reduced()) return
  const peak = negative ? 'translateX(-4px) rotate(-5deg)' : 'translateY(-4px) scale(1.14)'
  target.animate([{ transform: 'none' }, { transform: peak }, { transform: 'none' }],
    { duration: 360, delay: 145, easing: 'ease-out' })
}

export function draggable(card: HTMLButtonElement, hint: (label?: string) => void, play: () => void, pile: () => HTMLElement | undefined) {
  let target = team
  let down: PointerEvent | undefined
  let moved = false
  let over = false
  const clear = () => {
    down = undefined
    target.classList.remove('target', 'ready')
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
      target = pile() ?? team
      target.classList.add('target')
      card.classList.add('dragging')
      if (settings.sound) rustle()
    }
    const rect = target.getBoundingClientRect()
    over = e.clientX >= rect.left - 10 && e.clientX <= rect.right + 10 &&
      e.clientY >= rect.top - 15 && e.clientY <= rect.bottom + 10
    card.style.translate = `${dx}px ${dy}px`
    target.classList.toggle('ready', over)
    hint(t(target === team ? (over ? 'drop' : 'drag') : (over ? 'dropSwap' : 'dragSwap')))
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

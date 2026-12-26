import '@fontsource/alegreya/latin-600.css'
import '@fontsource/alegreya/latin-700.css'
import '@fontsource/open-sans/latin-600.css'
import '@fontsource/open-sans/latin-700.css'
import './style.css'
import { applyStrings } from '@travellingkorrigan/kit/i18n'
import { setupUpdates } from '@travellingkorrigan/kit/updates'
import { registerSW } from 'virtual:pwa-register'
import {
  cards, classes, deal, type Hero, move, phase, remaining, replay, stage, power, score,
  visible, stages, canFlee, canBlock, type Action, type Game, type Save
} from './game.ts'
import { cardButton, nameOf, rankOf } from './card.ts'
import { tutorial } from './tutorial.ts'
import { faces, previewFight } from './faces.ts'
import { icon, triskel } from './icons.ts'
import { chime, rustle } from './audio.ts'
import { burnCard, burnTime } from './banish.ts'
import { paintTargets, previewEffect } from './relics.ts'
import { i18n, reduced, settings, store, t } from './preferences.ts'
import { dialog, help, modal } from './dialogs.ts'
import { collect, dealCard, draggable, react, returnCards, setScene } from './motion.ts'

const $ = <T extends HTMLElement = HTMLElement>(selector: string) => document.querySelector<T>(selector)!
const deck = $<HTMLButtonElement>('#deck')
const undo = $<HTMLButtonElement>('#undo')
const flee = $<HTMLButtonElement>('#flee')
const guard = $<HTMLButtonElement>('#guard')
const instruction = $('#instruction')
const message = $('#message')
const slots = Array.from({ length: 4 }, () => {
  const slot = document.createElement('div')
  slot.className = 'slot'
  $('#hand').append(slot)
  return slot
})
const key = 'game-v2'
let save: Save
let game: Game
let chosen: Hero | undefined
let drawTimer: number | undefined
let result = ''
let feedback = ''
let selected: string | undefined
let insteadOf: string | undefined
let bare = false
function describe(before: Game, after: Game, action: Action) {
  if (action === 'draw' || action === 'flee') return ''
  if (action === 'dodge') return t('armed')
  const delta = after.life - before.life
  const life = t('lifeDelta', { n: delta > 0 ? '+' + delta : String(delta) })
  if (action === 'heal') return life
  const c = cards[action.card]
  if (c.kind === 'weapon') return t('equip', { n: power(after) })
  if (c.kind === 'relic') return t(previewEffect(before, action.card) ?? c.effect!)
  if (c.kind === 'heal') return !before.role.canHeal ? t('noHealing') :
    before.healed ? t('discard') : delta ? life : t('maximum')
  if (before.weapon && !after.weapon) return t('broken')
  if (before.banish) return t('banished')
  if (before.dodge === 'armed') return t('evaded')
  const combat = after.limit !== before.limit ? t('blocked', { n: after.limit }) : t('bare')
  return [combat, life, after.life <= 0 ? t('halt') : ''].filter(Boolean).join(' · ')
}

function choose(id: string) {
  return { card: id, bare: bare && canBlock(game, cards[id]), insteadOf }
}
function swapping() {
  return game.exchange && visible(game).length > 1
}
function showPreview(id?: string) {
  const current = id ?? selected
  const action = current && (!swapping() || (insteadOf && insteadOf !== current)) ? choose(current) : null
  const next = action ? move(game, action) : game
  const meter = $('#life')
  const diff = next.life - game.life
  meter.classList.toggle('gain', diff > 0)
  meter.classList.toggle('cost', diff < 0)
  meter.dataset.delta = diff > 0 ? '+' + diff : String(diff)
  previewFight(!!current && cards[current].kind === 'monster' && phase(game) === 'play')
  paintTargets(game, current, insteadOf)
  message.textContent = action ? describe(game, next, action) :
    current && current === insteadOf ? t('unpin') : feedback
}

function play(action: Action) {
  const next = move(game, action)
  if (next === game) return
  const keyboard = document.activeElement?.matches('button:focus-visible, #instruction:focus')
  const old = game
  const burned = typeof action === 'object' && old.banish && cards[action.card].kind === 'monster'
  const burning = !reduced() && (burned || !!document.querySelector('.flames'))
  feedback = describe(old, next, action)
  if (action === 'flee') {
    returnCards(deck)
    slots.forEach(slot => slot.replaceChildren())
  }
  if (typeof action === 'object') {
    const kind = cards[action.card].kind
    const target = old.dodge !== next.dodge ? '#hero' :
      kind === 'weapon' || old.limit !== next.limit ? '#guard' : kind === 'relic' ? '#role' : '#life'
    const button = $<HTMLButtonElement>(`#hand [data-id="${action.card}"]`)
    if (burned) burnCard(button)
    else collect(button, $(target))
    if (action.insteadOf) {
      const kept = $(`#hand [data-id="${action.insteadOf}"]`)
      react(kept)
      feedback = t('swapResult', { kept: nameOf(action.insteadOf), played: nameOf(action.card) })
    }
    if (cards[action.card].effect === 'retreat') returnCards(deck)
    insteadOf = undefined
    if (kind === 'monster' || kind === 'weapon') bare = false
  }
  if (action !== 'draw') {
    const diff = next.life - old.life
    result = burned ? t('banishedShort') : diff ? t('points', { n: diff > 0 ? '+' + diff : diff }) :
      old.weapon && !next.weapon ? t('broken') :
      typeof action === 'object' && cards[action.card].kind === 'heal' ? feedback : ''
  }
  save.actions.push(action)
  game = next
  const relic = typeof action === 'object' ? cards[action.card].kind === 'relic' :
    (action === 'draw' || action === 'flee') &&
      visible(game).some(id => id !== game.kept && cards[id].kind === 'relic')
  faces(game, game.life < old.life ? 'hurt' : game.life > old.life ? 'smile' : relic ? 'surprise' : undefined)
  render(old, action === 'flee', burning)
  const mode = phase(game)
  if (mode === 'won' || mode === 'lost') {
    if (burning) drawTimer = window.setTimeout(() => {
      if (game === next && !dialog.open && !$('#location').closest('[hidden]')) endGame(mode)
    }, burnTime + 40)
    else endGame(mode)
  } else if (keyboard && !dialog.open) {
    if (mode === 'draw') instruction.focus({ preventScroll: true })
    else focusCard()
  }
  if (settings.sound) {
    if (action === 'draw' || action === 'flee') rustle(visible(game).length)
    else if (mode === 'won') chime([392, 494, 587, 784])
    else if (burned) { rustle(2); chime([659, 494, 330]) }
    else if (game.life < old.life) chime([220, 147])
    else if (relic || game.life > old.life || typeof action === 'string') chime([494, 659])
    else rustle()
  }
}

function focusCard() {
  const target = $<HTMLButtonElement>('#hand .card:enabled')
  if (!target.inert) return target.focus({ preventScroll: true })
  const previous = document.activeElement
  target.getAnimations()[0]?.addEventListener('finish', () => {
    if (target.isConnected && !dialog.open && document.activeElement === previous)
      target.focus({ preventScroll: true })
  }, { once: true })
}

function pick(id: string) {
  if (swapping() && (!insteadOf || insteadOf === id)) {
    insteadOf = insteadOf ? undefined : id
    render(game)
    return
  }
  play(choose(id))
}

function makeCard(id: string, position: number) {
  const button = cardButton(id)
  button.dataset.id = id
  const preview = () => {
    if (!button.disabled && !button.classList.contains('dragging')) showPreview(id)
  }
  button.onfocus = preview
  button.onblur = () => showPreview()
  button.onpointerenter = e => { if (e.pointerType === 'mouse') preview() }
  button.onpointerleave = () => { if (!button.classList.contains('dragging')) showPreview() }
  button.onclick = event => {
    const touch = event.pointerType === 'touch' || (event.detail && matchMedia('(hover: none)').matches)
    if (swapping() && (!insteadOf || insteadOf === id)) { pick(id); return }
    if (touch && selected !== id) {
      selected = id
      $('.table').querySelector('.selected')?.classList.remove('selected')
      button.classList.add('selected')
      const verb = game.banish && cards[id].kind === 'monster' ? 'burn' : 'play'
      promptButton(t(verb) + ' · ' + nameOf(id), () => pick(id))
      showPreview(id)
    } else pick(id)
  }
  button.onkeydown = e => {
    if (!['ArrowLeft', 'ArrowRight', 'ArrowDown', 'ArrowUp'].includes(e.key)) return
    e.preventDefault()
    const vertical = e.key === 'ArrowUp' || e.key === 'ArrowDown'
    const step = (e.key === 'ArrowUp' || e.key === 'ArrowLeft' ? -1 : 1)
    const stride = vertical && matchMedia('(orientation: portrait)').matches ? 2 : 1
    for (const distance of [stride, 1, 2, 3]) {
      const other = slots[(position + step * distance + 4) % 4].querySelector<HTMLElement>('.card:enabled')
      if (other) { other.focus(); break }
    }
  }
  draggable(button, label => {
    if (label) {
      instruction.textContent = label
      showPreview(id)
    } else {
      renderPrompt()
      showPreview()
    }
  }, () => pick(id))
  return button
}

function renderHand(old?: Game, fled = false) {
  const mode = phase(game)
  const incoming = visible(game).filter(id => fled || !old || !old.hand.includes(id))
  let index = 0
  game.hand.forEach((id, i) => {
    const slot = slots[i]
    if (id === null) {
      if (!slot.querySelector('.leaving')) slot.replaceChildren()
      return
    }
    const existing = slot.querySelector<HTMLButtonElement>(`[data-id="${id}"]:not(.leaving)`)
    const button = existing ?? makeCard(id, i)
    const held = mode === 'draw' || game.kept === id
    button.classList.toggle('held', held)
    if (swapping()) button.setAttribute('aria-pressed', String(insteadOf === id))
    else button.removeAttribute('aria-pressed')
    button.classList.remove('selected')
    button.disabled = mode !== 'play'
    const { rank, kind, value, suit } = cards[id]
    const label = [rankOf(rank), t(suit), nameOf(id), t(kind), value]
    if (held) label.push(t('keep'))
    if (!button.disabled) {
      if (swapping() && (!insteadOf || insteadOf === id)) label.push(t(insteadOf ? 'unpin' : 'setAside'))
      else label.push(describe(game, move(game, choose(id)), choose(id)))
    }
    button.setAttribute('aria-label', label.filter(Boolean).join(', '))
    if (!existing) {
      slot.replaceChildren(button)
      if (incoming.includes(id)) dealCard(button, deck, index++, incoming.length, fled ? 310 : 0)
    }
  })
}

function promptButton(label: string, handler: () => void) {
  const button = document.createElement('button')
  button.className = 'primary'
  button.textContent = label
  button.onclick = handler
  instruction.replaceChildren(button)
}

function renderPrompt() {
  const mode = phase(game)
  if (mode === 'draw') {
    instruction.textContent = t('next') + '…'
    const held = visible(game)[0]
    feedback = held ? t('keep') + ' · ' + nameOf(held) : t('retreat')
  } else if (mode === 'lost' || mode === 'won') {
    promptButton(t('replay'), selectHero)
    feedback = t(mode) + ' · ' + t('score', { n: score(game) })
  } else if (selected !== undefined) {
    const id = selected
    promptButton(t('play') + ' · ' + nameOf(id), () => pick(id))
  } else if (swapping()) {
    instruction.textContent = t(insteadOf ? 'replace' : 'setAside')
    feedback = insteadOf ? t('staysNamed', { name: nameOf(insteadOf) }) : t('swapHint')
  } else if (game.banish || game.boost || game.exchange) {
    const monsters = visible(game).some(id => cards[id].kind === 'monster')
    const heals = visible(game).some(id => cards[id].kind === 'heal')
    const fire = game.banish && monsters
    const heal = game.boost && game.role.canHeal && !game.healed && heals
    instruction.textContent = t(fire && heal ? 'twoTargets' : fire ? 'pickMonster' : heal ? 'pickHeal' : 'noTarget')
    feedback = t(fire && heal ? 'lastChoice' : fire ? 'banishHint' : heal ? 'boost' :
      game.exchange ? 'noSwap' : !game.role.canHeal && game.boost ? 'noHealing' : 'continueRound')
  } else {
    const n = Math.max(1, visible(game).length - 1)
    instruction.innerHTML = '<span class="diamonds" aria-hidden="true">' +
      [3, 2, 1].map(i => i > n ? '<i class="lit"></i>' : '<i></i>').join('') +
      '</span>' + t(game.deck.length ? 'choose' + n : 'last')
    if (!feedback) feedback = t(game.deck.length ? 'carry' : 'lastHint')
  }
}

function render(old?: Game, fled = false, burning = false) {
  selected = undefined
  window.clearTimeout(drawTimer)
  if (phase(game) === 'draw') drawTimer = window.setTimeout(() => play('draw'), burning ? burnTime + 40 : 440)
  store.set(key, save)
  const mode = phase(game)
  const place = stage(game)
  const role = game.role
  const ready = mode === 'play'
  setScene(place)
  $('#step').textContent = t('stage', { n: mode === 'won' ? 0 : remaining(game) })
  $('#location h1').textContent = t(stages[place])
  $('#role').innerHTML = `<img alt="" src="./${role.art.badge}">${role.name[i18n.getLang()]}`
  $('#role').title = role.description[i18n.getLang()]
  flee.disabled = !canFlee(game) || !ready
  flee.title = t(flee.disabled ? 'noFlee' : 'fleeHint')
  undo.disabled = !save.actions.length
  deck.disabled = mode !== 'draw' || burning
  deck.classList.toggle('empty', !game.deck.length)
  const count = t('count', { n: game.deck.length })
  $('#count').innerHTML = icon('cards') + count
  deck.setAttribute('aria-label', [t('deck'), count, mode === 'draw' ? t('next') : ''].join(' '))
  renderHand(old, fled)
  renderPrompt()
  $('#life').innerHTML = icon('heart') + `<span><small>${t('life')}</small><b>${game.life}<em> / ${role.maxHealth}</em></b></span>`
  guard.disabled = !game.weapon || !ready || game.limit < 2
  guard.setAttribute('aria-pressed', String(bare))
  guard.title = game.weapon ? nameOf(game.weapon) + ' · ' + t('toggle') : t('bare')
  guard.innerHTML = (game.weapon ? `<img alt="" src="./${cards[game.weapon].art}">` : icon('shield')) +
    `<span><small>${t(!game.weapon || bare ? 'bare' : 'weapon')}${guard.disabled ? '' : ' ↔'}</small>
    <b>${power(game)}${game.weapon ? `<em> · ≤${game.limit}</em>` : ''}</b></span>`
  if (old && old.life !== game.life) react($('#life'), old.life > game.life)
  if (old && (old.weapon !== game.weapon || old.limit !== game.limit)) react(guard)
  const hero = $<HTMLButtonElement>('#hero')
  const dodges = game.hero === 'korrigan'
  hero.disabled = !ready || (dodges ? game.dodge !== 'ready' : !game.heal || game.life === role.maxHealth)
  hero.classList.toggle('armed', dodges && game.dodge === 'armed')
  $('#hero b').textContent = t(dodges ? 'traveller' : 'herbalist')
  $('#hero small').textContent = dodges ? t({ ready: 'evade', armed: 'active', spent: 'spent' }[game.dodge])
    : t(!role.canHeal ? 'forbidden' : !game.heal ? 'spent' : game.life === role.maxHealth ? 'full' : 'tea')
  $('#result').textContent = result || t(!role.canHeal ? 'noHealing' : game.healed ? 'used' : 'available')
  $('#result').classList.toggle('restored', result.startsWith('+'))
  showPreview()
}

function endGame(mode: 'won' | 'lost') {
  modal(mode, `<img class="ending" src="./art/${mode}.webp" alt="">
    <div class="final-hero"><img alt="" src="${$('#hero img').getAttribute('src')}"></div>
    <p>${t(mode + 'Body', { n: game.life, bonus: Math.abs(score(game) - game.life) })}</p>
    <h2>${t('score', { n: score(game) })}</h2>
    <button id="back">${icon('undo')} ${t('undo')}</button>`, 'replay', selectHero)
  $('#back').onclick = () => { dialog.close(); undo.click() }
}

function screen(view: 'home' | 'choosing' | 'playing') {
  document.body.className = view
  $('#welcome').hidden = view !== 'home'
  $('#choose').hidden = view !== 'choosing'
  $('main').hidden = view !== 'playing'
  undo.hidden = $('#restart').hidden = view !== 'playing'
}

function selectHero() {
  chosen = undefined
  screen('choosing')
  $('#choose h1').textContent = t('chooseHero')
  $('#classes').innerHTML = (['korrigan', 'korrigane'] as const).map(hero => {
    const dodge = hero === 'korrigan'
    return `<button data-hero="${hero}">
      <span><img src="./${classes[0].art[hero]}" alt=""></span>
      <b>${t(dodge ? 'traveller' : 'herbalist')}</b>
      <small>${t(dodge ? 'dodgeHint' : 'healHint')}</small></button>`
  }).join('')
  for (const button of document.querySelectorAll<HTMLButtonElement>('[data-hero]'))
    button.onclick = () => selectClass(button.dataset.hero as Hero)
  $('#cancel').onclick = () => {
    screen(game ? 'playing' : 'home')
    refresh()
  }
  if (!dialog.open) $('[data-hero]').focus({ preventScroll: true })
}

function selectClass(hero: Hero) {
  chosen = hero
  $('#choose h1').textContent = t('chooseRole')
  const lang = i18n.getLang()
  $('#classes').innerHTML = classes.map(c => `<button data-role="${c.id}">
    <span><img src="./${c.art[hero]}" alt=""></span>
    <b>${c.name[lang]} <em>♥ ${c.maxHealth}</em></b>
    <small>${c.description[lang]}</small></button>`).join('')
  for (const button of document.querySelectorAll<HTMLButtonElement>('[data-role]')) {
    button.onclick = event => {
      save = { hero, role: button.dataset.role!, order: deal(), actions: [] }
      game = replay(save)
      screen('playing')
      refresh(true)
      if (!event.detail) focusCard()
      if (settings.sound) rustle(4)
    }
  }
  $('#cancel').onclick = selectHero
  if (!dialog.open) $('[data-role]').focus({ preventScroll: true })
}

function soundIcon() {
  const button = $('#sound')
  button.innerHTML = icon(settings.sound ? 'sound' : 'silent')
  button.title = t(settings.sound ? 'soundOff' : 'soundOn')
  button.setAttribute('aria-label', button.title)
}

function refresh(initial = false) {
  document.documentElement.lang = i18n.getLang()
  document.documentElement.classList.toggle('reduce', settings.reduce)
  applyStrings(t)
  soundIcon()
  if (document.body.className === 'choosing') return chosen ? selectClass(chosen) : selectHero()
  if (!game) return
  result = ''
  slots.forEach(slot => slot.replaceChildren())
  feedback = ''
  insteadOf = undefined
  bare = false
  faces(game, undefined, true)
  render(initial ? undefined : game)
}

$('#triskel').innerHTML = triskel
for (const name of ['help', 'restart', 'undo', 'close'] as const) $('#' + name).innerHTML = icon(name)
$('#sound').onclick = () => {
  settings.sound = !settings.sound
  store.set('sound', settings.sound)
  soundIcon()
  if (settings.sound) chime([494, 659])
}
undo.onclick = () => {
  document.querySelectorAll('.returning, .flames').forEach(el => el.remove())
  const old = game
  if (save.actions.at(-1) === 'draw') save.actions.pop()
  save.actions.pop()
  game = replay(save)
  result = ''
  insteadOf = undefined
  bare = false
  feedback = t('undone')
  faces(game, undefined, true)
  render(old)
}
deck.onclick = () => play('draw')
flee.onclick = () => play('flee')
guard.onclick = () => {
  bare = !bare
  feedback = t(bare ? 'bare' : 'weapon')
  render(game)
}
document.addEventListener('keydown', event => {
  if (event.key === 'Escape' && !dialog.open && insteadOf && document.body.classList.contains('playing')) {
    insteadOf = undefined
    render(game)
  }
})
$('#start').onclick = selectHero
$('#restart').onclick = () => modal('restart', '<p>' + t('resetBody') + '</p>', 'resetButton', selectHero)
$('#hero').onclick = () => {
  const power = game.hero === 'korrigan' ? 'dodge' : 'heal'
  const body = t(power + 'Body', { from: game.life, to: Math.min(game.role.maxHealth, game.life + 3) })
  modal(power + 'Title', `<img class="power" src="./art/${power}.webp" alt=""><p>${body}</p>`,
    power + 'Button', () => play(power))
}
$('#help').onclick = () => help(refresh)
document.addEventListener('click', event => {
  if (event.target instanceof Element && event.target.closest('[data-tutorial]')) tutorial()
})
function launch() {
  const saved = store.get<Save>(key)
  if (saved) {
    try {
      game = replay(saved)
      save = saved
    } catch {
      // Invalid saves never overwrite language or accessibility preferences.
    }
  }
  screen(game ? 'playing' : 'home')
  refresh(true)
  if (!game) return
  const mode = phase(game)
  if (mode === 'won' || mode === 'lost') endGame(mode)
}
launch()
setupUpdates({ registerSW })

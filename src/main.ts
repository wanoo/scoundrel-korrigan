import '@fontsource/alegreya/latin-600.css'
import '@fontsource/alegreya/latin-700.css'
import '@fontsource/open-sans/latin-600.css'
import '@fontsource/open-sans/latin-700.css'
import './style.css'
import { applyStrings } from '@travellingkorrigan/kit/i18n'
import { setupUpdates } from '@travellingkorrigan/kit/updates'
import { registerSW } from 'virtual:pwa-register'
import {
  cards, classes, deal, hiddenCards, move, phase, remaining, replay, stage, power, score,
  visible, stages, canFlee, canBlock, type Action, type Game, type Save
} from './game.ts'
import { faces, previewFight } from './faces.ts'
import { icon, triskel } from './icons.ts'
import { chime, rustle } from './audio.ts'
import { i18n, settings, store, t } from './preferences.ts'
import { dialog, help, modal } from './dialogs.ts'
import { collect, dealCard, draggable, flipCard, react, returnCards, setScene } from './motion.ts'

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
let hidden = new Set<string>()
let feedback = ''
let selected: string | undefined
let insteadOf: string | undefined
let bare = false
const suits: Record<string, string> = { spades: '♠', clubs: '♣', hearts: '♥', diamonds: '♦' }
const nameOf = (id: string) => cards[id].name[i18n.getLang()]
const rankOf = (rank: string) => i18n.getLang() === 'fr' ? ({ J: 'V', Q: 'D', K: 'R' }[rank] ?? rank) : rank

function describe(before: Game, after: Game, action: Action) {
  if (action === 'draw' || action === 'flee') return ''
  if (action === 'dodge') return t('armed')
  const delta = after.life - before.life
  const life = t('lifeDelta', { n: delta > 0 ? '+' + delta : String(delta) })
  if (action === 'heal') return life
  const c = cards[action.card]
  if (c.kind === 'weapon') return t('equip', { n: power(after) })
  if (c.kind === 'relic') return t(c.effect!)
  if (c.kind === 'heal') return !before.role.canHeal || before.healed ? t('discard') :
    delta ? life : t('maximum')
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
  previewFight(!!current && cards[current].kind === 'monster' && !hidden.size && phase(game) === 'play')
  message.textContent = action ? describe(game, next, action) : feedback
}

function play(action: Action) {
  const next = move(game, action)
  if (next === game || hidden.size) return
  const keyboard = document.activeElement?.matches('button:focus-visible')
  const old = game
  feedback = describe(old, next, action)
  if (action === 'draw' || action === 'flee') {
    if (!settings.autoFlip && phase(next) === 'play')
      hidden = new Set(visible(next).filter(id => id !== next.kept))
    if (action === 'flee') {
      returnCards(deck)
      slots.forEach(slot => slot.replaceChildren())
    }
  }
  if (typeof action === 'object') {
    const kind = cards[action.card].kind
    const target = old.dodge !== next.dodge ? '#dodge' :
      kind === 'weapon' || old.limit !== next.limit ? '#guard' : kind === 'relic' ? '#role' : '#life'
    collect($<HTMLButtonElement>(`[data-id="${action.card}"]`), $(target))
    if (cards[action.card].effect === 'retreat') returnCards(deck)
    insteadOf = undefined
    if (kind === 'monster' || kind === 'weapon') bare = false
  }
  save.actions.push(action)
  game = next
  const relic = typeof action === 'object' ? cards[action.card].kind === 'relic' :
    (action === 'draw' || action === 'flee') && !hidden.size &&
      visible(game).some(id => id !== game.kept && cards[id].kind === 'relic')
  faces(game, game.life < old.life ? 'hurt' : game.life > old.life ? 'smile' : relic ? 'surprise' : undefined)
  render(old, action === 'flee')
  const mode = phase(game)
  if (mode === 'won' || mode === 'lost') endGame(mode)
  if (keyboard && !dialog.open) {
    const target = mode === 'draw' ? '#instruction button' : '.card:enabled'
    $(target).focus({ preventScroll: true })
  }
  if (settings.sound) {
    if (action === 'draw' || action === 'flee') rustle(visible(game).length)
    else if (mode === 'won') chime([392, 494, 587, 784])
    else if (game.life < old.life) chime([220, 147])
    else if (relic || game.life > old.life || typeof action === 'string') chime([494, 659])
    else rustle()
  }
}

function pick(id: string) {
  if (swapping() && (!insteadOf || insteadOf === id)) {
    insteadOf = insteadOf ? undefined : id
    render(game)
    return
  }
  play(choose(id))
}

function reveal(ids: string[]) {
  const keyboard = document.activeElement?.matches('button:focus-visible')
  ids.forEach(id => hidden.delete(id))
  feedback = ''
  if (ids.some(id => cards[id].kind === 'relic')) faces(game, 'surprise')
  render(game)
  ids.forEach((id, i) => flipCard($(`[data-id="${id}"]`), i))
  if (settings.sound) rustle(ids.length)
  if (keyboard) $('.card:enabled').focus({ preventScroll: true })
}

function makeCard(id: string, position: number) {
  const { kind, art, value, rank, suit, effect } = cards[id]
  const button = document.createElement('button')
  button.className = 'card ' + kind
  button.dataset.id = id
  button.innerHTML = `<span class="face">
    <span class="rank">${rankOf(rank)}</span><span class="suit">${suits[suit]}</span>
    <img alt="" src="./${art}" draggable="false">
    <strong>${nameOf(id)}</strong><small>${effect ? t(effect + 'Label') : t(kind)}${kind === 'monster' && value! > 10 ? ' · ' + value : ''}</small>
    <span class="kept">${t('kept')}</span>
    </span><span class="reverse"></span>`
  const preview = () => {
    if (!button.disabled && !hidden.size && !button.classList.contains('dragging')) showPreview(id)
  }
  button.onfocus = preview
  button.onblur = () => showPreview()
  button.onpointerenter = e => { if (e.pointerType === 'mouse') preview() }
  button.onpointerleave = () => { if (!button.classList.contains('dragging')) showPreview() }
  button.onclick = event => {
    if (hidden.has(id)) { reveal([id]); return }
    const touch = event.pointerType === 'touch' || (event.detail && matchMedia('(hover: none)').matches)
    if (touch && selected !== id) {
      selected = id
      $('.table').querySelector('.selected')?.classList.remove('selected')
      button.classList.add('selected')
      const verb = swapping() && !insteadOf ? 'setAside' : insteadOf === id ? 'cancel' : 'play'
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
  let index = 0
  game.hand.forEach((id, i) => {
    const slot = slots[i]
    if (id === null) {
      if (!slot.querySelector('.leaving')) slot.replaceChildren()
      return
    }
    const existing = slot.querySelector<HTMLButtonElement>(`[data-id="${id}"]:not(.leaving)`)
    const button = existing ?? makeCard(id, i)
    const down = hidden.has(id)
    const held = mode === 'draw' || game.kept === id
    button.classList.toggle('held', held)
    button.classList.toggle('face-down', down)
    button.classList.toggle('substitute', insteadOf === id)
    button.classList.remove('selected')
    button.disabled = mode !== 'play' || (hidden.size > 0 && !down)
    const { rank, kind, value, suit } = cards[id]
    const label = [rankOf(rank), t(suit), nameOf(id), t(kind), value]
    if (held) label.push(t('keep'))
    if (!button.disabled && !down) {
      if (swapping() && (!insteadOf || insteadOf === id)) label.push(t(insteadOf ? 'cancel' : 'setAside'))
      else label.push(describe(game, move(game, choose(id)), choose(id)))
    }
    button.setAttribute('aria-label', down ? t('flip', { n: i + 1 }) : label.filter(Boolean).join(', '))
    if (!existing) {
      slot.replaceChildren(button)
      if (fled || !old || !old.hand.includes(id)) dealCard(button, deck, index++, down, fled ? 310 : 0)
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
  if (hidden.size) {
    promptButton(t(hidden.size === 1 ? 'flipLast' : 'flipAll'), () => reveal([...hidden]))
    feedback = t('revealHint')
  } else if (mode === 'draw') {
    promptButton(t('next'), () => play('draw'))
    instruction.firstElementChild!.insertAdjacentHTML('beforeend', icon('arrow'))
    const held = visible(game)[0]
    feedback = held ? t('keep') + ' · ' + nameOf(held) : t('retreat')
  } else if (mode === 'lost' || mode === 'won') {
    promptButton(t('replay'), selectClass)
    feedback = t(mode) + ' · ' + t('score', { n: score(game) })
  } else if (selected !== undefined) {
    const id = selected
    promptButton(t('play') + ' · ' + nameOf(id), () => pick(id))
  } else if (swapping()) {
    instruction.textContent = t(insteadOf ? 'replace' : 'setAside')
    feedback = insteadOf ? t('keep') + ' · ' + nameOf(insteadOf) : t('exchange')
  } else {
    const n = Math.max(1, visible(game).length - 1)
    instruction.innerHTML = '<span class="diamonds" aria-hidden="true">' +
      [3, 2, 1].map(i => i > n ? '<i class="lit"></i>' : '<i></i>').join('') +
      '</span>' + t(game.deck.length ? 'choose' + n : 'last')
    if (!feedback) feedback = t(game.deck.length ? 'carry' : 'lastHint')
  }
}

function render(old?: Game, fled = false) {
  selected = undefined
  save.hidden = [...hidden]
  store.set(key, save)
  const mode = phase(game)
  const place = stage(game)
  const role = game.role
  const ready = mode === 'play' && !hidden.size
  setScene(place)
  $('#step').textContent = t('stage', { n: mode === 'won' ? 0 : remaining(game) })
  $('#location h1').textContent = t(stages[place])
  $('#role').innerHTML = `<img alt="" src="./${role.art.badge}">${role.name[i18n.getLang()]}`
  $('#role').title = role.description[i18n.getLang()]
  $('#effects').textContent = mode === 'play' ? [
    game.banish && t('banishLabel'), game.boost && t('boostLabel'),
    game.healed && t('used'), game.exchange && t('exchangeLabel')
  ].filter(Boolean).join(' · ') : ''
  flee.disabled = !canFlee(game) || !ready
  flee.title = t(flee.disabled ? 'noFlee' : 'fleeHint')
  undo.disabled = !save.actions.length
  deck.disabled = mode !== 'draw'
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
  const dodge = $<HTMLButtonElement>('#dodge')
  const heal = $<HTMLButtonElement>('#heal')
  dodge.disabled = game.dodge !== 'ready' || !ready
  heal.disabled = !game.heal || game.life === role.maxHealth || !ready
  dodge.classList.toggle('armed', game.dodge === 'armed')
  $('#dodge small').textContent = t({ ready: 'evade', armed: 'active', spent: 'spent' }[game.dodge])
  $('#heal small').textContent = t(!role.canHeal ? 'forbidden' : !game.heal ? 'spent' : game.life === role.maxHealth ? 'full' : 'tea')
  showPreview()
}

function endGame(mode: 'won' | 'lost') {
  modal(mode, `<img class="ending" src="./art/${mode}.webp" alt="">
    <div class="final-pair">${Array.from(document.querySelectorAll<HTMLImageElement>('.hero img'),
      img => `<img alt="" src="${img.getAttribute('src')}">`).join('')}</div>
    <p>${t(mode + 'Body', { n: game.life, bonus: Math.abs(score(game) - game.life) })}</p>
    <h2>${t('score', { n: score(game) })}</h2>
    <button id="back">${icon('undo')} ${t('undo')}</button>`, 'replay', selectClass)
  $('#back').onclick = () => { dialog.close(); undo.click() }
}

function screen(view: 'home' | 'choosing' | 'playing') {
  document.body.className = view
  $('#welcome').hidden = view !== 'home'
  $('#choose').hidden = view !== 'choosing'
  $('main').hidden = view !== 'playing'
  undo.hidden = $('#restart').hidden = view !== 'playing'
}

function selectClass() {
  screen('choosing')
  const lang = i18n.getLang()
  $('#classes').innerHTML = classes.map(c => `<button data-role="${c.id}">
    <span><img src="./${c.art.korrigan}" alt=""><img src="./${c.art.korrigane}" alt=""></span>
    <b>${c.name[lang]} <em>♥ ${c.maxHealth}</em></b>
    <small>${c.description[lang]}</small></button>`).join('')
  for (const button of document.querySelectorAll<HTMLButtonElement>('[data-role]')) {
    button.onclick = () => {
      save = { role: button.dataset.role!, order: deal(), actions: [] }
      game = replay(save)
      hidden.clear()
      screen('playing')
      refresh(true)
      if (settings.sound) rustle(4)
    }
  }
  $('#cancel').onclick = () => {
    screen(game ? 'playing' : 'home')
    refresh()
  }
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
  if (document.body.className === 'choosing') return selectClass()
  if (!game) return
  if (settings.autoFlip) hidden.clear()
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
  document.querySelectorAll('.returning').forEach(el => el.remove())
  const old = game
  save.actions.pop()
  game = replay(save)
  hidden.clear()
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
$('#start').onclick = selectClass
$('#restart').onclick = () => modal('restart', '<p>' + t('resetBody') + '</p>', 'resetButton', selectClass)
$('#dodge').onclick = () => modal('dodgeTitle', '<img class="power" src="./art/dodge.webp" alt=""><p>' + t('dodgeBody') + '</p>', 'dodgeButton', () => play('dodge'))
$('#heal').onclick = () => modal('healTitle',
  '<img class="power" src="./art/heal.webp" alt=""><p>' + t('healBody', { from: game.life, to: Math.min(game.role.maxHealth, game.life + 3) }) + '</p>',
  'healButton', () => play('heal'))
$('#help').onclick = () => help(refresh)
function launch() {
  const saved = store.get<Save>(key)
  if (saved) {
    try {
      game = replay(saved)
      save = saved
      hidden = hiddenCards(game, save, settings.autoFlip)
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

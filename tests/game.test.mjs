import { test } from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync, readdirSync, existsSync } from 'node:fs'
import { findNetworkUse, translationGaps } from '@travellingkorrigan/kit/checks'
import {
  cards, classes, canFlee, deal, ids, move, phase, power, remaining,
  replay, score, stage, stages, start, visible
} from '../src/game.ts'
import { route, steps } from './journey.mjs'

const order = first => [...first, ...ids.filter(id => !first.includes(id))]
const initial = (first, role = 'peasant') => start(order(first.split(' ')), role)
const run = (game, ...actions) => actions.reduce((g, a) => move(g, cards[a] ? { card: a } : a), game)

test('52 cartes, quatre enseignes, huit reliques et 96 portraits', () => {
  assert.equal(new Set(ids).size, 52)
  for (const [kind, n] of Object.entries({ monster:26, weapon:9, heal:9, relic:8 }))
    assert.equal(ids.filter(id => cards[id].kind === kind).length, n)
  for (const suit of 'SCHD') {
    for (const [i, rank] of '2 3 4 5 6 7 8 9 10 J Q K A'.split(' ').entries()) {
      const c = cards[suit+rank]
      assert.equal(c.value, i >= 9 && 'HD'.includes(suit) ? null : i + 2)
      assert.ok(existsSync('public/' + c.art))
      for (const lang of ['fr','es','en']) assert.ok(c.name[lang])
    }
  }
  const portraits = JSON.parse(readFileSync('artwork/duo/class-reactions.json'))
  const files = classes.flatMap(c => ['korrigan','korrigane'].flatMap(hero => Object.values(portraits[c.id][hero])))
  assert.equal(new Set(files).size, 96)
  assert.ok(files.every(f => existsSync('public/' + f)))
})

test('après trois choix, le quatrième garde sa position et ses voisins sont renouvelés', () => {
  const g = initial('S2 D2 H2 D4')
  assert.equal(remaining(g), 52)
  assert.equal(move(g, 'draw'), g)
  const before = run(g, 'D2','S2','H2')
  assert.equal(phase(before), 'draw')
  assert.equal(run(before, 'D4'), before)
  const after = move(before, 'draw')
  assert.deepEqual(after.hand, [...g.deck.slice(0,3),'D4'])
  assert.equal(after.kept,'D4')
  assert.equal(after.deck.length, 45)
  assert.equal(remaining(after), 49)
  assert.equal(after.healed,false)
})

test('fuite ordonnée et restrictions du Guerrier et du Tricheur', () => {
  const g = initial('C2 H3 HJ H4')
  const after = move(g, 'flee')
  assert.deepEqual(after.deck.slice(-4), g.hand)
  assert.deepEqual(after.hand, g.deck.slice(0,4))
  assert.equal(remaining(after), 52)
  assert.equal(move(after,'flee'), after)
  assert.ok(!canFlee(run(g,'C2')))
  assert.ok(canFlee(run(after,'S2','S3','S4','draw')))
  assert.equal(canFlee(start(ids,'fighter')),false)
  assert.equal(start(ids,'fighter').life,25)
  assert.equal(canFlee(run(start(ids,'cheat'),'flee','flee')),true)
  assert.equal(start(ids,'cheat').life,10)
})

test('limite strictement décroissante, puissance constante, option mains nues et remplacement', () => {
  const g = run(initial('D6 S8 C8 D3'),'D6')
  assert.equal(g.limit,14)
  const first = run(g,'S8')
  assert.equal(first.life,18)
  assert.equal(first.limit,7)
  assert.equal(run(first,'C8').life,10)
  assert.equal(run(first,'D3').limit,14)
  assert.equal(power(run(first,'D3')),3)
  assert.equal(power(first),6)
  assert.equal(run(g,{card:'S8',bare:true}).limit,14)
  const rogue = run(initial('D6 S8 C7 H2','rogue'),'D6','S8','C7')
  assert.equal(rogue.life,16)
  assert.equal(rogue.limit,6)
})

test('un soin par étape, bonus de classe, plafond et interdiction du Berserker', () => {
  for (const [role, life] of [['cleric',13],['peasant',14],['berserker',25]]) {
    const g = run(initial('S10 H4 H9 D3',role),'S10','H4','H9')
    assert.equal(g.life,life)
  }
  const full = initial('H10 S2 H3 C2')
  assert.equal(run(full,'H10','S2','H3').life,20)
  assert.equal(run(full,'S2','H10').life,20)
  assert.equal(run(initial('S2 H2 S3 D2','berserker'),'S2','heal').life,33)
})

test('seul le personnage choisi a son pouvoir et il ne coûte aucune carte', () => {
  const opening = order(['C8','C2','S5','H3'])
  const boy = run(start(opening,'peasant','korrigan'),'C8','heal','dodge','C2')
  assert.equal(boy.life,12)
  assert.equal(remaining(boy),50)
  assert.equal(move(boy,'dodge'),boy)
  const girl = run(start(opening,'peasant','korrigane'),'C8','heal','dodge','C2')
  assert.equal(girl.life,13)
  assert.equal(move(girl,'heal'),girl)
  assert.equal(move(girl,'dodge'),girl)
})

test('un 2 brise seulement une arme utilisée, y compris pour le Voleur', () => {
  for (const id of ['S2','C2']) {
    const g = run(initial('D6 S2 C2 HA','rogue'),'D6')
    const after = run(g,id)
    assert.equal(after.limit,0)
    assert.equal(after.weapon,null)
    assert.equal(power(after),0)
    assert.equal(after.life,17)
    assert.equal(run(g,'HA',id).weapon,'D6')
    assert.equal(run(g,'dodge',id).weapon,'D6')
    assert.equal(run(g,{card:id,bare:true}).weapon,'D6')
  }
})

test('tous les soins rendent leur valeur après une blessure, avec un seul soin effectif', () => {
  for (let n=2; n<=10; n++) {
    const g = initial('S10 H'+n+' C2 D3')
    assert.equal(run(g,'S10','H'+n).life,10+n)
  }
  const g = run(initial('H3 S9 H4 D5'),'H3','S9','H4')
  assert.equal(g.life,15)
  assert.equal(run(initial('H3 S9 H4 D5 H2'),'H3','S9','H4','draw','H2').life,17)
  const boosted = run(initial('HQ H2 S8 D3'),'HQ','H2')
  assert.equal(boosted.healed,false)
  assert.equal(boosted.boost,true)
})

for (const suit of ['H','D']) {
  test('reliques de ' + suit + ' et interactions avec le duo', () => {
    const g = initial('D8 '+suit+'A SA C3')
    const after = run(g,'D8','dodge',suit+'A','SA')
    assert.equal(after.limit,14)
    assert.equal(after.dodge,'armed')
    assert.equal(after.life,20)
    const boost = initial('S10 '+suit+'Q H2 C3','cleric')
    assert.equal(run(boost,'S10',suit+'Q','H2').life,14)
    const waiting = run(boost,'S10','C3',suit+'Q','draw')
    assert.equal(waiting.boost,true)
    assert.equal(run(waiting,'H2').life,11)
    assert.equal(run(waiting,'H2').boost,false)
    assert.equal(run(initial(suit+'Q S2 S3 S4','berserker'),suit+'Q').boost,false)
    const ace = run(initial('D2 C3 '+suit+'A H2'),'D2','C3',suit+'A','draw')
    assert.equal(ace.banish,true)
    const spared = run(ace,'S2')
    assert.deepEqual([spared.life,spared.weapon,spared.limit,spared.banish],[19,'D2',2,false])
    const king = run(initial(suit+'K D4 C3 H6 SA'),suit+'K')
    assert.equal(run(king,'D4'),king)
    const swap = run(king,{card:'C3',swap:true})
    assert.equal(swap.life,20)
    assert.deepEqual(swap.hand,[null,'D4','SA','H6'])
    assert.deepEqual(swap.deck,[...king.deck.slice(1),'C3'])
    assert.equal(remaining(swap),remaining(king))
    assert.equal(swap.exchange,false)
    assert.equal(run(swap,{card:'SA',swap:true}),swap)
    assert.equal(run(swap,'SA').life,6)
    const retreat = run(initial(suit+'J C3 H3 C6','fighter'),suit+'J')
    assert.equal(phase(retreat),'draw')
    assert.deepEqual(retreat.deck.slice(-3),['C3','H3','C6'])
    assert.equal(remaining(move(retreat,'draw')),51)
  })
}

test('roi en troisième position, carte conservée, dernière pioche et pioche vide', () => {
  const g = run(initial('D6 H2 HK S3 DA'),'D6','H2','HK')
  assert.equal(phase(g),'play')
  assert.equal(run(g,'draw'),g)
  const next = run({...g,deck:['DA'],kept:'S3'},{card:'S3',swap:true})
  assert.equal(next.kept,null)
  assert.equal(next.banish,false)
  assert.equal(phase(next),'draw')
  assert.deepEqual(run(next,'draw').hand,['S3',null,null,'DA'])
  const end = run({...g,hand:['DK','C2',null,null],deck:[],exchange:false},'DK')
  assert.equal(end.exchange,false)
  assert.equal(run(end,'C2').life,20)
})

test('le roi ne déclenche ni carte écartée ni pouvoir en attente', () => {
  const g = run(initial('HA HK SA HJ D7'),'HA','HK')
  const after = run(g,{card:'SA',swap:true})
  assert.ok(after.banish)
  assert.equal(after.life,20)
  assert.equal(after.weapon,null)
  assert.deepEqual(visible(run(g,{card:'HJ',swap:true})),['SA','D7'])
  const q = run(initial('HQ DK H2 S3 D7'),'HQ','DK')
  const swapped = run({...q,life:8},{card:'H2',swap:true})
  assert.ok(swapped.boost)
  assert.equal(swapped.life,8)
})

test('retraite tardive, main incomplète et dernier monstre obligatoire', () => {
  const g = { ...start(ids,'peasant'), deck:[], hand:['HJ','SA','C7',null] }
  const after = run(g,'HJ','draw')
  assert.deepEqual(after.hand,['SA','C7',null,null])
  assert.equal(phase(run(after,'SA')),'play')
  const lost = run(after,'SA','C7')
  assert.equal(phase(lost),'lost')
  assert.equal(score(lost),52)
  assert.equal(phase(run(after,'dodge','SA','C7')),'won')
  assert.equal(score(run({ ...g, life:2 }, 'SA')), 50)
  assert.equal(phase(run({...g, hand:['HJ','H2',null,null]},'HJ','draw')),'won')
})

test('traversée complète, annulation par relecture et score du dernier soin', () => {
  let game = start(route,'peasant')
  const seen = new Set()
  for (const [i,action] of steps.entries()) {
    seen.add(stage(game))
    const next = move(game, action)
    assert.notEqual(next,game,JSON.stringify({action, i, hand:game.hand}))
    assert.deepEqual(replay({role:'peasant', order:route, actions:steps.slice(0,i)}),game)
    game = next
  }
  assert.equal(seen.size,6)
  assert.equal(phase(game),'won')
  assert.deepEqual(visible(game),['H8'])
  assert.equal(score(game),52 + game.life + 8)
})

test('sauvegardes invalides rejetées et fuite annulable', () => {
  assert.throws(() => start(ids.map(()=>'C2'),'rogue'))
  assert.throws(() => start(ids,'pirate'))
  for (const a of [null,5,'draw',{card:'S2',bare:true},{card:'HJ'},{card:null}])
    assert.throws(() => replay({role:'rogue',order:ids,actions:[a]}))
  const save = {role:'rogue',order:ids,actions:['flee']}
  assert.equal(replay(save).fled,true)
  save.actions.pop()
  assert.deepEqual(replay(save),start(ids,'rogue'))
})

test('600 donnes reproductibles sans perte ni duplication', () => {
  let seed = 937
  const random = () => (seed = seed * 16807 % 2147483647) / 2147483647
  for (const role of classes) for (let i=0;i<100;i++) {
    const order = deal(random), hero = i % 2 ? 'korrigan' : 'korrigane', actions = []
    let g = start(order,role.id,hero)
    for (let turn=0; turn<400 && !['lost','won'].includes(phase(g)); turn++) {
      const hand = visible(g)
      assert.equal(new Set([...hand,...g.deck]).size,remaining(g))
      // Try every kind of move and keep the legal ones: powers, flight, swaps and bare hands included.
      const legal = ['draw','flee','heal','dodge',...hand.flatMap(card => [{card,swap:g.exchange},{card,bare:true}])]
        .filter(a => move(g,a) !== g)
      assert.ok(legal.length)
      const a = legal[Math.floor(random()*legal.length)]
      const next = move(g,a)
      assert.equal(remaining(next),remaining(g)-(typeof a === 'string' || a.swap ? 0 : 1))
      assert.ok(next.life <= role.maxHealth)
      actions.push(a)
      g = next
    }
    assert.ok(['won','lost'].includes(phase(g)))
    assert.deepEqual(replay({role:role.id,hero,order,actions}),g)
  }
})
test('les trois langues ont les mêmes clés et les mêmes paramètres', () => {
  const locales = Object.fromEntries(['fr', 'en', 'es'].map(lang =>
    [lang, JSON.parse(readFileSync('src/locales/' + lang + '.json', 'utf8'))]))
  assert.deepEqual(translationGaps(locales), {})
  const params = text => (text.match(/\{\w+\}/g) ?? []).sort()
  const source = ['index.html', ...readdirSync('src').filter(f => f.endsWith('.ts')).map(f => 'src/' + f)]
    .map(path => readFileSync(path, 'utf8')).join('\n')
  const used = [...source.matchAll(/\bt\('(\w+)'[,)]|data-i18n(?:-label)?="(\w+)"/g)].map(m => m[1] ?? m[2])
  assert.ok(used.length > 50)
  assert.deepEqual(used.filter(key => !locales.en[key]), [])
  for (const dict of Object.values(locales)) {
    for (const key of stages) assert.ok(dict[key])
    for (const [key, text] of Object.entries(dict)) {
      assert.deepEqual(params(text), params(locales.en[key]), key)
      assert.doesNotMatch(text, /[–—]/)
    }
  }
})

test('le jeu ne charge aucun service distant', () => {
  const files = ['index.html', ...readdirSync('src', { recursive: true, withFileTypes: true })
    .filter(entry => entry.isFile()).map(entry => entry.parentPath + '/' + entry.name)]
  assert.deepEqual(findNetworkUse(Object.fromEntries(files.map(path => [path, readFileSync(path, 'utf8')]))), [])
})

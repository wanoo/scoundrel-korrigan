// Run from the project root after npm ci and installing Playwright's Chromium.
import { readFileSync, mkdirSync } from 'node:fs'
import { chromium } from 'playwright'
import assert from 'node:assert/strict'
import { fileURLToPath } from 'node:url'

const root = fileURLToPath(new URL('../../', import.meta.url))
const output = root + 'artwork/deck/'
const cards = JSON.parse(readFileSync(output + 'deck.json', 'utf8'))
const suitShapes = {
  spades: 'M50 4 C37 22 5 38 5 60 C5 82 35 89 46 69 Q45 83 33 96 L67 96 Q55 83 54 69 C65 89 95 82 95 60 C95 38 63 22 50 4Z',
  clubs: 'M50 5 A23 23 0 0 0 35 45 A22 22 0 1 0 46 66 Q46 81 33 96 H67 Q54 81 54 66 A22 22 0 1 0 65 45 A23 23 0 0 0 50 5Z',
  hearts: 'M50 94 C41 81 3 57 3 32 C3 5 37 0 50 23 C63 0 97 5 97 32 C97 57 59 81 50 94Z',
  diamonds: 'M50 1 L89 50 L50 99 L11 50 Z'
}
const data = (name, type) => 'data:' + type + ';base64,' + readFileSync(root + name).toString('base64')
const font = name => data('node_modules/@fontsource/' + name + '/files/' + name + '-latin-700-normal.woff2','font/woff2')
const ranks = { J:'V', Q:'D', K:'R', A:'A' }
const relics = { retreat:'Retraite', boost:'Soin +3', exchange:'Échange', banish:'Bannissement' }
const labels = { monster:'Monstre', weapon:'Arme', heal:'Soin' }
const suit = name => '<svg viewBox="0 0 100 100"><path fill="currentColor" d="'+suitShapes[name]+'"/></svg>'
function face(card) {
  const name = card.name.fr
  const label = card.effect ? 'Relique · ' + relics[card.effect] : labels[card.kind]
  return `<article id="${card.id}" class="${card.suit} ${card.kind}">
  <span class="rank">${ranks[card.rank] ?? card.rank}</span>${suit(card.suit)}
  <div class="line"><i></i></div>
  <img src="${data('public/' + card.art,'image/webp')}">
  <h2>${name}</h2><strong>${label}</strong>
  </article>`
}
assert.equal(cards.length,52)
assert.equal(new Set(cards.map(c=>c.id)).size,52)
assert.equal(new Set(cards.map(c=>c.art)).size,52)
for(const [i,prefix] of ['S','C','H','D'].entries()) {
  const suit = Object.keys(suitShapes)[i]
  for(const [j,rank] of '2 3 4 5 6 7 8 9 10 J Q K A'.split(' ').entries()) {
    const card = cards[i*13+j]
    assert.equal(card.id,prefix+rank)
    assert.equal(card.suit,suit)
    assert.equal(card.rank,rank)
    assert.equal(card.kind,i<2?'monster':j>=9?'relic':i===2?'heal':'weapon')
    assert.equal(card.value,card.kind==='relic'?null:j+2)
    if(card.kind==='relic')assert.equal(card.effect,Object.keys(relics)[j-9])
    for(const lang of ['fr','en','es'])assert.ok(card.name[lang])
  }
}
mkdirSync(output+'fr',{recursive:true})
const browser = await chromium.launch({executablePath:process.env.CHROMIUM_BIN})
try {
  const page = await browser.newPage({viewport:{width:2980,height:1600}, deviceScaleFactor:1})
  await page.setContent(`<!doctype html><html lang="fr"><meta charset="utf-8"><style>
    @font-face {font-family:Title;src:url("${font('alegreya')}")}
    @font-face {font-family:Label;src:url("${font('open-sans')}")}
    *{box-sizing:border-box}
    body{margin:0;background:#122432;color:#fff4d7;font:32px Label}
    main{display:grid;grid-template-columns:repeat(13,420px);gap:30px;width:max-content;padding:60px;zoom:.5}
    header,footer{margin:0 32px;display:flex;align-items:center;justify-content:space-between}
    header{padding:24px 0 8px;border-bottom:1px solid #c5a77877}
    h1{font:68px Title;margin:0}
    header span{font-size:26px;letter-spacing:2px;color:#edce8f}
    footer{border-top:1px solid #c5a77877;font:20px Label;padding:20px 0 30px;color:#e8d5b3}
    article{width:420px;height:620px;position:relative;text-align:center;border-radius:26px;
      color:#182f42;background:radial-gradient(ellipse,#fff5de 42%,#fff0cc 76%,#eac88d);
      box-shadow:inset 0 0 0 3px #f4d9a1,inset 0 0 0 5px #fff3d4;isolation:isolate}
    article:before{content:'';position:absolute;inset:13px;border:2px solid #bd985b;border-radius:16px}
    .clubs{color:#193d32}.hearts{color:#aa2938}.diamonds{color:#b33326}
    .rank{position:absolute;left:34px;top:17px;font:76px/1 Title;letter-spacing:-3px}
    svg{width:54px;height:54px;position:absolute;right:34px;top:35px}
    .line{position:absolute;top:58px;left:131px;width:158px;height:2px;background:linear-gradient(90deg,transparent,#bf9254,transparent)}
    i{position:absolute;left:50%;width:14px;height:14px;transform:translate(-50%,-6px) rotate(45deg);background:#bc8945;box-shadow:0 0 0 5px #fff0cc}
    img{position:absolute;width:354px;left:33px;top:98px;mix-blend-mode:multiply;filter:brightness(1.09);
      mask-image:linear-gradient(transparent,black 3%,black 97%,transparent),linear-gradient(90deg,transparent,black 3%,black 97%,transparent);mask-composite:intersect}
    h2{position:absolute;top:464px;width:100%;margin:0;font:52px/62px Title;color:#32281e;white-space:nowrap;letter-spacing:-1px}
    strong{position:absolute;bottom:40px;left:0;right:0;font:23px/32px Label;text-transform:uppercase;letter-spacing:3px;display:flex;align-items:center;justify-content:center;gap:12px}
    strong:before,strong:after{content:'';width:36px;height:2px;background:currentColor;opacity:.5}
    .relic strong{font-size:20px;letter-spacing:1px;color:#7a4918}
    .relic strong:before,.relic strong:after{width:10px;height:10px;transform:rotate(45deg);opacity:1}
    .relic:before{border:3px double #956632}
    body.single{background:transparent;width:420px}
    .single main{zoom:1;display:block;padding:0}
    .single header,.single footer,.single article:not(.visible){display:none}
  </style>
  <header><h1>Scoundrel Korrigan</h1><span>52 CARTES　 ·　 26 MONSTRES　 ·　 9 SOINS　 ·　 9 ARMES　 ·　 8 RELIQUES</span></header>
  <main>${cards.map(face).join('')}</main>
  <footer><span>Mécaniques inspirées de Scoundrel, Zach Gage et Kurt Bieg (2011). Reliques inspirées de Scoundrel+.</span><span>Illustrations originales · Version française</span></footer></html>`)
  await page.evaluate(async()=>{
    await document.fonts.ready
    await Promise.all([...document.images].map(img=>img.decode()))
    for(const el of document.querySelectorAll('h2')){
      const span=document.createElement('span')
      span.textContent=el.textContent
      el.replaceChildren(span)
      for(let n=52;span.getBoundingClientRect().width>el.getBoundingClientRect().width*.85 && n>28;){
        el.style.fontSize=--n+'px'
      }
    }
  })
  const rect=await page.locator('main').boundingBox()
  await page.setViewportSize({width:Math.ceil(rect.width),height:1000})
  await page.screenshot({path:output+'planche-52.jpg',quality:94,fullPage:true})
  await page.setViewportSize({width:420,height:620})
  for(const card of cards){
    await page.evaluate(id=>{
      document.body.className='single'
      document.querySelector('.visible')?.classList.remove('visible')
      document.getElementById(id).classList.add('visible')
    },card.id)
    await page.screenshot({path:output+'fr/'+card.id+'.png',omitBackground:true})
  }
} finally { await browser.close() }
console.log('52 faces françaises et planche exportées.')


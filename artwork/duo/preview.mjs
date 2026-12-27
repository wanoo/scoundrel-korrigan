import { chromium } from 'playwright'
import { createHash } from 'node:crypto'
import { readFileSync } from 'node:fs'
import { fileURLToPath } from 'node:url'
import { createGameServer } from '@travellingkorrigan/kit/server'
import assert from 'node:assert/strict'

const root = fileURLToPath(new URL('../../', import.meta.url))
const output = root + 'artwork/duo/'
const read = name => JSON.parse(readFileSync(output + name + '.json', 'utf8'))
const classes = read('classes')
const reactions = read('reactions')
const portraits = read('class-reactions')
const faces = classes.flatMap(c => ['korrigan', 'korrigane'].flatMap(hero =>
  reactions.map(r => {
    const file = portraits[c.id][hero][r.id]
    if (c.id === 'peasant') assert.equal(file, r.art[hero])
    else assert.equal(file, `art/duo/${hero}/reactions/${c.id}/${r.id}.webp`)
    return file
  })))
const files = [...classes.flatMap(c => Object.values(c.art)), ...faces]
assert.equal(new Set(files).size, 114)
assert.equal(new Set(faces.map(file =>
  createHash('sha256').update(readFileSync(root + 'public/' + file)).digest('hex'))).size, 96)
assert.equal(classes.length, 6)
assert.equal(reactions.length, 8)
for (const c of [...classes, ...reactions]) {
  for (const lang of ['fr','en','es']) assert.ok(c.name[lang])
}
const data = (file,type) => 'data:' + type + ';base64,' + readFileSync(root + file).toString('base64')
const font = name => data('node_modules/@fontsource/' + name + '/files/' + name + '-latin-700-normal.woff2','font/woff2')
const img = file => '<img alt="" src="' + data('public/' + file,'image/webp') + '">'
const duo = art => img(art.korrigan) + img(art.korrigane)
const browser = await chromium.launch({ executablePath: process.env.CHROMIUM_BIN })
const server = createGameServer({ root: root + 'dist', title: 'Scoundrel Korrigan', counting: false })
try {
  const page = await browser.newPage({ viewport: { width: 1680, height: 1080 } })
  await page.setContent(`<!doctype html><html lang="fr"><meta charset="utf-8"><style>
    @font-face{font-family:Title;src:url("${font('alegreya')}")}
    @font-face{font-family:Label;src:url("${font('open-sans')}")}
    *{box-sizing:border-box}
    body{margin:0;padding:52px 62px 38px;color:#fff4d7;background:#10202c;font:21px Label}
    h1,h2,h3,p,figure{margin:0}
    header,footer,h2,.head{display:flex;align-items:center;justify-content:space-between}
    header{border-bottom:1px solid #c09d6280;padding-bottom:24px}
    h1{font:74px/1 Title;letter-spacing:-.02em}
    small{color:#ecc98a;letter-spacing:.13em;text-transform:uppercase;font:20px Label}
    h2{font:44px Title;margin:30px 0 18px;gap:22px}
    h2:after{content:'';flex:1;height:1px;background:#c09d6270}
    .cards,.reactions{display:grid;grid-template-columns:repeat(3,1fr);gap:22px}
    article{border:1px solid #a48f60;border-radius:26px;padding:12px 22px 18px;
      background:radial-gradient(ellipse at center,#405867,#243a4b 61%,#1d303e)}
    .head{height:80px;gap:14px}
    .head img{width:72px;height:72px}
    .head h3{font:40px Title;flex:1}
    .life{color:#ffe8de;font:24px Label}
    .life i{color:#ff9279;font:34px Georgia;vertical-align:-2px}
    .pair{display:flex;justify-content:center;align-items:end;gap:5px;margin:12px 0 14px}
    .pair img{width:49%;display:block}
    p{text-align:center;border-top:1px solid #eacb932f;color:#f5ddb1;font-size:19px;padding-top:14px}
    .reactions{grid-template-columns:repeat(8,1fr);gap:10px}
    figure{background:#1b3242;border-radius:19px;padding:10px 0 18px;text-align:center}
    figure img{display:block;width:100%;margin-bottom:6px}
    figcaption{font-size:19px;color:#f6daa0}
    footer{margin-top:32px;color:#c1cfd1;font:18px Label}
  </style>
  <header><h1>Scoundrel Korrigan</h1><small>Les compagnons de la traversée</small></header>
  <h2>Les six classes</h2>
  <section class="cards">${classes.map(c => `<article><div class="head">${img(c.art.badge)}<h3>${c.name.fr}</h3>
    <span class="life"><i>♥</i> ${c.maxHealth} PV</span></div>
    <div class="pair">${duo(c.art)}</div><p>${c.description.fr}</p></article>`).join('')}</section>
  <h2>Les réactions du duo en tenue de paysan</h2><section class="reactions">${reactions.map(r => `<figure>${duo(r.art)}<figcaption>${r.name.fr}</figcaption></figure>`).join('')}</section>
  <footer><span>Adaptations de la planche de Travelling Korrigan · Horacio Gonzalez</span><span>Proposition graphique</span></footer></html>`)
  await page.evaluate(async () => {
    await document.fonts.ready
    await Promise.all([...document.images].map(img => img.decode()))
  })
  assert.equal(await page.locator('img').count(), 34)
  assert.equal(await page.evaluate(() => document.body.scrollWidth),1680)
  await page.screenshot({path:output + 'planche-duo.jpg',quality:94,fullPage:true})
  await page.setViewportSize({width:1920,height:1080})
  const rows = classes.map(c => `<section>
    <aside>${img(c.art.badge)}<h2>${c.name.fr}</h2></aside>
    ${reactions.map(r => `<figure><figcaption>${r.name.fr}</figcaption>
      ${img(portraits[c.id].korrigan[r.id])}${img(portraits[c.id].korrigane[r.id])}</figure>`).join('')}
  </section>`).join('')
  await page.setContent(`<!doctype html><html lang="fr"><meta charset="utf-8"><style>
    @font-face{font-family:Title;src:url("${font('alegreya')}")}
    @font-face{font-family:Label;src:url("${font('open-sans')}")}
    *{box-sizing:border-box}
    body{margin:0;padding:40px 50px;color:#fff4d7;background:#10202c;font:20px Label}
    h1,h2,figure{margin:0}
    header,footer{display:flex;align-items:center;justify-content:space-between}
    h1{font:70px/1 Title;letter-spacing:-.02em}
    header span{color:#ecc98a;letter-spacing:.11em;text-transform:uppercase}
    section{margin-top:24px;padding-top:20px;border-top:1px solid #c09d6280;
      display:grid;grid-template-columns:198px repeat(8,1fr);gap:10px;text-align:center}
    aside{align-self:center}
    aside img{width:128px}
    h2{font:38px Title}
    figure{background:linear-gradient(#1b3242,#304c60 55%,#1b3242);border-radius:18px;padding:12px 0 6px}
    figure img{display:block;width:100%}
    figcaption{font-size:19px;color:#f6daa0;margin-bottom:6px}
    footer{margin-top:30px;color:#c1cfd1;font:19px Label}
  </style>
  <header><h1>Scoundrel Korrigan</h1><span>6 classes · 2 compagnons · 8 expressions</span></header>
  ${rows}
  <footer><span>Adaptations de la planche de Travelling Korrigan · Horacio Gonzalez</span><span>Korrigan en haut · Korrigane en bas</span></footer></html>`)
  await page.evaluate(async () => {
    await document.fonts.ready
    await Promise.all([...document.images].map(img => img.decode()))
  })
  assert.equal(await page.locator('figure img').count(),96)
  assert.equal(await page.evaluate(() => document.body.scrollWidth),1920)
  await page.screenshot({path:output + 'planche-96.jpg',quality:94,fullPage:true})
  console.log('Deux planches exportées, 96 portraits distincts.')
  // The actual build must precache all sprites even before the UI starts using them.
  await new Promise(resolve=>server.listen(0, '127.0.0.1', resolve))
  await page.goto('http://127.0.0.1:' + server.address().port + '/')
  await page.evaluate(async () => { await navigator.serviceWorker.ready })
  await page.context().setOffline(true)
  await page.reload()
  const results = await page.evaluate(async files => Promise.all(files.map(async file => {
    const img = new Image()
    img.src = './' + file
    await img.decode()
    const canvas = document.createElement('canvas')
    canvas.height = img.height
    canvas.width = img.width
    const ctx = canvas.getContext('2d')
    ctx.drawImage(img, 0, 0)
    const { data } = ctx.getImageData(0,0,img.width,img.height)
    let filled = 0, edge = 0
    for (let i=0; i<data.length/4; i++) {
      if(data[4*i+3]<32) continue
      filled++
      const x = i%img.width, y = Math.floor(i/img.width)
      if(!x || !y || x===img.width-1 || y===img.height-1) edge++
    }
    const expected = file.includes('/badges/') ? 192 : file.includes('/classes/') ? 480 : 320
    return img.width===expected && img.height===expected && !edge && filled>expected*expected*.18 ? null : file
  })), files)
  assert.deepEqual(results.filter(Boolean), [])
  console.log('114 images hors ligne, dimensions et transparence vérifiées.')
} finally {
  await browser.close()
  server.close()
}

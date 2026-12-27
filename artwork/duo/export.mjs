// Run from the project root using Node and ImageMagick 7.
import { execFileSync } from 'node:child_process'
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs'
import { fileURLToPath } from 'node:url'
import assert from 'node:assert/strict'

const root = fileURLToPath(new URL('../../', import.meta.url))
const atlas = root + 'artwork/masters/duo/'
const out = root + 'artwork/duo/'
const game = root + 'public/art/duo/'
const classes = JSON.parse(readFileSync(out + 'classes.json', 'utf8'))
const reactions = JSON.parse(readFileSync(out + 'reactions.json', 'utf8'))
const magick = (...args) => execFileSync('magick', args, { maxBuffer: 8e6 })
const box = (w, h, x, y) => w + 'x' + h + '+' + x + '+' + y
const size = n => n + 'x' + n

// Split on the clear gaps of each sheet. Do not trim portraits separately:
// their identical framing keeps the eyes steady when expressions change.
function split(sheet, columns, rows, folder, keys, pngSize, webSize, portraits = false) {
  const count = columns.length - 1
  const master = atlas + sheet + '.png'
  const width = columns.at(-1)
  const height = rows.at(-1)
  // This sheet has a faint translucent veil in the gutters. Normalize alpha
  // before measuring the bounds and keep the original RGB and soft contours.
  const source = sheet === 'reactions/korrigane-cheat'
    ? [master, '-channel', 'A', '-level', '29%,98%', '+channel'] : [master]
  const alpha = magick(...source, '-alpha', 'extract', '-depth', '8', 'gray:-')
  assert.equal(alpha.length, width * height)
  assert.equal(keys.length, count * (rows.length - 1))
  mkdirSync(out + 'png/' + folder, { recursive: true })
  mkdirSync(game + folder, { recursive: true })
  keys.forEach((key, index) => {
    const row = Math.floor(index / count)
    const col = index % count
    const x0 = columns[col], x1 = columns[col + 1], y0 = rows[row], y1 = rows[row + 1]
    let left = x1, right = x0, top = y1, bottom = y0
    for (let y = y0; y < y1; y++) {
      for (let x = x0; x < x1; x++) {
        if (alpha[y * width + x] <= 30) continue
        left = Math.min(left, x)
        right = Math.max(right, x)
        top = Math.min(top, y)
        bottom = Math.max(bottom, y)
      }
    }
    assert.ok(left > x0 && right < x1 - 1 && top > y0 && bottom < y1 - 1, sheet + '/' + key)
    const crop = portraits ? box(x1 - x0, y1 - y0, x0, y0)
      : box(right - left + 5, bottom - top + 5, left - 2, top - 2)
    const png = out + 'png/' + folder + '/' + key + '.png'
    const web = game + folder + '/' + key + '.webp'
    const adjust = portraits ? [] : ['-resize', size(pngSize - 30)]
    magick(...source, '-crop', crop, '+repage', ...adjust, '-gravity', 'center',
      '-background', 'none', '-extent', size(pngSize), '-strip', 'PNG32:' + png)
    magick(png, '-resize', size(webSize), '-quality', '91', '-define', 'webp:alpha-quality=100', web)
  })
}

const ids = classes.map(c => c.id)
const faces = reactions.map(r => r.id)
const portraits = Object.fromEntries(ids.map(id => [id, {}]))
for (const hero of ['korrigan', 'korrigane']) {
  for (const id of ids) {
    // The original portraits already wear the peasant costume. Keep their URLs.
    const sheet = id === 'peasant' ? hero + '-reactions' : 'reactions/' + hero + '-' + id
    const folder = hero + '/reactions' + (id === 'peasant' ? '' : '/' + id)
    split(sheet, [0,444,887,1331,1774], [0,444,887], folder, faces, 448, 320, true)
    portraits[id][hero] = Object.fromEntries(faces.map(face =>
      [face, 'art/duo/' + folder + '/' + face + '.webp']))
  }
  split(hero + '-classes', [0,509,1001,1536], [0,hero === 'korrigan' ? 507 : 496,1024],
    hero + '/classes', ids, 512, 480)
}
split('badges', [0,512,1001,1536], [0,512,1024], 'badges', ids, 480, 192)
writeFileSync(out + 'class-reactions.json', JSON.stringify(portraits, null, 2) + '\n')
console.log('96 portraits, 12 tenues et 6 emblèmes exportés en PNG et WebP.')


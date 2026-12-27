// Run from the project root. ImageMagick 7 is needed only for a new crop.
import { execFileSync } from 'node:child_process'
import { mkdirSync, readFileSync } from 'node:fs'
import { fileURLToPath } from 'node:url'
import assert from 'node:assert/strict'

const root = fileURLToPath(new URL('../../', import.meta.url))
const crops = JSON.parse(readFileSync(root + 'artwork/deck/crops.json', 'utf8'))
const cards = JSON.parse(readFileSync(root + 'artwork/deck/deck.json', 'utf8'))
assert.equal(cards.length, 52)
assert.deepEqual(Object.keys(crops).sort(), cards.map(c => c.id).sort())
mkdirSync(root + 'public/art/deck', { recursive: true })
for (const { id, art } of cards) {
  const { source, crop } = crops[id]
  assert.match(id, /^[SCHD]([2-9]|10|[JQKA])$/)
  assert.equal(art, 'art/deck/' + id + '.webp')
  execFileSync('magick', [
    root + 'artwork/masters/deck/' + source + '.png', '-crop', crop, '+repage',
    '-resize', '398x398', '-background', '#fef1d8', '-gravity', 'center',
    '-extent', '418x418', '-strip', '-quality', '90', root + 'public/' + art
  ])
}
console.log('52 vignettes WebP exportées.')

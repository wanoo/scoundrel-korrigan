import { reduced } from './preferences.ts'

export const burnTime = 900

// The jagged edge that clips the actual card also drives the flames and embers.
// The game has already resolved the action, so undo can remove this layer at any time.
export function burnCard(card: HTMLButtonElement) {
  if (reduced()) { card.remove(); return }
  const slot = card.parentElement!
  const from = card.getBoundingClientRect()
  const home = slot.getBoundingClientRect()
  card.disabled = true
  card.classList.remove('dragging', 'selected')
  card.classList.add('leaving', 'burning')
  card.style.translate = ''
  card.setAttribute('aria-hidden', 'true')
  card.animate([
    { transform: `translate(${from.left - home.left}px,${from.top - home.top}px)` },
    { transform: 'none' }
  ], { duration: 135, easing: 'ease-out' })
  const canvas = document.createElement('canvas')
  canvas.className = 'flames'
  canvas.setAttribute('aria-hidden','true')
  const w = 260, h = 385
  canvas.width = w + 80
  canvas.height = h + 160
  const ctx = canvas.getContext('2d')
  if (!ctx) { card.remove(); return }
  slot.append(canvas)
  ctx.translate(40, 120)
  const sparks = Array.from({length: 76}, () => ({
    x: Math.random() * w, start: Math.random() * .78, drift: Math.random() * 75 - 38,
    lift: 130 + Math.random() * 95, size: 1 + Math.random() * 2.3
  }))
  const start = performance.now()
  const edge = (x: number, p: number) => h + 31 - p * (h + 65) +
    13 * Math.sin(x * .046 + p * 5) + 7 * Math.sin(x * .17) + 4 * Math.sin(x * .49 + p * 14)
  const frame = (now: number) => {
    const time = (now - start) / burnTime
    if (!card.isConnected || time >= 1 || reduced()) {
      canvas.remove()
      card.remove()
      return
    }
    const p = Math.max(0, (time - .10) / .81)
    const points = ['0% 0%', '100% 0%']
    for (let x = w; x >= 0; x -= 4)
      points.push(`${x / w * 100}% ${Math.max(0,edge(x,p)) / h * 100}%`)
    card.style.clipPath = `polygon(${points.join(',')})`
    ctx.clearRect(-40, -120, canvas.width, canvas.height)
    ctx.globalAlpha = Math.min(1, time * 8, (1 - time) * 7)
    // Render char, red heat, amber tongues and a narrow white-hot rim.
    for (const [height, colour] of [[48,'#461607bf'],[40,'#dc3509'],[29,'#ff890a'],[12,'#fff291']] as const) {
      ctx.beginPath()
      for (let x = 0; x <= w; x += 2) {
        const flicker = .66 + .3 * Math.sin(x * .21 + p * 29) + .21 * Math.cos(x * .43 - p * 38)
        ctx.lineTo(x, edge(x,p) - height * flicker)
      }
      for (let x = w; x >= 0; x -= 4) ctx.lineTo(x, edge(x,p) + 5)
      ctx.shadowColor = '#ff6900'
      ctx.shadowBlur = 12
      ctx.fillStyle = colour
      ctx.fill()
    }
    ctx.shadowBlur = 4
    for (const spark of sparks) {
      const age = (time - spark.start) / .24
      if (age < 0 || age > 1) continue
      const x = spark.x + age * spark.drift
      const y = edge(spark.x, (spark.start - .10) / .81) - age * spark.lift
      ctx.fillStyle = age > .6 ? '#ef681b' : '#fff49f'
      ctx.fillRect(x, y, spark.size, (1 - age) * 6)
    }
    requestAnimationFrame(frame)
  }
  requestAnimationFrame(frame)
}

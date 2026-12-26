const paths = {
  flame: '<path fill="currentColor" d="M13 2c2 6-5 7-2 12 3-1 5-4 5-6 7 6 4 14-4 14S1 15 7 8c0 3 1 4 1 4C7 8 12 6 13 2Z"/><path d="M12 20q-3-1 1-5" stroke="#fff4b8"/>',
  swap: '<path d="M3 7h17l-4-4m4 14H3l4 4M20 7l-4 4M3 17l4-4"/>',
  pin: '<path d="m9 3 12 12M11 5l-6 5-2 1 10 10 1-3 5-5M8 16l-6 6"/>',
  sound: '<path d="M3 9h4l5-4v14l-5-4H3zM16 8.5a5 5 0 0 1 0 7M19 5a10 10 0 0 1 0 14"/>',
  silent: '<path d="M3 9h4l5-4v14l-5-4H3zM16 10l5 5m0-5-5 5"/>',
  help: '<path d="M8 8a4 4 0 1 1 6 3.5c-1.6 1-2 1.4-2 3M12 19h.01" stroke-width="2.5"/>',
  restart: '<path d="M4 10a8.3 8.3 0 1 1 .7 7M4 4v6h6"/>',
  undo: '<path d="M9 5l-6 6 6 6M3 11h10q7 0 8 8"/>',
  close: '<path d="m6 6 12 12M6 18 18 6"/>',
  heart: '<path fill="currentColor" d="M12 21C10 19 2 13.5 2 8a5.4 5.4 0 0 1 10-2.8A5.4 5.4 0 0 1 22 8c0 5.5-8 11-10 13z"/><path d="M5 8a2.6 2.6 0 0 1 2.5-2.5" stroke="white" opacity=".55"/>',
  shield: '<path fill="currentColor" d="M12 2Q17 5 21 5c0 9-2 13-9 17C5 18 3 14 3 5q4 0 9-3z"/><path d="M12 5Q15 7 18 7c-.3 6-1.5 9-6 12z" fill="#000" opacity=".22" stroke="none"/>',
  paw: '<g fill="currentColor" stroke="none"><ellipse cx="9" cy="5.6" rx="2.4" ry="3.6" transform="rotate(-10 9 5.6)"/><ellipse cx="15" cy="5.6" rx="2.4" ry="3.6" transform="rotate(10 15 5.6)"/><ellipse cx="3.7" cy="10" rx="2.3" ry="3.3" transform="rotate(-25 3.7 10)"/><ellipse cx="20.3" cy="10" rx="2.3" ry="3.3" transform="rotate(25 20.3 10)"/><path d="M12 10c3 0 8 6 8 8.5 0 5-6 2-8 2s-8 3-8-2C4 16 9 10 12 10"/></g>',
  cards: '<rect x="8" y="4" width="12" height="16" rx="2" transform="rotate(12 14 12)"/><path d="M6 6 2 7l2 13q.2 1 2 1l4-1"/>',
  arrow: '<path d="M3 12h17m-6-6 6 6-6 6"/>'
}

export function icon(name: keyof typeof paths) {
  return `<svg aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round">${paths[name]}</svg>`
}

const arm = 'M0 0C-2-10-19-9-16-16C-13-24 0-23 4-16C10-6-4-1-8-9C-11-15-2-19 0-13Q1-10-2-10'
export const triskel = [0,120,240].map(angle =>
  `<path d="${arm}" transform="rotate(${angle})" fill="none" stroke="currentColor" stroke-linecap="round" stroke-width="2.7"/>`
).join('')

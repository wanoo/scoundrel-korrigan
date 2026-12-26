import { cards } from './game.ts'
import { i18n, t } from './preferences.ts'

const suits: Record<string, string> = { spades: '♠', clubs: '♣', hearts: '♥', diamonds: '♦' }
export const nameOf = (id: string) => cards[id].name[i18n.getLang()]
export const rankOf = (rank: string) => i18n.getLang() === 'fr' ? ({ J: 'V', Q: 'D', K: 'R' }[rank] ?? rank) : rank

export function cardButton(id: string) {
  const { kind, art, value, rank, suit, effect } = cards[id]
  const button = document.createElement('button')
  button.className = 'card ' + kind
  button.dataset.suit = suit
  button.innerHTML = `<span class="face">
    <span class="rank">${rankOf(rank)}</span><span class="suit">${suits[suit]}</span>
    <img alt="" src="./${art}" draggable="false">
    <strong>${nameOf(id)}</strong><small>${effect ? t(effect + 'Label') : t(kind)}${kind === 'monster' && value! > 10 ? ' · ' + value : ''}</small>
    <span class="target-tag" aria-hidden="true"></span><span class="kept">${t('kept')}</span>
    </span><span class="reverse"></span>`
  return button
}

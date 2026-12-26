import { createI18n, detectLang, isLang } from '@travellingkorrigan/kit/i18n'
import { createLocalStore } from '@travellingkorrigan/kit/storage'
import en from './locales/en.json'
import es from './locales/es.json'
import fr from './locales/fr.json'

export const store = createLocalStore('solitaire-korrigan:')
export const i18n = createI18n({ en, fr, es })
const lang = store.get('lang')
i18n.setLang(isLang(lang) ? lang : detectLang(navigator.languages))
export const t = i18n.t
const system = matchMedia('(prefers-reduced-motion: reduce)')
export const settings = {
  sound: store.get('sound') !== false,
  autoFlip: store.get('autoFlip') === true,
  reduce: store.get('reduce') === true
}
export function reduced() {
  return system.matches || settings.reduce
}

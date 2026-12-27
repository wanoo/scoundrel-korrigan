import { createI18n, detectLang, isLang } from '@travellingkorrigan/kit/i18n'
import { createLocalStore } from '@travellingkorrigan/kit/storage'
import en from './locales/en.json'
import es from './locales/es.json'
import fr from './locales/fr.json'

export const prefix = 'scoundrel-korrigan:'
export const store = createLocalStore(prefix)
export const i18n = createI18n({ en, fr, es })
const lang = store.get('lang')
i18n.setLang(isLang(lang) ? lang : detectLang(navigator.languages))
export const t = i18n.t
const system = matchMedia('(prefers-reduced-motion: reduce)')
const volume = store.get('music')
export const settings = {
  music: typeof volume === 'number' && volume >= 0 && volume <= 100 ? volume : 35,
  sound: store.get('sound') !== false,
  reduce: store.get('reduce') === true
}
export function reduced() {
  return system.matches || settings.reduce
}

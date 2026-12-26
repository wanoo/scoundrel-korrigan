import { isLang, LANGUAGES } from '@travellingkorrigan/kit/i18n'
import { InstallOffer } from '@travellingkorrigan/kit/install'
import { i18n, settings, store, t } from './preferences.ts'
import { icon } from './icons.ts'

declare const __APP_VERSION__: string
declare const __BUILD_TIME__: string
export const dialog = document.querySelector('dialog')!
const content = document.querySelector<HTMLElement>('#content')!
const footer = document.querySelector('footer')!
document.querySelector('#version')!.textContent = 'v' + __APP_VERSION__ + ' · ' + __BUILD_TIME__ + ' UTC'
new InstallOffer(store)

document.querySelector<HTMLButtonElement>('#close')!.onclick = () => dialog.close()
dialog.onclick = e => {
  const rect = dialog.getBoundingClientRect()
  if (e.target === dialog && (e.clientX < rect.left || e.clientX > rect.right ||
      e.clientY < rect.top || e.clientY > rect.bottom)) dialog.close()
}

export function modal(title: string, body: string, action: string, accept: () => void) {
  content.innerHTML = `<h2 id="modal-title">${t(title)}</h2>${body}
    <button class="primary">${t(action)}</button>`
  content.querySelector<HTMLButtonElement>('.primary')!.onclick = () => { dialog.close(); accept() }
  footer.hidden = title !== 'help'
  if (!dialog.open) dialog.showModal()
  dialog.scrollTop = 0
}

export function help(refresh: () => void) {
  const options = Object.entries(LANGUAGES).map(([code, value]) =>
    `<option value="${code}" lang="${code}">${value}</option>`).join('')
  const rule = (name: 'monster' | 'weapon' | 'heal', shape: 'shield' | 'heart' | 'paw') =>
    `<p class="rule">${icon(shape)}<span><b>${t(name)}</b> · ${t(name + 'Rule')}</span></p>`
  modal('help', `
    <label>${t('language')}<select id="lang">${options}</select></label>
    <label>${t('autoFlip')}<input id="autoFlip" type="checkbox"></label>
    <label>${t('reduce')}<input id="reduce" type="checkbox"></label>
    <p>${t('goal')}</p><p>${t('rules')}</p>
    ${rule('monster', 'paw')}${rule('weapon', 'shield')}${rule('heal', 'heart')}
    <p><b>${t('relic')}</b> · ${t('relicRule')}</p><p>${t('heroesRule')}</p><p>${t('gesture')}</p>`, 'ok', () => {})
  const language = content.querySelector<HTMLSelectElement>('#lang')!
  language.value = i18n.getLang()
  language.onchange = () => {
    if (!isLang(language.value)) return
    i18n.setLang(language.value)
    store.set('lang', language.value)
    refresh()
    help(refresh)
    content.querySelector<HTMLElement>('#lang')!.focus()
  }
  for (const key of ['reduce', 'autoFlip'] as const) {
    const field = content.querySelector<HTMLInputElement>('#' + key)!
    field.checked = settings[key]
    field.onchange = () => {
      settings[key] = field.checked
      store.set(key, field.checked)
      refresh()
    }
  }
}

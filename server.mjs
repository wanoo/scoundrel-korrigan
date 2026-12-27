import { serveGame } from '@travellingkorrigan/kit/server'

serveGame({
  title: 'Scoundrel Korrigan',
  root: new URL('./dist/', import.meta.url),
  counting: false
})

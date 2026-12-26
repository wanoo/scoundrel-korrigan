import { serveGame } from '@travellingkorrigan/kit/server'

serveGame({
  title: 'Solitaire Korrigan',
  root: new URL('./dist/', import.meta.url),
  counting: false
})

import { readFileSync, writeFileSync } from 'node:fs'

// Format du widget WordPress Trustindex de l’entreprise.
const html = readFileSync(0, 'utf8')
const items = html.split('<div class="ti-review-item source-Google ').slice(1)
if (!items.length || !html.includes('</html>')) throw Error('Widget incomplet')

const reviews = items.map(item => {
  const author = item.match(/class="ti-name">([^<]+)/)?.[1]?.trim()
  const timestamp = item.match(/data-time="(\d+)"/)?.[1]
  const stars = item.match(/alt="Google star \d"[^>]*\/star\/f\.svg"/g)?.length
  const body = item.split('<!-- R-CONTENT -->')[1]?.replace(/<[^>]*>/g, ' ').trim()
  if (!author || !timestamp || !stars || stars > 5 || !body) throw Error('Avis incomplet')
  return {author, date: new Date(Number(timestamp)*1000).toISOString().slice(0,10), stars, body}
})
// Protéger les accents lors du passage par les caches de la prévisualisation.
const json = JSON.stringify(reviews, null, 2).replace(/[^\x00-\x7f]/g, char =>
  '\\u' + char.charCodeAt(0).toString(16).padStart(4, '0')
)
writeFileSync('reviews.json', json + '\n')

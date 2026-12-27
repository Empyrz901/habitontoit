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
writeFileSync('reviews.json', JSON.stringify(reviews, null, 2) + '\n')

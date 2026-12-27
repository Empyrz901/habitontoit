const get = id => document.getElementById(id)
const nav = document.querySelector('nav')
get('menu').onclick = () => {
  get('menu').setAttribute('aria-expanded', nav.classList.toggle('open'))
}
nav.onclick = () => {
  nav.classList.remove('open')
  get('menu').setAttribute('aria-expanded', false)
}

const photos = [
  [5, 'Panneaux sur toiture en tuiles'],
  [3, 'Installation sur toit plat'],
  [2, 'Maison \u00e0 deux pans'],
  [6, 'Panneaux au-dessus du balcon'],
  [7, 'Onduleur et protections \u00e9lectriques'],
  [8, 'Tableau \u00e9lectrique']
]
let current = 0
function slide(step) {
  current = (current + step + photos.length) % photos.length
  const [file, description] = photos[current]
  get('photo').src = file + '.jpg'
  get('photo').alt = description
  get('caption').textContent = description
}
get('prev').onclick = () => slide(-1)
get('next').onclick = () => slide(1)

const reviews = document.querySelector('.reviews')
const columns = matchMedia('(min-width: 1051px)')
const dateFormat = new Intl.DateTimeFormat('fr-FR', {dateStyle:'long', timeZone:'UTC'})
let quotes = []
let reviewIndex = 0
let playing = !matchMedia('(prefers-reduced-motion: reduce)').matches
let reviewTimer

function showReview(step) {
  reviewIndex = (reviewIndex + step + quotes.length) % quotes.length
  const visible = columns.matches ? 3 : 1
  quotes.forEach((quote, index) => {
    const offset = (index - reviewIndex + quotes.length) % quotes.length
    quote.style.order = offset
    quote.setAttribute('aria-hidden', offset >= visible)
  })
  get('position').textContent = (reviewIndex + 1) + ' / ' + quotes.length
}

function setPlayback(enabled) {
  playing = enabled
  clearInterval(reviewTimer)
  if (playing && quotes.length > 1) reviewTimer = setInterval(() => showReview(1), 7000)
  reviews.setAttribute('aria-live', playing ? 'off' : 'polite')
  get('playReview').textContent = playing ? 'Pause' : 'Reprendre'
}

function decodeText(text) {
  const field = document.createElement('textarea')
  field.innerHTML = text.replaceAll('<', '&lt;')
  return field.value
}

function reviewCard(review) {
  const card = get('reviewCard').content.firstElementChild.cloneNode(true)
  const author = decodeText(review.author)
  card.querySelector('cite span').textContent = author.split(/\s+/).slice(0,2).map(word => word[0]).join('').toUpperCase()
  card.querySelector('strong').textContent = author
  const date = card.querySelector('time')
  date.dateTime = review.date
  date.textContent = dateFormat.format(new Date(review.date))
  const stars = card.querySelector('.stars')
  stars.textContent = '\u2605'.repeat(review.stars) + '\u2606'.repeat(5 - review.stars)
  stars.setAttribute('aria-label', review.stars + ' sur 5')
  card.querySelector('p').textContent = decodeText(review.body)
  return card
}

// Les commits automatis\u00e9s ne relancent pas forc\u00e9ment la publication de Pages.
const feed = 'https://raw.githubusercontent.com/Empyrz901/habitontoit/main/reviews.json?v=2'
async function refreshReviews() {
  for (const url of [feed, 'reviews.json?v=2']) {
    try {
      const response = await fetch(url, {signal: AbortSignal.timeout(6000)})
      if (!response.ok) continue
      const data = await response.json()
      // Une ancienne copie du flux peut avoir perdu ses accents.
      if (!data.length || data.some(item => /\ufffd|\?\p{L}|\p{L}\?(?=[.,!])/u.test(item.author + ' ' + item.body))) continue
      const cards = data.map(reviewCard)
      quotes = cards
      reviews.replaceChildren(...cards)
      document.querySelector('.controls').hidden = cards.length < 2
      showReview(0)
      setPlayback(playing)
      return
    } catch {
      // Conserver les fiches affich\u00e9es si les deux sources sont indisponibles.
    }
  }
}
refreshReviews()
setInterval(refreshReviews, 3600000)
columns.onchange = () => { if (quotes.length) showReview(0) }
get('playReview').onclick = () => setPlayback(!playing)
get('backReview').onclick = () => {
  setPlayback(false)
  showReview(-1)
}
get('forwardReview').onclick = () => {
  setPlayback(false)
  showReview(1)
}

const dialog = document.querySelector('dialog')
function prepare() {
  const town = get('town').value.trim()
  const location = town ? ' \u00e0 ' + town : ''
  const message = 'Bonjour, je souhaite un devis pour mon projet \u00ab ' + get('project').value + ' \u00bb' + location + '. Pouvez-vous me rappeler ? Merci.'
  get('message').value = message
  get('sms').href = 'sms:+33648042171?body=' + encodeURIComponent(message)
  get('copy').textContent = 'Copier le texte'
}
get('town').oninput = get('project').onchange = prepare
document.querySelectorAll('button.quote').forEach(button => {
  button.onclick = () => {
    const article = button.closest('article')
    if (article) get('project').selectedIndex = [...document.querySelectorAll('article')].indexOf(article)
    prepare()
    dialog.showModal()
  }
})
get('close').onclick = () => dialog.close()
get('copy').onclick = async () => {
  try {
    await navigator.clipboard.writeText(get('message').value)
    get('copy').textContent = 'Texte copi\u00e9'
  } catch {
    get('message').select()
    get('copy').textContent = 'Copiez la s\u00e9lection'
  }
}


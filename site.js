const get = id => document.getElementById(id)
const nav = document.querySelector('nav')
get('menu').onclick = () => {
  get('menu').setAttribute('aria-expanded', nav.classList.toggle('open'))
}
nav.onclick = () => {
  nav.classList.remove('open')
  get('menu').setAttribute('aria-expanded', false)
}

const legacyContact = document.querySelector('dialog a[href$="/contact/"]:not(.online-contact)')
legacyContact?.addEventListener('click', () => {
  const project = ['solaire', 'borne', 'electricite'][get('project').selectedIndex]
  try {
    sessionStorage.setItem('habitontoit-project', JSON.stringify({
      project,
      town: get('town').value.trim(),
      details: ''
    }))
  } catch {
    // Continuer vers le formulaire si le stockage est indisponible.
  }
})

document.addEventListener('keydown', event => {
  if (event.key === 'Escape' && nav.classList.contains('open')) {
    nav.classList.remove('open')
    get('menu').setAttribute('aria-expanded', false)
    get('menu').focus()
  }
})

const panoramas = ['soleil', 'toiture-deux-pans', 'panneaux-solaires']
let panoramaIndex = 0
function changePanorama(step) {
  panoramaIndex = (panoramaIndex + step + panoramas.length) % panoramas.length
  const image = get('panorama')
  const name = panoramas[panoramaIndex]
  const widths = panoramaIndex === 0 ? [1200, 1983] : [1280]
  image.srcset = widths.map(w => 'images/' + name + '-' + w + '.webp ' + w + 'w').join(', ')
  image.src = 'images/' + name + '-' + widths[widths.length - 1] + '.webp'
  get('counter').textContent = String(panoramaIndex + 1).padStart(2, '0')
  document.querySelector('.track div').style.width = (panoramaIndex + 1) * 100 / panoramas.length + '%'
}
get('back').onclick = () => changePanorama(-1)
get('forward').onclick = () => changePanorama(1)

const photos = [
  ['toiture-tuiles', 'Panneaux sur toiture en tuiles'],
  ['toit-plat', 'Installation sur toit plat'],
  ['toiture-deux-pans', 'Maison \u00e0 deux pans'],
  ['balcon', 'Panneaux au-dessus du balcon'],
  ['onduleur', 'Onduleur et protections \u00e9lectriques'],
  ['tableau', 'Tableau \u00e9lectrique']
]
let current = 0
function slide(step) {
  current = (current + step + photos.length) % photos.length
  const [file, description] = photos[current]
  const image = get('photo')
  image.srcset = [640, 1280].map(w => 'images/' + file + '-' + w + '.webp ' + w + 'w').join(', ')
  image.src = 'images/' + file + '-1280.webp'
  get('photo').alt = description
  get('caption').textContent = description
}
get('prev').onclick = () => slide(-1)
get('next').onclick = () => slide(1)

// Le lien Google Maps reste accessible si le widget tiers ne répond pas.
const reviews = get('avis')
function loadReviews() {
  reviews.append(get('reviews-loader').content)
}
if ('IntersectionObserver' in window) {
  const observer = new IntersectionObserver(entries => {
    if (!entries.some(entry => entry.isIntersecting)) return
    observer.disconnect()
    loadReviews()
  }, {rootMargin: '700px 0px'})
  observer.observe(reviews)
} else {
  loadReviews()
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


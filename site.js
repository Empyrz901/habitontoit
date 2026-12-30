const get = id => document.getElementById(id)
const nav = document.querySelector('nav')
get('menu').onclick = () => {
  get('menu').setAttribute('aria-expanded', nav.classList.toggle('open'))
}
nav.onclick = () => {
  nav.classList.remove('open')
  get('menu').setAttribute('aria-expanded', false)
}

document.addEventListener('keydown', event => {
  if (event.key === 'Escape' && nav.classList.contains('open')) {
    nav.classList.remove('open')
    get('menu').setAttribute('aria-expanded', false)
    get('menu').focus()
  }
})

const panoramas = ['accueil-panneaux-noirs', 'toiture-deux-pans', 'panneaux-solaires']
let panoramaIndex = 0
function changePanorama(step) {
  panoramaIndex = (panoramaIndex + step + panoramas.length) % panoramas.length
  const image = get('panorama')
  const name = panoramas[panoramaIndex]
  const widths = panoramaIndex === 0 ? [640, 1280] : [1280]
  image.srcset = widths.map(w => 'images/' + name + '-' + w + '.webp ' + w + 'w').join(', ')
  image.src = 'images/' + name + '-' + widths[widths.length - 1] + '.webp'
  get('counter').textContent = String(panoramaIndex + 1).padStart(2, '0')
  document.querySelector('.track div').style.width = (panoramaIndex + 1) * 100 / panoramas.length + '%'
}
get('back').onclick = () => changePanorama(-1)
get('forward').onclick = () => changePanorama(1)

const photos = [
  ['toiture-tuiles', 'Installation de 5 kWc'],
  ['panneaux-maison-enduit', 'Réalisation d’une installation de 9 kWc sur toiture'],
  ['chantier-fourgon', 'Installation de 12 kWc sur toiture en tuiles'],
  ['toit-plat', 'Installation sur toit plat'],
  ['toiture-deux-pans', 'Réalisation d’une installation de 9 kWc'],
  ['balcon', 'Installation photovoltaïque de 3 kWc (6 panneaux)'],
  ['onduleur', 'Onduleur centralisé Fronius avec une batterie de stockage de 5 kWh'],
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
const project = get('project')
document.querySelector('.online-contact').addEventListener('click', () => {
  try {
    // Transfert à la page contact dans le même onglet, sans données dans l'URL.
    sessionStorage.setItem('habitontoit-project', JSON.stringify({
      project: project.value,
      town: get('town').value.trim(),
      details: get('project-details').value.trim()
    }))
  } catch {
    // Le lien fonctionne également si le navigateur refuse le stockage.
  }
})
const hints = {
  solaire: 'Si vous la connaissez, indiquez votre consommation annuelle en kWh.',
  borne: 'Vous pouvez préciser le modèle de votre véhicule et vos kilomètres par jour.',
  electricite: 'Décrivez les travaux à réaliser ou le problème rencontré.'
}

function prepare() {
  const town = get('town').value.trim()
  const details = get('project-details').value.trim()
  const location = town ? ' à ' + town : ''
  const projectName = project.selectedOptions[0].textContent
  const lines = [
    'Bonjour, je souhaite une étude personnalisée pour mon projet « ' + projectName + ' »' + location + '.',
    details,
    'Pouvez-vous me rappeler ? Merci.'
  ]
  const message = lines.filter(Boolean).join('\n')
  get('message').value = message
  get('sms').href = 'sms:+33648042171?body=' + encodeURIComponent(message)
  get('project-hint').textContent = hints[project.value]
  get('copy-status').textContent = ''
}

dialog.addEventListener('input', prepare)
document.querySelectorAll('button.quote').forEach(button => {
  button.onclick = () => {
    if (button.dataset.project) project.value = button.dataset.project
    get('message-preview').open = false
    prepare()
    dialog.showModal()
  }
})
get('close').onclick = () => dialog.close()
get('copy').onclick = async () => {
  const message = get('message')
  try {
    await navigator.clipboard.writeText(message.value)
    get('copy-status').textContent = 'Message copié.'
  } catch {
    message.focus()
    message.select()
    get('copy-status').textContent = 'Copiez le texte sélectionné avec votre appareil.'
  }
}

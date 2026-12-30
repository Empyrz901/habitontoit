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
const coverPhoto = 'chantier-fourgon'
const homePhotos = [
  ['accueil-panneaux-noirs', photos.find(([file]) => file === coverPhoto)[1]],
  ...photos.filter(([file]) => file !== coverPhoto),
  ['panneaux-solaires', 'Panneaux photovoltaïques sur toiture'],
  ['borne-recharge', 'Borne de recharge sur un pilier extérieur'],
  ['coffret-electrique', 'Coffret électrique avec circuits repérés']
]

function setPhoto(image, file, description) {
  image.srcset = [640, 1280].map(width => 'images/' + file + '-' + width + '.webp ' + width + 'w').join(', ')
  image.src = 'images/' + file + '-1280.webp'
  image.alt = description
}

let panoramaIndex = 0
function updateHomeCounter() {
  const number = panoramaIndex + 1
  const total = homePhotos.length
  get('counter').textContent = String(number).padStart(2, '0')
  get('photo-total').textContent = String(total).padStart(2, '0')
  get('photo-status').textContent = 'Photo ' + number + ' sur ' + total + '. '
  get('home-caption-text').textContent = homePhotos[panoramaIndex][1]
  document.querySelector('.track div').style.width = number * 100 / total + '%'
}
function changePanorama(step) {
  panoramaIndex = (panoramaIndex + step + homePhotos.length) % homePhotos.length
  const image = get('panorama')
  image.fetchPriority = 'auto'
  setPhoto(image, ...homePhotos[panoramaIndex])
  updateHomeCounter()
}
updateHomeCounter()
get('back').onclick = () => changePanorama(-1)
get('forward').onclick = () => changePanorama(1)

let current = 0
function slide(step) {
  current = (current + step + photos.length) % photos.length
  const [file, description] = photos[current]
  setPhoto(get('photo'), file, description)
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
  solaire: 'Précisez votre consommation annuelle en kWh si vous la connaissez, vos heures de consommation et si vous souhaitez comparer les options avec et sans batterie.',
  borne: 'Vous pouvez préciser le modèle de votre véhicule et vos kilomètres par jour.',
  climatisation: 'Précisez les pièces à rafraîchir et leur surface approximative.',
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

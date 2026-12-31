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

const photos = [
  ['toiture-tuiles', 'Installation de 5 kWc (Quetigny, 21800)'],
  ['panneaux-maison-enduit', 'Installation de 9 kWc sur toiture (Moncey, 25870)'],
  ['chantier-fourgon', 'Installation de 12 kWc sur toiture en tuiles (Mercey-le-Grand, 25410)'],
  ['toit-plat', 'Installation photovoltaïque sur la Pharmacie les 3 Quartiers à Quetigny (21800)'],
  ['toiture-deux-pans', 'Installation de 9 kWc (Valdahon, 25800)'],
  ['balcon', 'Installation photovoltaïque de 3 kWc (Besançon, 25000)'],
  ['onduleur', 'Onduleur centralisé Fronius et batterie de stockage de 5 kWh (Besançon, 25000)'],
  ['tableau', 'Tableau électrique (Quetigny, 21800)'],
  ['batterie-montarlot', 'Batterie de 10 kWh et son chargeur pour une installation solaire de 3 kWc sur toiture (Montarlot-lès-Rioz, 70190)'],
  ['toiture-panneaux-noirs', 'Extension photovoltaïque de 4 kWc et pose d’une batterie de 10 kWh à Torpes (25320)'],
  ['stockage-aps', 'Installation photovoltaïque de 11 kWc sur toiture avec batterie de 10 kWh à La Bretenière (39700)'],
  ['panneaux-toiture-terrasse', 'Installation de 8 kWc sur toiture plate à Besançon (25000)'],
  ['panneaux-toit-gravillons', 'Installation de 9 kWc sur deux toitures à Dannemarie-sur-Crète (25410)'],
  ['panneaux-maison-volets', 'Installation de 9 kWc à Torpes (25320)'],
  ['panneaux-maison-orange', 'Installation de 7 kWc à Belleville-en-Beaujolais (69220)'],
  ['panneaux-combeaufontaine', 'Installation de 3 kWc à Combeaufontaine (70120)'],
  ['panneaux-toiture-lucarne', 'Installation de 10 kWc à Pouilley-Français (25410)'],
  ['panneaux-maison-muret', 'Installation de 3 kWc à La Bretenière (39700)'],
  ['onduleur-coffrets', 'Onduleur centralisé avec stockage sur batterie de 31,5 kWh à Montmahoux (25270)']
]
const coverPhoto = 'chantier-fourgon'
const homePhotos = [
  ['accueil-panneaux-noirs', photos.find(([file]) => file === coverPhoto)[1]],
  ...photos.filter(([file]) => file !== coverPhoto),
  ['panneaux-solaires', 'Installation photovoltaïque de 9 kWc sur toiture (Valdahon, 25800)'],
  ['borne-recharge', 'Borne de recharge sur un pilier extérieur (Vorges-les-Pins, 25320)'],
  ['coffret-electrique', 'Coffret électrique avec circuits repérés (Benusse, 25410)']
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
  solaire: 'Indiquez vos heures de consommation et, si vous la connaissez, votre consommation annuelle en kWh. Souhaitez-vous comparer les solutions avec et sans batterie ?',
  borne: 'Vous pouvez préciser le modèle de votre véhicule et la distance parcourue chaque jour.',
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

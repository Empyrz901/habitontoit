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
  [2, 'Maison à deux pans'],
  [6, 'Panneaux au-dessus du balcon'],
  [7, 'Onduleur et protections électriques'],
  [8, 'Tableau électrique']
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

const dialog = document.querySelector('dialog')
function prepare() {
  const town = get('town').value.trim()
  const location = town ? ' à ' + town : ''
  const message = 'Bonjour, je souhaite un devis pour mon projet « ' + get('project').value + ' »' + location + '. Pouvez-vous me rappeler ? Merci.'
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
    get('copy').textContent = 'Texte copié'
  } catch {
    get('message').select()
    get('copy').textContent = 'Copiez la sélection'
  }
}

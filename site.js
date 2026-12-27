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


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

const form = get('request')
const submit = form.querySelector('button[type="submit"]')
const feedback = get('feedback')
const project = get('project')
const details = get('details')
const production = !!form.elements.namedItem('_kb_form_id')
if (!production) form.setAttribute('action', './send.php')

try {
  const draft = JSON.parse(sessionStorage.getItem('habitontoit-project'))
  if (draft && [...project.options].some(option => option.value === draft.project)) {
    project.value = draft.project
    get('town').value = draft.town
    details.value = draft.details
    sessionStorage.removeItem('habitontoit-project')
  }
} catch {
  // Le formulaire reste utilisable en navigation privée.
}

function buildMessage() {
  const lines = ['Projet : ' + project.selectedOptions[0].textContent]
  if (get('town').value.trim()) lines.push('Commune : ' + get('town').value.trim())
  if (get('phone').value.trim()) lines.push('Téléphone : ' + get('phone').value.trim())
  return lines.join('\n') + '\n\n' + details.value.trim()
}

for (const input of [get('name'), details]) {
  input.oninput = () => input.setCustomValidity(input.value.trim() ? '' : 'Merci de renseigner ce champ.')
}

async function sendRequest({ name, email, message, honeypot }) {
  const data = new FormData(form)
  data.set('kb_field_0', email)
  data.set('kb_field_1', name)
  data.set('kb_field_2', message)
  data.set('_kb_verify_email', honeypot)
  const response = await fetch(form.getAttribute('action'), {
    method: 'POST',
    body: new URLSearchParams(data),
    mode: 'same-origin',
    signal: AbortSignal.timeout(20000)
  })
  return response.ok && (await response.json()).success === true
}

async function sendFromPreview(fields) {
  if (!form.dataset.endpoint) throw new Error('Envoi indisponible sur cet hébergement')
  const response = await fetch(form.getAttribute('action'), {
    method: 'POST',
    headers: { 'X-Habitontoit-Form': 'contact' },
    body: new URLSearchParams(fields),
    mode: 'same-origin',
    signal: AbortSignal.timeout(20000)
  })
  const result = await response.json()
  if (!response.ok || result.success !== true) {
    const error = new Error('Envoi refusé')
    error.code = result.code || String(response.status)
    throw error
  }
  return true
}

form.onsubmit = async event => {
  event.preventDefault()
  if (submit.disabled) return
  const fields = {
    name: get('name').value.trim(),
    email: get('email').value.trim(),
    message: buildMessage(),
    honeypot: form.elements.namedItem('_kb_verify_email').value
  }
  submit.disabled = true
  feedback.removeAttribute('data-error')
  feedback.textContent = 'Envoi en cours…'
  try {
    const sent = production ? await sendRequest(fields) : await sendFromPreview(fields)
    if (!sent) throw new Error()
    form.reset()
    feedback.textContent = 'Merci, votre demande a bien été envoyée. Nous vous répondrons par e-mail ou par téléphone.'
  } catch (error) {
    feedback.dataset.error = 'true'
    const errors = {
      rate_limit: 'Plusieurs essais ont été effectués récemment. Patientez dix minutes avant de réessayer.',
      delivery: 'Le serveur mail a refusé l’envoi. Réessayez plus tard ou appelez-nous.',
      '422': 'Le serveur a refusé les informations du formulaire. Vérifiez vos coordonnées et votre message.'
    }
    feedback.textContent = (errors[error.code] || 'Envoi non confirmé. Réessayez ou appelez-nous au numéro indiqué en haut de page.') +
      ' Vos réponses sont conservées ici.' + (error.code ? ' (Référence : ' + error.code + ')' : '')
  } finally {
    submit.disabled = false
    feedback.focus()
  }
}
submit.disabled = false

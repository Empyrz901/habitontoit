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
const preview = location.origin === 'https://preview.habitontoit.fr'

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

// Sur la préproduction, laisser la page officielle gérer le jeton Kadence et le POST.
if (production && window.parent !== window) {
  window.addEventListener('message', async event => {
    if (event.origin !== 'https://preview.habitontoit.fr' || event.source !== window.parent ||
        event.data?.type !== 'habitontoit-contact' || !event.ports[0]) return
    try {
      event.ports[0].postMessage(await sendRequest(event.data.fields))
    } catch {
      event.ports[0].postMessage(false)
    }
  }, { once: true })
}

async function sendFromPreview(fields) {
  if (form.dataset.endpoint) {
    const response = await fetch(form.dataset.endpoint, {
      method: 'POST',
      body: new URLSearchParams(fields),
      mode: 'same-origin',
      signal: AbortSignal.timeout(20000)
    })
    return response.ok && (await response.json()).success === true
  }
  const frame = document.createElement('iframe')
  frame.hidden = true
  frame.src = form.getAttribute('action')
  const channel = new MessageChannel()
  try {
    return await new Promise(resolve => {
      channel.port1.onmessage = event => resolve(event.data === true)
      frame.onload = () => {
        frame.contentWindow.postMessage({ type: 'habitontoit-contact', fields },
          'https://www.habitontoit.fr', [channel.port2])
      }
      AbortSignal.timeout(25000).onabort = () => resolve(false)
      document.body.append(frame)
    })
  } finally {
    channel.port1.close()
    frame.remove()
  }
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
    const sent = production ? await sendRequest(fields) : preview && await sendFromPreview(fields)
    if (!sent) throw new Error()
    form.reset()
    feedback.textContent = 'Merci, votre demande a bien été envoyée. Nous vous répondrons par e-mail ou par téléphone.'
  } catch {
    feedback.dataset.error = 'true'
    feedback.textContent = 'Envoi non confirmé. Vos réponses sont conservées ici. Réessayez ou appelez-nous au numéro indiqué en haut de page.'
  } finally {
    submit.disabled = false
    feedback.focus()
  }
}
// Les autres hébergements statiques ouvrent directement le formulaire officiel.
if (!production && !preview && location.origin !== 'https://www.habitontoit.fr') {
  location.replace(form.getAttribute('action'))
}
submit.disabled = false

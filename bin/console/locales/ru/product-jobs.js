import {detailLayout, disclosure, emptyState, escapeHTML as e, pageHeader, paperSurface, readingSection, textLink, topicNav} from './ui-components.js'
import {createReadCache} from './read-resource.js'

const root = '#product-jobs'
const cache = createReadCache()
const primaryTitle = 'Путь пользователя'
const pathTo = (job, screen, segment) => root + '/' + encodeURIComponent(job.id) +
  (screen ? '/' + encodeURIComponent(screen.id) : '') + (segment ? '?segment=' + encodeURIComponent(segment) : '')
const reportLink = job => textLink({label:'Источник экранов', href:'/report?path=' + encodeURIComponent(job.source)})
const back = (label, href) => textLink({label:'← ' + label, href})
const countScreens = n => n + ' ' + (n % 10 === 1 && n % 100 !== 11 ? 'экран' :
  n % 10 >= 2 && n % 10 <= 4 && !(n % 100 >= 12 && n % 100 <= 14) ? 'экрана' : 'экранов')

function jobTiers(bigJob, coreJob) {
  const tier = (label, title) => `<div class="pj-tier"><span>${label}</span><strong>${e(title)}</strong></div>`
  return (bigJob ? tier('Большая работа', bigJob) : '') + tier('Основная работа', coreJob)
}

function overview(map) {
  const cards = map.jobs.map(job => `<li><a class="pj-job" href="${pathTo(job)}"
    aria-label="${e(job.title)}. ${countScreens(job.screens.length)}">
    <strong>${e(job.title)}</strong><small>${countScreens(job.screens.length)}</small>
  </a></li>`).join('')
  return pageHeader({title:primaryTitle}) + paperSurface({className:'pj-board', content:
    jobTiers(map.bigJob, map.coreJob) +
    `<section class="pj-branches" aria-label="Микроработы"><h2>Микроработы</h2><ul>${cards}</ul></section>`})
}

function imageUrl(productId, job, frame) {
  return '/api/product-jobs/image?' + new URLSearchParams({productId,job:job.id,screen:frame.id,version:frame.sha256})
}

function screenList(productId, job) {
  const tiles = job.screens.map((frame, index) => `<li><a class="pj-step" href="${pathTo(job,frame)}"
    aria-label="Экран ${index + 1}. ${e(frame.title)}">
    <img loading="lazy" src="${e(imageUrl(productId,job,frame))}" alt="${e(frame.alt)}">
    <small>Экран ${index + 1}</small><strong>${e(frame.title)}</strong></a></li>`).join('')
  return tiles ? `<ol class="pj-film" aria-label="Экраны работы">${tiles}</ol>` :
    emptyState({title:'Экраны для этой работы пока не добавлены'})
}

function sourceFooter(job) {
  return `<footer class="pj-source">${e(job.capture)} ${reportLink(job)}</footer>`
}

function journey(productId, job) {
  return pageHeader({title:job.title,back:back(primaryTitle, root),backTight:true}) +
    `<div class="pj-path"><p class="pj-intro">${e(job.outcome)}</p>${screenList(productId,job)}${sourceFooter(job)}</div>`
}

function roleJourney(productId, jobs, job) {
  return detailLayout({
    className:'pj-role-journey',
    header:pageHeader({title:primaryTitle}),
    nav:jobs.length > 1 ? topicNav({
      label:'Роли пользователей',active:job.id,
      items:jobs.map(row => ({id:row.id,label:row.role,href:pathTo(row)}))
    }) : '',
    content:paperSurface({className:'pj-board',content:jobTiers(job.bigJob,job.coreJob ?? job.title)}) +
      readingSection({
        title:job.screens.length ? countScreens(job.screens.length) : 'Экраны',
        intro:job.outcome,
        content:screenList(productId,job) + sourceFooter(job)
      })
  })
}

function notesPanel(reading) {
  if (!reading) return emptyState({title:'Для этого экрана ещё нет разбора по сегменту'})
  const notes = reading.notes.map((note, index) => {
    if (!note.rect) return `<li class="pj-thought">${note.label ? `<strong>${e(note.label)}</strong> ` : ''}<span>«${e(note.thought)}»</span></li>`
    return `<li><button type="button" class="pj-note" data-pj-note="${index}" aria-pressed="false">
      <span class="pj-key">${index + 1}</span> <span><strong>${e(note.label)}</strong> <span>«${e(note.thought)}»</span></span></button></li>`
  }).join('')
  return `<section><h3>Критерий успеха</h3><p>${e(reading.criterion)}</p></section>
    <section><h3>Что человек может подумать</h3><ul class="pj-notes">${notes}</ul></section>`
}

function screenPage(productId, map, job, frame, requestedSegment) {
  const available = map.segments.filter(segment => frame.readings.some(r => r.segmentId === segment.id))
  const segment = available.find(row => row.id === requestedSegment) || available[0]
  const reading = frame.readings.find(row => row.segmentId === segment?.id)
  const index = job.screens.indexOf(frame)
  const controls = available.length ? topicNav({
    label:'Выбор сегмента',active:segment.id,
    items:available.map(row => ({id:row.id,label:row.label,href:pathTo(job,frame,row.id)}))
  }) : ''
  const pins = (reading?.notes || []).map((note, i) => note.rect ? `<button class="pj-pin" type="button"
    data-pj-pin="${i}" data-area="${e(note.rect.join(','))}" aria-label="Метка ${i + 1}. ${e(note.label)}"
    aria-pressed="false"><span class="pj-pin-box" aria-hidden="true"></span><span class="pj-pin-mark" aria-hidden="true">${i + 1}</span></button>` : '').join('')
  const profile = segment?.hasProfile ? textLink({label:'Открыть профиль сегмента',href:'#segment/' + encodeURIComponent(segment.id)}) : ''
  const context = segment ? disclosure({title:'Контекст сегмента',content:'<p>' + e(segment.context) + '</p>' + profile}) : ''
  const side = (i, label) => job.screens[i] ? textLink({label,href:pathTo(job,job.screens[i],segment?.id)}) : ''
  return pageHeader({title:frame.title,back:back(map.layout === 'roles' ? job.role : job.title,pathTo(job)),backTight:true}) +
    `<article class="pj-screen"><div class="pj-position">
      <span>Экран ${index + 1} из ${job.screens.length}</span>
      <nav aria-label="Соседние экраны">${side(index - 1,'← Предыдущий')}${side(index + 1,'Следующий →')}</nav></div>
    <div class="pj-detail"><figure><div class="pj-image">
      <img src="${e(imageUrl(productId,job,frame))}" alt="${e(frame.alt)}">
      <div class="pj-pins" hidden>${pins}</div></div><figcaption>${e(frame.task)}</figcaption></figure>
    <div class="pj-reading">${controls}
      ${context}<h2>Предположения о выбранном сегменте</h2>${notesPanel(reading)}
    </div></div>${sourceFooter(job)}</article>`
}

export async function renderJobs(productId, route, version) {
  const [path, query] = route.split('?')
  const [, jobId, frameId, ...extra] = path.split('/')
  const url = '/api/product-jobs?' + new URLSearchParams({productId})
  let result
  try { result = await cache.load(url,{version}) }
  catch { result = {state:'error',message:'Попробуйте обновить страницу.'} }
  if (result.state !== 'ready') return pageHeader({title:primaryTitle}) + emptyState({
    kind:result.state === 'empty' ? 'first-use' : 'unavailable',
    title:result.state === 'empty' ? 'Работы пока не описаны' : 'Не удалось открыть работы продукта',
    description:result.message})
  const map = result.map
  const byRole = map.layout === 'roles'
  const atRoot = !jobId && !frameId && !extra.length
  if (atRoot && !byRole) return overview(map)
  const job = atRoot ? map.jobs[0] : map.jobs.find(row => row.id === jobId)
  const frame = job?.screens.find(row => row.id === frameId)
  if (!job || (frameId && !frame) || extra.length) return pageHeader({title:'Страница не найдена',back:back(primaryTitle,root)})
  if (frame) return screenPage(productId,map,job,frame,new URLSearchParams(query).get('segment'))
  return byRole ? roleJourney(productId,map.jobs,job) : journey(productId,job)
}

export function activateScreen(container) {
  const panel = container.querySelector('.pj-screen')
  if (!panel) return
  const image = panel.querySelector('figure img')
  const overlay = panel.querySelector('.pj-pins')
  const pins = [...overlay.querySelectorAll('[data-pj-pin]')]
  const notes = [...panel.querySelectorAll('[data-pj-note]')]
  function select(index) {
    for (const control of [...pins,...notes]) {
      control.setAttribute('aria-pressed', String((control.dataset.pjPin ?? control.dataset.pjNote) === index))
    }
  }
  for (const pin of pins) {
    const [x,y,w,h] = pin.dataset.area.split(',').map(Number)
    pin.style.setProperty('--pj-x', x)
    pin.style.setProperty('--pj-y', y)
    pin.style.setProperty('--pj-w', w)
    pin.style.setProperty('--pj-h', h)
  }
  if (pins.length) select(pins[0].dataset.pjPin)
  // The frame and its reading stack on a narrow or enlarged layout; there the
  // counterpart sits in another part of the page and has to be brought in.
  const stacked = () => {
    const figure = panel.querySelector('.pj-detail figure')
    const reading = panel.querySelector('.pj-reading')
    if (!figure || !reading) return false
    return reading.getBoundingClientRect().top >= figure.getBoundingClientRect().bottom
  }
  panel.addEventListener('click', event => {
    const control = event.target.closest('[data-pj-pin],[data-pj-note]')
    if (!control) return
    const index = control.dataset.pjPin ?? control.dataset.pjNote
    select(index)
    if (stacked()) {
      const other = control.hasAttribute('data-pj-pin') ? panel.querySelector('[data-pj-note="' + index + '"]') :
        overlay.querySelector('[data-pj-pin="' + index + '"]')
      other?.focus({preventScroll:true})
      other?.scrollIntoView({block:'center'})
    }
  })
  function loaded() {
    if (image.naturalWidth > 0) overlay.hidden = !pins.length
    else {
      const missing = document.createElement('p')
      missing.className = 'pj-missing'
      missing.textContent = 'Сохранённый кадр этой версии недоступен.'
      image.parentElement.replaceChildren(missing)
      for (const note of notes) { note.disabled = true; note.removeAttribute('aria-pressed') }
    }
  }
  if (image.complete) loaded()
  else { image.addEventListener('load',loaded,{once:true}); image.addEventListener('error',loaded,{once:true}) }
}
